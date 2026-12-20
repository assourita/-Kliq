"""Mode paiement direct (PAYMENT_MODE=direct) : ni paiement à la création, ni caution, ni séquestre."""
from datetime import timedelta
from decimal import Decimal

import pytest
from django.utils import timezone
from rest_framework.test import APIClient, APIRequestFactory

from apps.missions.models import Category, Mission, MissionApplication
from apps.missions.serializers import MissionCreateSerializer
from apps.payments.models import Payment


@pytest.fixture
def direct_mode(settings):
    settings.PAYMENT_MODE = 'direct'


def _create_mission(client_user, **extra):
    cat, _ = Category.objects.get_or_create(
        slug='nettoyage-menage', defaults={'name': 'Nettoyage & Ménage'},
    )
    request = APIRequestFactory().post('/api/missions/')
    request.user = client_user
    data = {
        'category': str(cat.id),
        'title': 'Ménage',
        'description': 'Ménage complet de l’appartement.',
        'budget': '20000',
        'deadline': (timezone.now() + timedelta(days=2)).isoformat(),
        'delivery_address': 'Hamdallaye', 'delivery_latitude': 12.63, 'delivery_longitude': -8.01,
        'custom_data': {'property_type': 'Appartement'},
        **extra,
    }
    ser = MissionCreateSerializer(data=data, context={'request': request})
    assert ser.is_valid(), ser.errors
    return ser.save()


@pytest.mark.django_db
def test_escrow_mode_is_default(client_user, settings):
    assert settings.PAYMENT_MODE == 'escrow'
    mission = _create_mission(client_user)
    assert mission.status == Mission.Status.PENDING
    assert Payment.objects.filter(mission=mission).exists()
    assert mission.required_deposit > 0


@pytest.mark.django_db
def test_direct_mission_published_without_payment_or_deposit(direct_mode, client_user):
    mission = _create_mission(client_user)
    assert mission.status == Mission.Status.FUNDED  # ouverte aux candidatures
    assert not Payment.objects.filter(mission=mission).exists()
    assert mission.required_deposit == 0
    from apps.missions.models import MissionStatusHistory
    assert MissionStatusHistory.objects.filter(mission=mission, new_status=Mission.Status.FUNDED).exists()


@pytest.mark.django_db
def test_direct_acceptance_needs_no_deposit(direct_mode, client_user, provider_user):
    mission = _create_mission(client_user)
    application = MissionApplication.objects.create(
        mission=mission, provider=provider_user, proposed_price=Decimal('18000'),
    )
    from apps.missions.views import _accept_application
    _accept_application(mission, application, client_user)

    mission.refresh_from_db()
    assert mission.status == Mission.Status.ACCEPTED
    assert mission.provider == provider_user
    assert mission.deposit_paid is True
    assert mission.required_deposit == 0
    assert mission.deposit_deadline is None


@pytest.mark.django_db
def test_direct_completion_creates_no_escrow(direct_mode, client_user, provider_user):
    from apps.escrow.models import EscrowTransaction
    from apps.missions.services import complete_mission_and_payout

    mission = _create_mission(client_user)
    mission.provider = provider_user
    mission.status = Mission.Status.SUBMITTED
    mission.save()

    result = complete_mission_and_payout(mission, changed_by=client_user)
    assert result['ok'] is True
    assert result['payout'] is None
    assert not EscrowTransaction.objects.filter(mission=mission).exists()


@pytest.mark.django_db
def test_direct_payment_declared_then_confirmed(direct_mode, client_user, provider_user):
    mission = _create_mission(client_user)
    mission.provider = provider_user
    mission.status = Mission.Status.COMPLETED
    mission.save()

    api = APIClient()
    api.force_authenticate(provider_user)
    res = api.post(f'/api/missions/{mission.id}/declare-payment/', {'method': 'cash'}, format='json')
    assert res.status_code in (403, 404)  # seul le client déclare

    api.force_authenticate(client_user)
    res = api.post(f'/api/missions/{mission.id}/declare-payment/', {'method': 'bitcoin'}, format='json')
    assert res.status_code == 400
    res = api.post(f'/api/missions/{mission.id}/declare-payment/', {'method': 'orange_money'}, format='json')
    assert res.status_code == 200, res.data
    assert res.data['direct_payment_status'] == 'declared'

    api.force_authenticate(provider_user)
    res = api.post(f'/api/missions/{mission.id}/confirm-payment-received/', {}, format='json')
    assert res.status_code == 200, res.data
    assert res.data['direct_payment_status'] == 'confirmed'
    assert res.data['direct_payment_method'] == 'orange_money'


@pytest.mark.django_db
def test_payment_declaration_refused_in_escrow_mode(client_user, provider_user):
    mission = _create_mission(client_user)
    mission.provider = provider_user
    mission.status = Mission.Status.COMPLETED
    mission.save()
    api = APIClient()
    api.force_authenticate(client_user)
    res = api.post(f'/api/missions/{mission.id}/declare-payment/', {'method': 'cash'}, format='json')
    assert res.status_code == 400


@pytest.mark.django_db
def test_market_config_exposes_payment_mode(direct_mode):
    res = APIClient().get('/api/config/market-config/')
    assert res.status_code == 200
    assert res.data['payment_mode'] == 'direct'
    assert res.data['blockchain_enabled'] is False
