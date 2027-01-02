"""Revenus de la plateforme en paiement direct : abonnements et mises en avant.

Kliq encaisse ces montants pour son propre compte (aucun argent de mission ne transite).
"""
import uuid

from django.conf import settings
from django.db import models


class Purchase(models.Model):
    class Kind(models.TextChoices):
        PROVIDER_PRO = 'provider_pro', 'Abonnement Prestataire Pro'
        ENTERPRISE_PRO = 'enterprise_pro', 'Abonnement Entreprise'
        MISSION_BOOST = 'mission_boost', 'Mise en avant de mission'
        PROFILE_BOOST = 'profile_boost', 'Mise en avant du profil'
        CLIENT_REGULAR = 'client_regular', 'Abonnement Client régulier'

    class Status(models.TextChoices):
        PENDING = 'pending', 'En attente de paiement'
        PAID = 'paid', 'Payé'
        FAILED = 'failed', 'Échoué'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='purchases')
    kind = models.CharField(max_length=20, choices=Kind.choices)
    mission = models.ForeignKey(
        'missions.Mission', on_delete=models.CASCADE, null=True, blank=True, related_name='boosts',
    )
    amount = models.DecimalField(max_digits=12, decimal_places=0)
    duration_days = models.PositiveIntegerField()
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PENDING)
    starts_at = models.DateTimeField(blank=True, null=True)
    ends_at = models.DateTimeField(blank=True, null=True)

    phone_number = models.CharField(max_length=20, blank=True, default='')
    operator = models.CharField(max_length=20, blank=True, default='')
    external_reference = models.CharField(max_length=120, blank=True, default='', db_index=True)
    checkout_url = models.URLField(max_length=500, blank=True, default='')
    metadata = models.JSONField(default=dict, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    paid_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        db_table = 'platform_purchases'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', 'kind', 'status', 'ends_at']),
            models.Index(fields=['mission', 'kind', 'status', 'ends_at']),
        ]

    def __str__(self):
        return f'{self.get_kind_display()} — {self.user} ({self.get_status_display()})'
