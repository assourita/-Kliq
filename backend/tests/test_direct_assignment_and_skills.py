"""Attribution directe depuis le formulaire et compétences = catégories de missions."""
from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.missions.models import Category, Mission, MissionSolicitation
from apps.payments.models import Payment
from apps.users.profile_completion import get_profile_missing_fields
from tests.conftest import complete_provider_profile


def _api(user):
    api = APIClient()
    api.force_authenticate(user=user)
    return api


def _mission_payload(category, **extra):
    return {
        'title': 'Coiffure à domicile',
        'description': 'Tresses',
        'category': str(category.id),
        'budget': '10000',
        'deadline': (timezone.now() + timedelta(days=2)).isoformat(),
        'delivery_address': 'Hippodrome Bamako',
        'delivery_latitude': 12.64,
        'delivery_longitude': -8.01,
        'payment_method': 'mobile_money',
        'phone_number': '+22370001234',
        'operator': 'orange',
        'custom_data': {'service_shape': 'À distance'},
        **extra,
    }


@pytest.mark.django_db
def test_chosen_provider_is_solicited_once_mission_is_paid(client_user, provider_user, category):
    complete_provider_profile(provider_user)
    api = _api(client_user)
    res = api.post('/api/missions/', _mission_payload(
        category, preferred_provider_id=str(provider_user.id), listing_mode='invite_only',
    ), format='json')
    assert res.status_code == 201, res.content
    mission = Mission.objects.get(pk=res.data['id'])
    payment = Payment.objects.get(mission=mission)
    assert payment.metadata['direct_assignment']['provider_id'] == str(provider_user.id)
    assert not MissionSolicitation.objects.filter(mission=mission).exists()

    pay = api.post(f'/api/payments/payments/{payment.id}/confirm_payment/', {'otp': '1234'}, format='json')
    assert pay.status_code == 200, pay.content

    sol = MissionSolicitation.objects.get(mission=mission)
    assert sol.provider_id == provider_user.id
    assert sol.status == MissionSolicitation.Status.PENDING


@pytest.mark.django_db
def test_preferred_provider_must_be_a_provider(client_user, category):
    res = _api(client_user).post('/api/missions/', _mission_payload(
        category, preferred_provider_id=str(client_user.id),
    ), format='json')
    assert res.status_code == 400
    assert 'preferred_provider_id' in res.data


@pytest.mark.django_db
def test_provider_categories_must_exist_and_set_skills(provider_user, category):
    api = _api(provider_user)
    res = api.patch('/api/users/provider/profile/', {'categories': ['inexistante']}, format='json')
    assert res.status_code == 400

    res = api.patch('/api/users/provider/profile/', {'categories': [category.slug, 'ancienne-valeur']}, format='json')
    assert res.status_code == 200, res.content
    assert res.data['categories'] == [category.slug]
    assert res.data['skills'] == [category.name]


@pytest.mark.django_db
def test_completion_requires_categories_not_free_skills(provider_user, category):
    complete_provider_profile(provider_user)
    profile = provider_user.provider_profile
    profile.skills = []
    profile.categories = []
    profile.save(update_fields=['skills', 'categories'])
    provider_user.refresh_from_db()
    missing = get_profile_missing_fields(provider_user, 'provider')
    assert 'categories' in missing and 'skills' not in missing
