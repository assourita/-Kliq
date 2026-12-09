from rest_framework.permissions import BasePermission, SAFE_METHODS


def _is_provider_like(user):
    if not user or not user.is_authenticated:
        return False
    if getattr(user, 'user_type', None) in ('provider', 'enterprise'):
        return True
    if getattr(user, 'secondary_role', None) in ('provider', 'enterprise'):
        return True
    return False


def _is_admin(user):
    return bool(
        user
        and user.is_authenticated
        and (user.is_staff or getattr(user, 'user_type', '') == 'admin')
    )


class IsProviderOrReadOnly(BasePermission):
    """Lecture publique des services actifs ; écriture réservée aux prestataires / entreprises."""

    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return True
        return _is_provider_like(request.user) or _is_admin(request.user)

    def has_object_permission(self, request, view, obj):
        if request.method in SAFE_METHODS:
            return True
        if _is_admin(request.user):
            return True
        return obj.provider_id == request.user.id


class CanOrderCatalogService(BasePermission):
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated)
