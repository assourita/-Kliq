"""BlockTask 2.0 Phase 2–3 — offres mission + négociation."""

from decimal import Decimal
from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.catalog.models import Service
from apps.missions.models import Mission
from apps.offers.models import Offer, Negotiation, PriceProposal, Agreement
from apps.payments.models import UserPaymentMethod


@pytest.fixture
def api():
    return APIClient()


@pytest.fixture
def ready_provider(provider_user):
    profile = provider_user.provider_profile
    profile.skills = ['réparation']
    profile.categories = ['repair']
    profile.save(update_fields=['skills', 'categories'])
    UserPaymentMethod.objects.get_or_create(
        user=provider_user,
        defaults={
            'type': UserPaymentMethod.Type.MOBILE_MONEY,
            'operator': 'orange',
            'phone_number': provider_user.phone_number or '+22370005678',
            'is_active': True,
            'is_default': True,
        },
    )
    return provider_user


@pytest.fixture
def budget_mission(db, client_user, category):
    return Mission.objects.create(
        client=client_user,
        category=category,
        title='Réparer un réfrigérateur',
        description='Ne refroidit plus',
        budget=Decimal('10000'),
        currency='XOF',
        deadline=timezone.now() + timedelta(days=2),
        status=Mission.Status.PENDING,
        pricing_mode=Mission.PricingMode.CLIENT_BUDGET,
        pickup_address='ACI 2000',
    )


@pytest.fixture
def negotiable_service(db, ready_provider, category):
    return Service.objects.create(
        provider=ready_provider,
        category=category,
        title='Installation clim négociable',
        description='Pose standard',
        pricing_type=Service.PricingType.NEGOTIABLE,
        price=Decimal('15000'),
        min_price=Decimal('12000'),
        status=Service.Status.ACTIVE,
        city='Bamako',
    )


@pytest.mark.django_db
def test_provider_submits_offer(api, ready_provider, budget_mission):
    api.force_authenticate(ready_provider)
    res = api.post('/api/offers/offers/submit/', {
        'mission_id': str(budget_mission.id),
        'price': '9000',
        'solution_description': 'Diagnostic + gaz',
        'estimated_duration_minutes': 90,
    }, format='json')
    assert res.status_code == 201, res.data
    assert Decimal(res.data['price']) == Decimal('9000')
    assert res.data['status'] == 'submitted'
    assert Offer.objects.filter(mission=budget_mission, provider=ready_provider).exists()


@pytest.mark.django_db
def test_client_selects_offer(api, client_user, ready_provider, budget_mission):
    api.force_authenticate(ready_provider)
    created = api.post('/api/offers/offers/submit/', {
        'mission_id': str(budget_mission.id),
        'price': '9500',
        'solution_description': 'Intervention complète',
    }, format='json')
    offer_id = created.data['id']

    api.force_authenticate(client_user)
    sel = api.post(f'/api/offers/offers/{offer_id}/select/')
    assert sel.status_code == 200, sel.data
    assert Decimal(sel.data['final_price']) == Decimal('9500')

    budget_mission.refresh_from_db()
    assert budget_mission.provider_id == ready_provider.id
    assert Decimal(budget_mission.final_price) == Decimal('9500')
    assert Agreement.objects.filter(mission=budget_mission, status='active').exists()


@pytest.mark.django_db
def test_offer_negotiation_counter_and_accept(api, client_user, ready_provider, budget_mission):
    api.force_authenticate(ready_provider)
    offer_res = api.post('/api/offers/offers/submit/', {
        'mission_id': str(budget_mission.id),
        'price': '12000',
    }, format='json')
    offer_id = offer_res.data['id']

    api.force_authenticate(client_user)
    nego = api.post('/api/offers/negotiations/start-offer/', {
        'offer_id': offer_id,
        'amount': '10000',
        'message': 'Pouvez-vous à 10 000 ?',
    }, format='json')
    assert nego.status_code == 201, nego.data
    proposals = nego.data['proposals']
    assert len(proposals) == 1
    client_prop_id = proposals[0]['id']

    api.force_authenticate(ready_provider)
    counter = api.post(f'/api/offers/proposals/{client_prop_id}/counter/', {
        'amount': '11000',
        'message': 'Je peux à 11 000',
    }, format='json')
    assert counter.status_code == 200, counter.data
    provider_prop = [p for p in counter.data['proposals'] if p['status'] == 'pending'][-1]

    api.force_authenticate(client_user)
    accept = api.post(f'/api/offers/proposals/{provider_prop["id"]}/accept/')
    assert accept.status_code == 200, accept.data
    assert Decimal(accept.data['final_price']) == Decimal('11000')

    budget_mission.refresh_from_db()
    assert budget_mission.provider_id == ready_provider.id
    assert Decimal(budget_mission.final_price) == Decimal('11000')


@pytest.mark.django_db
def test_catalog_negotiation_creates_mission(api, client_user, ready_provider, negotiable_service):
    api.force_authenticate(client_user)
    start = api.post('/api/offers/negotiations/start-catalog/', {
        'service_id': str(negotiable_service.id),
        'amount': '12000',
        'message': 'Proposition client',
    }, format='json')
    assert start.status_code == 201, start.data
    prop_id = start.data['proposals'][0]['id']

    api.force_authenticate(ready_provider)
    # Contre-proposition au-dessus du min
    counter = api.post(f'/api/offers/proposals/{prop_id}/counter/', {
        'amount': '13500',
    }, format='json')
    assert counter.status_code == 200, counter.data
    pending = [p for p in counter.data['proposals'] if p['status'] == 'pending'][-1]

    api.force_authenticate(client_user)
    accept = api.post(f'/api/offers/proposals/{pending["id"]}/accept/')
    assert accept.status_code == 200, accept.data
    assert Decimal(accept.data['final_price']) == Decimal('13500')

    mission = Mission.objects.get(pk=accept.data['mission'])
    assert mission.pricing_mode == Mission.PricingMode.CATALOG_NEGOTIABLE
    assert mission.provider_id == ready_provider.id
    assert Decimal(mission.final_price) == Decimal('13500')


@pytest.mark.django_db
def test_provider_cannot_accept_below_min_price(api, client_user, ready_provider, negotiable_service):
    api.force_authenticate(client_user)
    start = api.post('/api/offers/negotiations/start-catalog/', {
        'service_id': str(negotiable_service.id),
        'amount': '10000',
    }, format='json')
    prop_id = start.data['proposals'][0]['id']

    api.force_authenticate(ready_provider)
    # Accepter 10000 alors que min=12000 doit échouer
    bad = api.post(f'/api/offers/proposals/{prop_id}/accept/')
    assert bad.status_code == 400
    assert bad.data.get('code') == 'below_min_price'
