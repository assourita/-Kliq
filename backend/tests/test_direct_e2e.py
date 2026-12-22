"""Parcours complet en paiement direct, uniquement par l'API (comme le site et l'appli).

Client publie → prestataire candidate → client accepte → démarrage sans caution →
preuves → validation → « J'ai payé » / « Paiement reçu » → avis croisés →
signalement d'impayé sur une 2e mission → sanction → abonnement levant le quota.
"""
from datetime import timedelta
from decimal import Decimal

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.escrow.models import EscrowTransaction
from apps.missions.models import Category, Mission
from apps.payments.models import Payment
from apps.users.models import User


@pytest.fixture
def direct_mode(settings):
    settings.PAYMENT_MODE = 'direct'


@pytest.fixture
def admin_user(db):
    return User.objects.create_user(
        username='admin_e2e', email='admin-e2e@test.ml', password='x', is_staff=True, user_type='admin',
    )


def _as(user):
    api = APIClient()
    api.force_authenticate(user)
    return api


def _publish(client_api, title='Ménage complet'):
    cat, _ = Category.objects.get_or_create(slug='nettoyage-menage', defaults={'name': 'Nettoyage & Ménage'})
    res = client_api.post('/api/missions/', {
        'category': str(cat.id),
        'title': title,
        'description': 'Ménage complet de l’appartement, trois pièces.',
        'budget': '20000',
        'deadline': (timezone.now() + timedelta(days=2)).isoformat(),
        'delivery_address': 'Hamdallaye', 'delivery_latitude': 12.63, 'delivery_longitude': -8.01,
        'custom_data': {'property_type': 'Appartement'},
    }, format='json')
    assert res.status_code == 201, res.data
    return res.data.get('id') or res.data.get('mission', {}).get('id')


def _run_to_completion(client_api, provider_api, mission_id):
    res = provider_api.post(f'/api/missions/{mission_id}/apply/', {
        'message': 'Disponible demain matin.', 'proposed_price': '18000',
    }, format='json')
    assert res.status_code in (200, 201), res.data

    apps_res = client_api.get(f'/api/missions/{mission_id}/applications/')
    assert apps_res.status_code == 200, apps_res.data
    rows = apps_res.data['results'] if isinstance(apps_res.data, dict) and 'results' in apps_res.data else apps_res.data
    application_id = rows[0]['id']
    res = client_api.post(f'/api/missions/{mission_id}/accept_application/', {'application_id': application_id}, format='json')
    assert res.status_code == 200, res.data

    mission = Mission.objects.get(pk=mission_id)
    assert mission.status == Mission.Status.ACCEPTED
    assert mission.deposit_paid and mission.required_deposit == 0  # aucune caution

    res = provider_api.post(f'/api/missions/{mission_id}/start/', {}, format='json')
    assert res.status_code == 200, res.data
    res = provider_api.post(f'/api/missions/{mission_id}/submit_proof/', {'force': True}, format='json')
    assert res.status_code == 200, res.data
    res = client_api.post(f'/api/missions/{mission_id}/validate/', {}, format='json')
    assert res.status_code == 200, res.data
    assert res.data['payout'] is None
    assert Mission.objects.get(pk=mission_id).status == Mission.Status.COMPLETED


@pytest.mark.django_db
def test_full_direct_journey(direct_mode, client_user, provider_user, admin_user):
    client_api, provider_api = _as(client_user), _as(provider_user)

    # 1. Publication gratuite, sans paiement
    mission_id = _publish(client_api)
    mission = Mission.objects.get(pk=mission_id)
    assert mission.status == Mission.Status.FUNDED
    assert not Payment.objects.filter(mission=mission).exists()

    # 2 à 5. Candidature, acceptation, démarrage sans caution, preuves, validation
    _run_to_completion(client_api, provider_api, mission_id)

    # 6. Paiement direct déclaré puis confirmé
    res = client_api.post(f'/api/missions/{mission_id}/declare-payment/', {'method': 'orange_money'}, format='json')
    assert res.status_code == 200 and res.data['direct_payment_status'] == 'declared'
    res = provider_api.post(f'/api/missions/{mission_id}/confirm-payment-received/', {}, format='json')
    assert res.status_code == 200 and res.data['direct_payment_status'] == 'confirmed'

    # Aucun argent n'a transité par la plateforme
    assert not EscrowTransaction.objects.filter(mission_id=mission_id).exists()
    assert not Payment.objects.filter(mission_id=mission_id).exists()

    # 7. Avis croisés (double aveugle : publiés dès que les deux ont noté)
    res = client_api.post('/api/ratings/', {'mission_id': mission_id, 'rating': 5, 'comment': 'Très bien'}, format='json')
    assert res.status_code in (200, 201), res.data
    res = provider_api.post('/api/ratings/', {'mission_id': mission_id, 'rating': 4, 'comment': 'Client sérieux'}, format='json')
    assert res.status_code in (200, 201), res.data
    profile = client_api.get(f'/api/users/providers/{provider_user.id}/public/')
    assert profile.status_code == 200, profile.data
    assert 'verified_badge' in profile.data

    # 8. Une 2e mission n'est pas payée : le prestataire la signale après 72 h
    second_id = _publish(client_api, title='Ménage bureau')
    _run_to_completion(client_api, provider_api, second_id)
    Mission.objects.filter(pk=second_id).update(completed_at=timezone.now() - timedelta(hours=80))
    res = provider_api.post('/api/reports/', {
        'reported_user_id': str(client_user.id), 'mission_id': second_id, 'reason': 'unpaid',
        'description': 'Travail fait et validé il y a trois jours, toujours pas payé.',
    }, format='json')
    assert res.status_code == 201, res.data

    # 9. L'admin juge le signalement fondé : avertissement du client
    res = _as(admin_user).post(f"/api/reports/{res.data['id']}/decide/", {'founded': True, 'note': 'Confirmé'}, format='json')
    assert res.status_code == 200 and res.data['sanction'] == 'warning'

    # 10. Revenus plateforme : le prestataire prend l'abonnement Pro
    res = provider_api.post('/api/subscriptions/purchases/', {
        'kind': 'provider_pro', 'phone_number': '+22370000000', 'operator': 'orange',
    }, format='json')
    assert res.status_code == 201 and res.data['status'] == 'paid'
    offers = provider_api.get('/api/subscriptions/offers/').data
    assert offers['quota']['unlimited'] is True
    summary = _as(admin_user).get('/api/subscriptions/admin-summary/').data
    assert summary['revenue_month'] == 3000


@pytest.mark.django_db
def test_escrow_mode_journey_unchanged(client_user):
    """Garde-fou : sans PAYMENT_MODE=direct, la publication exige toujours un paiement."""
    mission_id = _publish(_as(client_user))
    mission = Mission.objects.get(pk=mission_id)
    assert mission.status == Mission.Status.PENDING
    assert Payment.objects.filter(mission=mission).exists()
    res = _as(client_user).get('/api/subscriptions/offers/')
    assert res.status_code == 400
