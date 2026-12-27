"""Kliq : données de démo, tarifs indicatifs et reçu de paiement direct."""
import pytest
from django.core.management import call_command
from rest_framework.test import APIClient

from apps.missions.models import Mission
from apps.users.models import User


@pytest.fixture
def direct(settings):
    settings.PAYMENT_MODE = 'direct'


def _api(user):
    api = APIClient()
    api.force_authenticate(user)
    return api


@pytest.mark.django_db
def test_seed_creates_demo_and_is_idempotent(direct):
    call_command('seed_kliq_demo', password='Demo-Test-123')
    demo_users = User.objects.filter(email__endswith='@demo.kliq.app')
    assert demo_users.filter(user_type='client').count() == 3
    assert demo_users.filter(user_type='provider').count() == 5
    assert User.objects.filter(email='admin@kliq.app', is_staff=True).exists()
    first = Mission.objects.filter(client__email__endswith='@demo.kliq.app').count()
    assert first >= 20
    assert Mission.objects.filter(direct_payment_confirmed_at__isnull=False).count() >= 10

    call_command('seed_kliq_demo', password='Demo-Test-123')
    assert Mission.objects.filter(client__email__endswith='@demo.kliq.app').count() == first

    call_command('seed_kliq_demo', '--reset', password='Demo-Test-123')
    assert Mission.objects.filter(client__email__endswith='@demo.kliq.app').count() == first


@pytest.mark.django_db
def test_price_guide(direct):
    call_command('seed_kliq_demo', password='Demo-Test-123')
    client = User.objects.get(email='awa.toure@demo.kliq.app')
    res = _api(client).get('/api/missions/price-guide/')
    assert res.status_code == 200
    by_slug = {c['slug']: c for c in res.data['categories']}
    plomb = by_slug['plomberie']
    assert plomb['source'] == 'completed'
    assert plomb['low'] <= plomb['median'] <= plomb['high']
    assert by_slug['traduction']['median'] is None  # pas assez de missions


@pytest.mark.django_db
def test_receipt_access_and_content(direct):
    call_command('seed_kliq_demo', password='Demo-Test-123')
    mission = Mission.objects.filter(direct_payment_confirmed_at__isnull=False).first()
    res = _api(mission.client).get(f'/api/missions/{mission.id}/receipt/')
    assert res.status_code == 200
    assert res.data['status'] == 'confirmed'
    assert res.data['number'].startswith('KLQ-')
    assert res.data['amount'] == float(mission.final_price)

    assert _api(mission.provider).get(f'/api/missions/{mission.id}/receipt/').status_code == 200

    outsider = User.objects.get(email='mariam.diallo@demo.kliq.app')
    if outsider.id == mission.client_id:
        outsider = User.objects.get(email='ibrahim.keita@demo.kliq.app')
    assert _api(outsider).get(f'/api/missions/{mission.id}/receipt/').status_code == 403

    unpaid = Mission.objects.filter(status='funded').first()
    assert _api(unpaid.client).get(f'/api/missions/{unpaid.id}/receipt/').status_code == 400
