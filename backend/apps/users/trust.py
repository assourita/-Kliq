"""Confiance entre utilisateurs : badge « Vérifié », avis visibles, réputation client.

Utilisé surtout en paiement direct (PAYMENT_MODE=direct), où la plateforme ne garde
pas d'argent : la confiance repose sur l'identité, les avis et les sanctions.
"""
from datetime import timedelta

from django.db.models import Avg, Count, Q
from django.utils import timezone

# Conditions du badge « Vérifié »
BADGE_MIN_COMPLETED_MISSIONS = 3
BADGE_MIN_AVG_RATING = 4.0
BADGE_PENALTY_WINDOW_DAYS = 90

# Un avis devient public quand les deux parties ont noté, ou au bout de ce délai.
REVIEW_BLIND_DAYS = 7


def visible_client_reviews_q(prefix: str = '') -> Q:
    """Avis client → prestataire publiables (double aveugle)."""
    cutoff = timezone.now() - timedelta(days=REVIEW_BLIND_DAYS)
    return Q(**{f'{prefix}client_rating__isnull': False}) & (
        Q(**{f'{prefix}provider_rating__isnull': False})
        | Q(**{f'{prefix}client_reviewed_at__lte': cutoff})
    )


def visible_provider_reviews_q(prefix: str = '') -> Q:
    """Avis prestataire → client publiables (double aveugle)."""
    cutoff = timezone.now() - timedelta(days=REVIEW_BLIND_DAYS)
    return Q(**{f'{prefix}provider_rating__isnull': False}) & (
        Q(**{f'{prefix}client_rating__isnull': False})
        | Q(**{f'{prefix}provider_reviewed_at__lte': cutoff})
    )


def _provider_side_missions(user):
    from apps.missions.models import Mission
    q = Q(provider=user)
    if hasattr(user, 'enterprise_profile'):
        try:
            q |= Q(assigned_enterprise=user.enterprise_profile)
        except Exception:
            pass
    return Mission.objects.filter(q)


def provider_review_stats(user) -> dict:
    """Note moyenne reçue côté exécution (prestataire ou entreprise), avis visibles seulement."""
    from apps.missions.models import MissionReview
    missions = _provider_side_missions(user)
    stats = MissionReview.objects.filter(mission__in=missions).filter(
        visible_client_reviews_q(),
    ).aggregate(count=Count('id'), avg=Avg('client_rating'))
    return {
        'count': stats['count'] or 0,
        'avg': round(float(stats['avg']), 1) if stats['avg'] else None,
    }


def client_review_stats(user) -> dict:
    """Note moyenne reçue par un client, de la part des prestataires (avis visibles)."""
    from apps.missions.models import MissionReview
    stats = MissionReview.objects.filter(mission__client=user).filter(
        visible_provider_reviews_q(),
    ).aggregate(count=Count('id'), avg=Avg('provider_rating'))
    return {
        'count': stats['count'] or 0,
        'avg': round(float(stats['avg']), 1) if stats['avg'] else None,
    }


def _identity_ok(user) -> bool:
    from apps.users.models import User
    return bool(user.is_active and user.phone_verified and user.kyc_status == User.KYCStatus.VERIFIED)


def compute_badge_conditions(user) -> dict:
    """Détail des conditions du badge, pour l'affichage et les tests."""
    from apps.missions.models import Mission
    from apps.reputation.models import ReputationPenalty

    completed = _provider_side_missions(user).filter(status=Mission.Status.COMPLETED).count()
    reviews = provider_review_stats(user)
    since = timezone.now() - timedelta(days=BADGE_PENALTY_WINDOW_DAYS)
    recent_penalties = ReputationPenalty.objects.filter(user=user, created_at__gte=since).count()
    return {
        'identity_verified': _identity_ok(user),
        'completed_missions': completed,
        'avg_rating': reviews['avg'],
        'recent_penalties': recent_penalties,
        'missions_ok': completed >= BADGE_MIN_COMPLETED_MISSIONS,
        'rating_ok': reviews['avg'] is not None and reviews['avg'] >= BADGE_MIN_AVG_RATING,
        'penalties_ok': recent_penalties == 0,
    }


def refresh_verified_badge(user) -> bool:
    """Recalcule et enregistre le badge ; retourne sa nouvelle valeur."""
    c = compute_badge_conditions(user)
    earned = c['identity_verified'] and c['missions_ok'] and c['rating_ok'] and c['penalties_ok']
    if earned != user.verified_badge or user.verified_badge_updated_at is None:
        type(user).objects.filter(pk=user.pk).update(
            verified_badge=earned, verified_badge_updated_at=timezone.now(),
        )
        user.verified_badge = earned
    return earned


def has_verified_badge(user) -> bool:
    """Badge affiché : valeur enregistrée + identité toujours valide."""
    return bool(user and getattr(user, 'verified_badge', False) and _identity_ok(user))


def refresh_badges_for_mission(mission) -> None:
    """Après une mission terminée ou un avis : recalcule le badge côté exécution."""
    for user in {mission.provider, getattr(mission.assigned_enterprise, 'user', None)} - {None}:
        try:
            refresh_verified_badge(user)
        except Exception:
            pass
