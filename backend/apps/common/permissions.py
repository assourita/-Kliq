"""Permissions partagées."""
from rest_framework.permissions import BasePermission


def is_platform_admin(user) -> bool:
    return bool(
        user and user.is_authenticated and user.is_active
        and (user.is_staff or getattr(user, 'user_type', '') == 'admin')
    )


class IsPlatformAdmin(BasePermission):
    """Réservé aux administrateurs de la plateforme."""
    message = 'Accès réservé aux administrateurs.'

    def has_permission(self, request, view):
        return is_platform_admin(request.user)
