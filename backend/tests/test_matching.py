"""Matching prestataires déterministe."""
from decimal import Decimal

import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from apps.users.matching import haversine_km, score_provider
from apps.users.models import ProviderProfile, User
from django.core.files.uploadedfile import SimpleUploadedFile


def _make_provider(*, username, email, city, categories, available, lat, lng, reputation, verified=True):
    tiny = SimpleUploadedFile('id.png', b'\x89PNG\r\n\x1a\n', content_type='image/png')
    user = User.objects.create_user(
        username=username,
        email=email,
        password='testpass123',
        user_type='provider',
        first_name=username.title(),
        last_name='Match',
        city=city,
        kyc_status='verified' if verified else 'pending',
        email_verified=True,
        id_card_front=tiny,
        id_card_back=tiny,
        selfie_verification=tiny,
    )
    ProviderProfile.objects.update_or_create(
        user=user,
        defaults={
            'categories': categories,
            'skills': categories,
            'is_available': available,
            'current_latitude': lat,
            'current_longitude': lng,
            'reputation_score': reputation,
            'total_missions_completed': 8,
            'deposit_balance': Decimal('50000'),
        },
    )
    return user


@pytest.mark.django_db
def test_haversine_bamako_short_distance():
    # ACI 2000 vs Hippodrome ~ few km
    km = haversine_km(12.6392, -8.0029, 12.6500, -7.9900)
    assert 0 < km < 10


@pytest.mark.django_db
def test_available_nearby_category_ranks_higher(client_user, category):
    good = _make_provider(
        username='goodprov',
        email='good@test.ml',
        city='Bamako',
        categories=[category.slug, 'livraison'],
        available=True,
        lat=12.64,
        lng=-8.00,
        reputation=88,
    )
    _make_provider(
        username='farprov',
        email='far@test.ml',
        city='Sikasso',
        categories=['peinture'],
        available=False,
        lat=11.32,
        lng=-5.67,
        reputation=40,
        verified=False,
    )
    good = User.objects.select_related('provider_profile').get(id=good.id)
    good_score, reasons, dist = score_provider(
        good,
        category_slug=category.slug,
        city='Bamako',
        lat=12.6392,
        lng=-8.0029,
    )
    assert good_score > 50
    assert 'Disponible' in reasons
    assert dist is not None and dist < 5

    api = APIClient()
    api.force_authenticate(user=client_user)
    res = api.get(
        reverse('providers-suggest'),
        {
            'category': category.slug,
            'city': 'Bamako',
            'lat': '12.6392',
            'lng': '-8.0029',
            'limit': 10,
        },
    )
    assert res.status_code == 200
    results = res.data['results']
    assert results
    assert results[0]['id'] == str(good.id)
    assert results[0]['match_score'] >= results[-1]['match_score']
    assert 'match_reasons' in results[0]


@pytest.mark.django_db
def test_suggest_requires_auth():
    api = APIClient()
    res = api.get(reverse('providers-suggest'))
    assert res.status_code in (401, 403)
