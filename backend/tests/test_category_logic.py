"""Règles par catégorie : réputation minimale, cases à cocher, transport de personnes, missions à distance."""
from datetime import timedelta
from decimal import Decimal

import pytest
from django.utils import timezone
from rest_framework.test import APIRequestFactory

from apps.missions.eligibility import get_apply_block_reason, provider_can_apply_to_mission
from apps.missions.models import Category
from apps.missions.serializers import MissionCreateSerializer
from apps.users.models import ProviderProfile


def _cat(slug, name):
    cat, _ = Category.objects.get_or_create(slug=slug, defaults={'name': name})
    return cat


def _validate(client_user, category, **extra):
    request = APIRequestFactory().post('/api/missions/')
    request.user = client_user
    payload = {
        'category': str(category.id),
        'title': 'Mission test',
        'description': 'Description suffisamment longue pour le test.',
        'budget': '10000',
        'deadline': (timezone.now() + timedelta(days=2)).isoformat(),
        # Bamako : coordonnées de départ / arrivée (ignorées pour les missions à distance)
        'pickup_latitude': 12.6392, 'pickup_longitude': -8.0029,
        'delivery_latitude': 12.6200, 'delivery_longitude': -7.9800,
        **extra,
    }
    ser = MissionCreateSerializer(data=payload, context={'request': request})
    ok = ser.is_valid()
    return ok, ser


@pytest.mark.django_db
def test_min_reputation_blocks_new_provider(funded_mission, provider_user):
    funded_mission.min_reputation_score = 70
    funded_mission.save(update_fields=['min_reputation_score'])
    ProviderProfile.objects.filter(user=provider_user).update(reputation_score=50)
    provider_user.refresh_from_db()

    assert provider_can_apply_to_mission(provider_user, funded_mission) is False
    assert get_apply_block_reason(provider_user, funded_mission) == 'reputation_too_low'

    ProviderProfile.objects.filter(user=provider_user).update(reputation_score=80)
    provider_user.refresh_from_db()
    assert provider_can_apply_to_mission(provider_user, funded_mission) is True


@pytest.mark.django_db
def test_unchecked_required_boolean_uses_default(client_user):
    """Courses : « Ticket de caisse exigé ? » décoché ne doit pas bloquer la publication."""
    cat = _cat('courses-achats', 'Courses & Achats')
    ok, ser = _validate(
        client_user, cat,
        pickup_address='Marché de Médina', delivery_address='Hamdallaye ACI',
        pickup_contact_name='A', pickup_contact_phone='+22370000001',
        delivery_contact_name='B', delivery_contact_phone='+22370000002',
        custom_data={'shopping_list': 'Riz, huile', 'store_name': 'Marché', 'estimated_amount': 15000},
    )
    assert ok, ser.errors
    assert ser.validated_data['custom_data']['receipt_required'] is True


@pytest.mark.django_db
def test_passenger_transport_needs_no_arrival_contact(client_user):
    cat = _cat('transport-personne', 'Transport personne')
    ok, ser = _validate(
        client_user, cat,
        pickup_address='Badalabougou', delivery_address='Aéroport Modibo Keïta',
        pickup_contact_name='Passager', pickup_contact_phone='+22370000003',
        custom_data={'passenger_count': 2},
    )
    assert ok, ser.errors


@pytest.mark.django_db
def test_parcel_delivery_still_needs_arrival_contact(client_user):
    cat = _cat('livraison-colis', 'Livraison de colis')
    ok, ser = _validate(
        client_user, cat,
        pickup_address='ACI 2000', delivery_address='Kalaban Coura',
        pickup_contact_name='Exp', pickup_contact_phone='+22370000004',
        merchandise_value='20000',
        custom_data={'package_type': 'Carton', 'weight': 2, 'package_count': 1},
    )
    assert not ok
    assert 'delivery_contact_name' in ser.errors


@pytest.mark.django_db
def test_online_course_does_not_require_gps(client_user):
    cat = _cat('cours-particuliers', 'Cours particuliers')
    ok, ser = _validate(
        client_user, cat,
        custom_data={'subject': 'Maths', 'course_mode': 'En ligne'},
    )
    assert ok, ser.errors
    assert ser.validated_data['requires_gps_tracking'] is False


@pytest.mark.django_db
def test_moving_accepts_counts_without_inventory_text(client_user):
    cat = _cat('demenagement', 'Déménagement')
    ok, ser = _validate(
        client_user, cat,
        pickup_address='Lafiabougou', delivery_address='Sotuba',
        pickup_contact_name='A', pickup_contact_phone='+22370000005',
        delivery_contact_name='B', delivery_contact_phone='+22370000006',
        custom_data={'box_count': 10},
    )
    assert ok, ser.errors


@pytest.mark.django_db
def test_client_cannot_set_platform_fee_or_deposit(client_user):
    """Les montants financiers envoyés par le client sont ignorés."""
    cat = _cat('nettoyage-menage', 'Nettoyage & Ménage')
    request = APIRequestFactory().post('/api/missions/')
    request.user = client_user
    ser = MissionCreateSerializer(data={
        'category': str(cat.id),
        'title': 'Ménage',
        'description': 'Ménage complet de l’appartement.',
        'budget': '20000',
        'deadline': (timezone.now() + timedelta(days=2)).isoformat(),
        'delivery_address': 'Hamdallaye', 'delivery_latitude': 12.63, 'delivery_longitude': -8.01,
        'platform_fee': '0', 'escrow_amount': '1', 'currency': 'EUR',
        'custom_data': {'property_type': 'Appartement'},
    }, context={'request': request})
    assert ser.is_valid(), ser.errors
    mission = ser.save()
    from apps.payments.models import Payment
    payment = Payment.objects.get(mission=mission)
    assert mission.currency == 'XOF'
    assert mission.deposit_amount == mission.required_deposit == Decimal('2000')
    assert payment.platform_fee == Decimal('1000')  # 5 % de 20 000, pas 0
