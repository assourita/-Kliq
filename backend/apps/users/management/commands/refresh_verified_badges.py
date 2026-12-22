"""Recalcule le badge « Vérifié » de tous les prestataires et entreprises.

À lancer une fois après le déploiement, puis chaque jour (les sanctions de plus de
90 jours cessent alors de compter).
"""
from django.core.management.base import BaseCommand
from django.db.models import Q

from apps.users.models import User
from apps.users.trust import refresh_verified_badge


class Command(BaseCommand):
    help = 'Recalcule le badge « Vérifié » des prestataires et des entreprises.'

    def handle(self, *args, **options):
        qs = User.objects.filter(
            Q(provider_profile__isnull=False) | Q(enterprise_profile__isnull=False),
            is_active=True,
        ).distinct()
        earned = 0
        for user in qs.iterator():
            if refresh_verified_badge(user):
                earned += 1
        self.stdout.write(self.style.SUCCESS(f'{earned} badge(s) « Vérifié » sur {qs.count()} compte(s).'))
