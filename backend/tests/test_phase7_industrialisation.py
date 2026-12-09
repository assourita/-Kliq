"""BlockTask 2.0 Phase 7 — health/ready, expiry commerciale, analytics marketplace."""

from datetime import timedelta
from decimal import Decimal

import pytest
from django.conf import settings
from django.utils import timezone
from rest_framework.test import APIClient

from apps.catalog.models import Service
from apps.offers.models import Offer, Negotiation, PriceProposal
from apps.offers.services_expiry import expire_stale_commercials
from apps.users.models import User


@pytest.fixture
def api():
    return APIClient()


@pytest.fixture
def admin_user(db):
    return User.objects.create_user(
        username='admin_p7',
        email='admin_p7@test.ml',
        password='testpass123',
        user_type='admin',
        is_staff=True,
        email_verified=True,
    )


@pytest.mark.django_db
def test_health_ok(api):
    res = api.get('/api/config/health/')
    assert res.status_code == 200
    assert res.data['status'] == 'ok'
    assert res.data['version'] == '2.0.0'


@pytest.mark.django_db
def test_readiness_ok(api):
    res = api.get('/api/config/ready/')
    assert res.status_code == 200
    assert res.data['status'] == 'ready'
    assert res.data['checks']['database'] == 'ok'
    assert 'blockchain_escrow' in res.data['checks']


@pytest.mark.django_db
def test_throttle_rates_configured():
    rates = settings.REST_FRAMEWORK.get('DEFAULT_THROTTLE_RATES', {})
    assert 'anon' in rates
    assert 'user' in rates


@pytest.mark.django_db
def test_expire_stale_commercials(client_user, provider_user, category):
    past = timezone.now() - timedelta(hours=1)
    mission = __import__('apps.missions.models', fromlist=['Mission']).Mission.objects.create(
        client=client_user,
        category=category,
        title='Mission nego expire',
        description='Test',
        budget=Decimal('20000'),
        currency='XOF',
        deadline=timezone.now() + timedelta(days=2),
        status='open',
        pickup_address='Bamako',
    )
    offer = Offer.objects.create(
        mission=mission,
        provider=provider_user,
        price=Decimal('18000'),
        status=Offer.Status.SUBMITTED,
        expires_at=past,
    )
    nego = Negotiation.objects.create(
        subject_type=Negotiation.SubjectType.MISSION_OFFER,
        client=client_user,
        provider=provider_user,
        offer=offer,
        status=Negotiation.Status.OPEN,
        currency='XOF',
        expires_at=past,
    )
    prop = PriceProposal.objects.create(
        negotiation=nego,
        author=client_user,
        amount=Decimal('17000'),
        status=PriceProposal.Status.PENDING,
        expires_at=past,
    )

    result = expire_stale_commercials()
    assert result['offers_expired'] >= 1
    assert result['negotiations_expired'] >= 1
    assert result['proposals_expired'] >= 1

    offer.refresh_from_db()
    nego.refresh_from_db()
    prop.refresh_from_db()
    assert offer.status == Offer.Status.EXPIRED
    assert nego.status == Negotiation.Status.EXPIRED
    assert prop.status == PriceProposal.Status.EXPIRED


@pytest.mark.django_db
def test_marketplace_stats_admin(api, admin_user, provider_user, category):
    Service.objects.create(
        provider=provider_user,
        category=category,
        title='Service P7',
        description='Desc',
        pricing_type=Service.PricingType.FIXED,
        price=Decimal('15000'),
        status=Service.Status.ACTIVE,
        city='Bamako',
    )
    api.force_authenticate(admin_user)
    res = api.get('/api/analytics/marketplace/')
    assert res.status_code == 200, res.data
    mkt = res.data['marketplace']
    assert mkt['catalog_services_active'] >= 1
    assert 'offers_open' in mkt
    assert 'guarantees_held' in mkt


@pytest.mark.django_db
def test_marketplace_stats_forbidden_for_client(api, client_user):
    api.force_authenticate(client_user)
    res = api.get('/api/analytics/marketplace/')
    assert res.status_code == 403


@pytest.mark.django_db
def test_admin_dashboard_includes_marketplace(api, admin_user):
    api.force_authenticate(admin_user)
    res = api.get('/api/analytics/dashboard/')
    assert res.status_code == 200
    assert res.data['scope'] == 'admin'
    assert 'marketplace' in res.data
