"""
BlockTask 2.0 — Caution conditionnelle (Guarantee) et registre financier (Ledger).
"""

from decimal import Decimal
import uuid

from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models


class Guarantee(models.Model):
    """Caution conditionnelle liée à une mission — traçable et contestable."""

    class Status(models.TextChoices):
        NOT_REQUIRED = 'not_required', 'Non requise'
        REQUIRED = 'required', 'Requise'
        PENDING_DEPOSIT = 'pending_deposit', 'En attente de dépôt'
        HELD = 'held', 'Bloquée'
        RELEASED = 'released', 'Restituée'
        PARTIAL_RELEASE = 'partial_release', 'Restituée partiellement'
        FORFEITED = 'forfeited', 'Retenue'
        DISPUTED = 'disputed', 'Contestée'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    mission = models.OneToOneField(
        'missions.Mission',
        on_delete=models.CASCADE,
        related_name='guarantee',
    )
    provider = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='guarantees',
        null=True,
        blank=True,
    )

    required = models.BooleanField(default=False)
    amount = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        default=Decimal('0'),
        validators=[MinValueValidator(Decimal('0'))],
    )
    amount_held = models.DecimalField(max_digits=15, decimal_places=2, default=Decimal('0'))
    amount_released = models.DecimalField(max_digits=15, decimal_places=2, default=Decimal('0'))
    amount_forfeited = models.DecimalField(max_digits=15, decimal_places=2, default=Decimal('0'))
    currency = models.CharField(max_length=3, default='XOF')

    deposit_mode = models.CharField(max_length=40, blank=True, default='')
    reason = models.TextField(blank=True, default='')
    release_conditions = models.TextField(
        blank=True,
        default='Restitution après validation de la mission, sauf litige ou pénalité justifiée.',
    )
    status = models.CharField(
        max_length=30,
        choices=Status.choices,
        default=Status.NOT_REQUIRED,
    )

    deposited_at = models.DateTimeField(null=True, blank=True)
    released_at = models.DateTimeField(null=True, blank=True)
    forfeiture_reason = models.TextField(blank=True, default='')
    evaluation_snapshot = models.JSONField(default=dict, blank=True)

    # Contestation (cahier des charges : justification + procédure)
    class ContestStatus(models.TextChoices):
        NONE = 'none', 'Aucune'
        OPEN = 'open', 'Ouverte'
        UPHELD = 'upheld', 'Acceptée (restitution)'
        REJECTED = 'rejected', 'Rejetée'

    contest_status = models.CharField(
        max_length=20,
        choices=ContestStatus.choices,
        default=ContestStatus.NONE,
    )
    contest_reason = models.TextField(blank=True, default='')
    contested_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='guarantee_contests',
    )
    contested_at = models.DateTimeField(null=True, blank=True)
    contest_resolution = models.TextField(blank=True, default='')
    contest_resolved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='guarantee_contest_resolutions',
    )
    contest_resolved_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'finance_guarantees'
        ordering = ['-created_at']

    def __str__(self):
        return f'Caution mission {self.mission_id} — {self.amount} ({self.status})'


class LedgerEntry(models.Model):
    """Écriture du registre financier interne (traçabilité comptable)."""

    class EntryType(models.TextChoices):
        CLIENT_PAYMENT = 'client_payment', 'Paiement client'
        ESCROW_HOLD = 'escrow_hold', 'Blocage escrow'
        ESCROW_RELEASE = 'escrow_release', 'Libération escrow'
        PLATFORM_COMMISSION = 'platform_commission', 'Commission plateforme'
        PROVIDER_PAYOUT = 'provider_payout', 'Reversement prestataire'
        REFUND = 'refund', 'Remboursement'
        GUARANTEE_HOLD = 'guarantee_hold', 'Blocage caution'
        GUARANTEE_RELEASE = 'guarantee_release', 'Restitution caution'
        GUARANTEE_FORFEIT = 'guarantee_forfeit', 'Retenue caution'
        ADJUSTMENT = 'adjustment', 'Ajustement'

    class Direction(models.TextChoices):
        DEBIT = 'debit', 'Débit'
        CREDIT = 'credit', 'Crédit'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    mission = models.ForeignKey(
        'missions.Mission',
        on_delete=models.CASCADE,
        related_name='ledger_entries',
        null=True,
        blank=True,
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='ledger_entries',
    )
    entry_type = models.CharField(max_length=40, choices=EntryType.choices)
    direction = models.CharField(max_length=10, choices=Direction.choices)
    amount = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.01'))],
    )
    currency = models.CharField(max_length=3, default='XOF')
    label = models.CharField(max_length=255)
    reference = models.CharField(max_length=100, blank=True, default='')
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'finance_ledger_entries'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['mission', 'entry_type']),
            models.Index(fields=['user', 'created_at']),
            models.Index(fields=['entry_type', 'created_at']),
        ]

    def __str__(self):
        return f'{self.entry_type} {self.direction} {self.amount} {self.currency}'
