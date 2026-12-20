from apps.users.kyc_access import can_access_platform
from apps.users.models import User
from apps.users.roles import can_act_as_provider, get_effective_role

from .models import Mission
from .requirements import mission_requires_id_verification



def has_applied(user, mission) -> bool:
    """Vrai si l'utilisateur a déjà postulé. Utilise les candidatures préchargées
    (prefetch_related) quand elles existent, pour éviter une requête par mission."""
    if not user or not getattr(user, 'is_authenticated', False):
        return False
    cache = getattr(mission, '_prefetched_objects_cache', None) or {}
    if 'applications' in cache:
        return any(a.provider_id == user.id for a in cache['applications'])
    return mission.applications.filter(provider=user).exists()

def mission_is_open_for_applications(mission) -> bool:
    """Mission ouverte aux candidatures : financée, listing ouvert, sans assignation."""
    if mission.status != Mission.Status.FUNDED:
        return False
    if getattr(mission, 'listing_mode', Mission.ListingMode.OPEN) == Mission.ListingMode.INVITE_ONLY:
        return False
    if mission.provider_id:
        return False
    if getattr(mission, 'assigned_enterprise_id', None):
        return False
    return True


def meets_min_reputation(user, mission) -> bool:
    """Score de réputation minimum exigé par la mission (garde d'enfants, médical, urgent…)."""
    required = float(getattr(mission, 'min_reputation_score', 0) or 0)
    if required <= 0:
        return True
    try:
        return float(user.provider_profile.reputation_score or 0) >= required
    except Exception:
        return False


def provider_can_apply_to_mission(user, mission) -> bool:
    if not user or not user.is_authenticated:
        return False
    if not can_act_as_provider(user):
        return False
    if get_effective_role(user) != 'provider':
        return False
    if not can_access_platform(user):
        return False
    if not mission_is_open_for_applications(mission):
        return False
    if getattr(mission, 'enterprise_only', False):
        return False
    if has_applied(user, mission):
        return False
    if mission.requires_verified_provider and user.kyc_status != User.KYCStatus.VERIFIED:
        return False
    if mission_requires_id_verification(mission) and user.kyc_status != User.KYCStatus.VERIFIED:
        return False
    if not meets_min_reputation(user, mission):
        return False
    try:
        return user.provider_profile.is_available
    except Exception:
        return False


def get_apply_block_reason(user, mission) -> str | None:
    """Code explicite pour l'UI (mobile/web) quand can_apply est False."""
    if not user or not user.is_authenticated:
        return 'auth_required'
    if has_applied(user, mission):
        return 'already_applied'
    if mission.provider_id or getattr(mission, 'assigned_enterprise_id', None):
        return 'assigned'
    if mission.status != Mission.Status.FUNDED:
        return 'closed'
    if getattr(mission, 'listing_mode', Mission.ListingMode.OPEN) == Mission.ListingMode.INVITE_ONLY:
        return 'invite_only'
    if getattr(user, 'user_type', '') == User.UserType.ENTERPRISE:
        from apps.users.enterprise_services import enterprise_can_apply
        if enterprise_can_apply(user, mission):
            return None
        if mission.client_id == user.id:
            return 'own_mission'
        return 'enterprise_ineligible'
    if getattr(mission, 'enterprise_only', False):
        return 'enterprise_only'
    if not can_act_as_provider(user) or get_effective_role(user) != 'provider':
        return 'wrong_role'
    if not can_access_platform(user):
        return 'kyc_incomplete'
    if mission.requires_verified_provider and user.kyc_status != User.KYCStatus.VERIFIED:
        return 'kyc_required'
    if mission_requires_id_verification(mission) and user.kyc_status != User.KYCStatus.VERIFIED:
        return 'kyc_required'
    if not meets_min_reputation(user, mission):
        return 'reputation_too_low'
    try:
        if not user.provider_profile.is_available:
            return 'unavailable'
    except Exception:
        return 'profile_incomplete'
    return None


def can_apply_to_mission(user, mission) -> bool:
    """Prestataire indépendant ou entreprise (gérant)."""
    if getattr(user, 'user_type', '') == User.UserType.ENTERPRISE:
        from apps.users.enterprise_services import enterprise_can_apply
        return enterprise_can_apply(user, mission)
    return provider_can_apply_to_mission(user, mission)
