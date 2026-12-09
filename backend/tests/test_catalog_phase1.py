"""BlockTask 2.0 Phase 1 — catalogue + commande prix fixe."""

from decimal import Decimal

import pytest
from rest_framework.test import APIClient

from apps.catalog.models import Service, ServiceOption
from apps.missions.models import Mission
from apps.payments.models import UserPaymentMethod


@pytest.fixture
def api():
    return APIClient()


@pytest.fixture
def ready_provider(provider_user):
    """Prestataire avec profil complet (KYC + compétences + moyen de paiement)."""
    profile = provider_user.provider_profile
    profile.skills = ['électricité', 'climatisation']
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
def fixed_service(db, ready_provider, category):
    service = Service.objects.create(
        provider=ready_provider,
        category=category,
        title='Installation climatiseur',
        description='Pose et mise en service',
        pricing_type=Service.PricingType.FIXED,
        price=Decimal('15000'),
        currency='XOF',
        status=Service.Status.ACTIVE,
        city='Bamako',
        service_area='ACI 2000',
        estimated_duration_minutes=90,
        execution_delay_hours=48,
        auto_accept_orders=False,
    )
    ServiceOption.objects.create(
        service=service,
        name='Tuyaux supplémentaires',
        price=Decimal('3000'),
        is_active=True,
    )
    return service


@pytest.mark.django_db
def test_explore_lists_active_services(api, fixed_service):
    url = '/api/catalog/services/explore/'
    res = api.get(url)
    assert res.status_code == 200
    results = res.data.get('results', res.data)
    assert any(str(fixed_service.id) == str(item['id']) for item in results)


@pytest.mark.django_db
def test_provider_creates_and_publishes_service(api, ready_provider, category):
    api.force_authenticate(ready_provider)
    create = api.post('/api/catalog/services/', {
        'title': 'Diagnostic électrique',
        'description': 'Contrôle tableau et prises',
        'category': str(category.id),
        'pricing_type': 'fixed',
        'price': '5000',
        'currency': 'XOF',
        'status': 'draft',
        'city': 'Bamako',
        'options': [
            {'name': 'Urgence soir', 'price': '2000', 'is_active': True},
        ],
    }, format='json')
    assert create.status_code == 201, create.data
    service_id = create.data['id']

    pub = api.post(f'/api/catalog/services/{service_id}/publish/')
    assert pub.status_code == 200
    assert pub.data['status'] == 'active'


@pytest.mark.django_db
def test_client_orders_fixed_service(api, client_user, ready_provider, fixed_service):
    api.force_authenticate(client_user)
    option = fixed_service.options.first()
    res = api.post(f'/api/catalog/services/{fixed_service.id}/order/', {
        'address': 'Rue 12, ACI 2000',
        'city': 'Bamako',
        'notes': 'Appartement 3e étage',
        'option_ids': [str(option.id)],
    }, format='json')
    assert res.status_code == 201, res.data
    assert res.data['pricing_mode'] == 'catalog_fixed'
    assert Decimal(res.data['budget']) == Decimal('18000')
    assert Decimal(res.data['final_price']) == Decimal('18000')
    assert res.data['status'] == 'pending'
    assert str(res.data['provider']['id']) == str(ready_provider.id)
    assert res.data['provider_booking_confirmed'] is False

    mission = Mission.objects.get(pk=res.data['id'])
    assert mission.source_service_id == fixed_service.id
    fixed_service.refresh_from_db()
    assert fixed_service.orders_count == 1


@pytest.mark.django_db
def test_provider_confirms_catalog_booking(api, client_user, ready_provider, fixed_service):
    api.force_authenticate(client_user)
    order = api.post(f'/api/catalog/services/{fixed_service.id}/order/', {
        'address': 'Hamdallaye',
    }, format='json')
    assert order.status_code == 201, order.data
    mission_id = order.data['id']

    api.force_authenticate(ready_provider)
    confirm = api.post(f'/api/catalog/bookings/{mission_id}/confirm/')
    assert confirm.status_code == 200, confirm.data
    assert confirm.data['provider_booking_confirmed'] is True
    assert confirm.data['status'] == 'accepted'


@pytest.mark.django_db
def test_cannot_order_own_service(api, ready_provider, fixed_service):
    api.force_authenticate(ready_provider)
    res = api.post(f'/api/catalog/services/{fixed_service.id}/order/', {
        'address': 'Chez moi',
    }, format='json')
    assert res.status_code == 400
    assert res.data.get('code') == 'self_order'


@pytest.mark.django_db
def test_min_price_hidden_from_client(api, client_user, ready_provider, category):
    service = Service.objects.create(
        provider=ready_provider,
        category=category,
        title='Réparation négociable',
        description='Prix de départ',
        pricing_type=Service.PricingType.NEGOTIABLE,
        price=Decimal('15000'),
        min_price=Decimal('12000'),
        status=Service.Status.ACTIVE,
    )
    api.force_authenticate(client_user)
    res = api.get(f'/api/catalog/services/{service.id}/')
    assert res.status_code == 200
    assert res.data['min_price'] is None

    api.force_authenticate(ready_provider)
    res2 = api.get(f'/api/catalog/services/{service.id}/')
    assert res2.status_code == 200
    assert Decimal(res2.data['min_price']) == Decimal('12000')
