"""Semaine 2 du paiement direct : KYC, avis en double aveugle, badge « Vérifié »."""
from datetime import timedelta
from decimal import Decimal

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.missions.models import Mission, MissionReview
from apps.users.kyc_access import (
    KYC_ACCESS_APPROVED, KYC_ACCESS_INCOMPLETE, KYC_ACCESS_PENDING, get_kyc_access_status,
)
from apps.users.models import User
from apps.users.trust import (
    client_review_stats, has_verified_badge, provider_review_stats, refresh_verified_badge,
)


@pytest.fixture
def direct_mode(settings):
    settings.PAYMENT_MODE = 'direct'


def _completed_mission(client_user, provider_user, category, *, rating=None, provider_rating=None, days_ago=0):
    mission = Mission.objects.create(
        client=client_user, provider=provider_user, category=category,
        title='Mission terminée', description='Description', budget=Decimal('5000'),
        deadline=timezone.now() + timedelta(days=1), status=Mission.Status.COMPLETED,
        completed_at=timezone.now(),
    )
    if rating or provider_rating:
        reviewed_at = timezone.now() - timedelta(days=days_ago)
        MissionReview.objects.create(
            mission=mission,
            client_rating=rating, client_reviewed_at=reviewed_at if rating else None,
            provider_rating=provider_rating, provider_reviewed_at=reviewed_at if provider_rating else None,
        )
    return mission


# ── KYC ────────────────────────────────────────────────────────────────────

@pytest.mark.django_db
def test_direct_client_only_needs_verified_phone(direct_mode, client_user):
    User.objects.filter(pk=client_user.pk).update(
        nina='', id_card_front='', id_card_back='', selfie_verification='', kyc_status='not_required',
    )
    client_user.refresh_from_db()
    assert get_kyc_access_status(client_user, role='client') == KYC_ACCESS_APPROVED

    User.objects.filter(pk=client_user.pk).update(phone_verified=False)
    client_user.refresh_from_db()
    assert get_kyc_access_status(client_user, role='client') == KYC_ACCESS_INCOMPLETE


@pytest.mark.django_db
def test_direct_provider_needs_admin_validated_kyc(direct_mode, provider_user):
    assert get_kyc_access_status(provider_user, role='provider') == KYC_ACCESS_APPROVED
    User.objects.filter(pk=provider_user.pk).update(kyc_status='pending')
    provider_user.refresh_from_db()
    assert get_kyc_access_status(provider_user, role='provider') == KYC_ACCESS_PENDING


@pytest.mark.django_db
def test_escrow_mode_keeps_full_kyc_for_clients(client_user):
    User.objects.filter(pk=client_user.pk).update(id_card_front='')
    client_user.refresh_from_db()
    assert get_kyc_access_status(client_user, role='client') == KYC_ACCESS_INCOMPLETE


# ── Avis ───────────────────────────────────────────────────────────────────

@pytest.mark.django_db
def test_reviews_are_double_blind(client_user, provider_user, category):
    _completed_mission(client_user, provider_user, category, rating=5)  # seul le client a noté, aujourd'hui
    assert provider_review_stats(provider_user)['count'] == 0

    _completed_mission(client_user, provider_user, category, rating=3, days_ago=8)  # délai passé
    _completed_mission(client_user, provider_user, category, rating=4, provider_rating=5)  # les deux ont noté
    stats = provider_review_stats(provider_user)
    assert stats['count'] == 2
    assert stats['avg'] == 3.5
    assert client_review_stats(client_user) == {'count': 1, 'avg': 5.0}


@pytest.mark.django_db
def test_enterprise_can_rate_its_client(client_user, enterprise_user, category):
    mission = Mission.objects.create(
        client=client_user, assigned_enterprise=enterprise_user.enterprise_profile, category=category,
        title='Mission entreprise', description='Description', budget=Decimal('5000'),
        deadline=timezone.now() + timedelta(days=1), status=Mission.Status.COMPLETED,
    )
    api = APIClient()
    api.force_authenticate(enterprise_user)
    res = api.post('/api/ratings/', {'mission_id': str(mission.id), 'rating': 4, 'comment': 'Client sérieux'}, format='json')
    assert res.status_code == 201, res.data
    assert MissionReview.objects.get(mission=mission).provider_rating == 4


# ── Badge ──────────────────────────────────────────────────────────────────

@pytest.mark.django_db
def test_badge_requires_three_good_missions(client_user, provider_user, category):
    for _ in range(2):
        _completed_mission(client_user, provider_user, category, rating=5, provider_rating=5)
    provider_user.refresh_from_db()
    assert has_verified_badge(provider_user) is False

    _completed_mission(client_user, provider_user, category, rating=4, provider_rating=5)
    provider_user.refresh_from_db()
    assert provider_user.verified_badge is True  # recalculé par les signaux
    assert has_verified_badge(provider_user) is True


@pytest.mark.django_db
def test_badge_lost_with_low_rating_or_penalty(client_user, provider_user, category):
    from apps.reputation.models import ReputationPenalty

    for _ in range(3):
        _completed_mission(client_user, provider_user, category, rating=5, provider_rating=5)
    provider_user.refresh_from_db()
    assert has_verified_badge(provider_user)

    ReputationPenalty.objects.create(
        user=provider_user, penalty_type='no_show', points_deducted=5, description='Absent',
    )
    provider_user.refresh_from_db()
    assert provider_user.verified_badge is False


@pytest.mark.django_db
def test_badge_hidden_when_kyc_no_longer_valid(client_user, provider_user, category):
    for _ in range(3):
        _completed_mission(client_user, provider_user, category, rating=5, provider_rating=5)
    provider_user.refresh_from_db()
    assert refresh_verified_badge(provider_user)
    User.objects.filter(pk=provider_user.pk).update(kyc_status='rejected')
    provider_user.refresh_from_db()
    assert has_verified_badge(provider_user) is False


@pytest.mark.django_db
def test_public_profile_exposes_badge(client_user, provider_user, category):
    for _ in range(3):
        _completed_mission(client_user, provider_user, category, rating=5, provider_rating=5)
    res = APIClient().get(f'/api/users/providers/{provider_user.id}/public/')
    assert res.status_code == 200
    assert res.data['verified_badge'] is True
