"""
BlockTask 2.0 — Offres commerciales, négociation structurée et accords.
"""

from decimal import Decimal
import uuid

from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models
from django.utils import timezone


class Offer(models.Model):
    """Proposition commerciale d'un prestataire (réponse à une mission budget)."""

    class Status(models.TextChoices):
        DRAFT = 'draft', 'Brouillon'
        SUBMITTED = 'submitted', 'Soumise'
        VIEWED = 'viewed', 'Consultée'
        NEGOTIATING = 'negotiating', 'En négociation'
        ACCEPTED = 'accepted', 'Acceptée'
        REFUSED = 'refused', 'Refusée'
        WITHDRAWN = 'withdrawn', 'Retirée'
        EXPIRED = 'expired', 'Expirée'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    mission = models.ForeignKey(
        'missions.Mission',
        on_delete=models.CASCADE,
        related_name='commercial_offers',
    )
    provider = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='commercial_offers',
    )
    # Lien optionnel avec l'ancienne candidature (compatibilité)
    application = models.OneToOneField(
        'missions.MissionApplication',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='commercial_offer',
    )

    price = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.01'))],
    )
    currency = models.CharField(max_length=3, default='XOF')
    solution_description = models.TextField(
        blank=True,
        help_text='Méthode / approche proposée',
    )
    conditions = models.TextField(blank=True)
    estimated_duration_minutes = models.PositiveIntegerField(null=True, blank=True)
    availability_note = models.CharField(max_length=255, blank=True)
    expires_at = models.DateTimeField(null=True, blank=True)

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.SUBMITTED,
    )
    viewed_at = models.DateTimeField(null=True, blank=True)
    responded_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'commercial_offers'
        ordering = ['price', '-created_at']
        unique_together = [('mission', 'provider')]
        indexes = [
            models.Index(fields=['mission', 'status']),
            models.Index(fields=['provider', 'status']),
        ]

    def __str__(self):
        return f'Offre {self.price} {self.currency} — {self.provider_id}'

    @property
    def is_open(self):
        if self.status not in (
            self.Status.SUBMITTED,
            self.Status.VIEWED,
            self.Status.NEGOTIATING,
        ):
            return False
        if self.expires_at and self.expires_at < timezone.now():
            return False
        return True


class Negotiation(models.Model):
    """Fil de négociation structurée (mission ou service catalogue)."""

    class Status(models.TextChoices):
        OPEN = 'open', 'Ouverte'
        AGREED = 'agreed', 'Accord trouvé'
        CANCELLED = 'cancelled', 'Annulée'
        EXPIRED = 'expired', 'Expirée'

    class SubjectType(models.TextChoices):
        MISSION_OFFER = 'mission_offer', 'Offre sur mission'
        CATALOG_SERVICE = 'catalog_service', 'Service catalogue'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    subject_type = models.CharField(
        max_length=30,
        choices=SubjectType.choices,
    )
    client = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='negotiations_as_client',
    )
    provider = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='negotiations_as_provider',
    )
    mission = models.ForeignKey(
        'missions.Mission',
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='negotiations',
    )
    service = models.ForeignKey(
        'catalog.Service',
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='negotiations',
    )
    offer = models.ForeignKey(
        Offer,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='negotiations',
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.OPEN,
    )
    final_price = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        null=True,
        blank=True,
    )
    currency = models.CharField(max_length=3, default='XOF')
    expires_at = models.DateTimeField(null=True, blank=True)
    locked_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'negotiations'
        ordering = ['-updated_at']
        indexes = [
            models.Index(fields=['client', 'status']),
            models.Index(fields=['provider', 'status']),
            models.Index(fields=['status', 'updated_at']),
        ]

    def __str__(self):
        return f'Négociation {self.subject_type} ({self.status})'


class PriceProposal(models.Model):
    """Proposition / contre-proposition monétaire historisée."""

    class Status(models.TextChoices):
        PENDING = 'pending', 'En attente'
        ACCEPTED = 'accepted', 'Acceptée'
        REFUSED = 'refused', 'Refusée'
        SUPERSEDED = 'superseded', 'Remplacée'
        EXPIRED = 'expired', 'Expirée'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    negotiation = models.ForeignKey(
        Negotiation,
        on_delete=models.CASCADE,
        related_name='proposals',
    )
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='price_proposals',
    )
    amount = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.01'))],
    )
    currency = models.CharField(max_length=3, default='XOF')
    message = models.TextField(blank=True)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
    )
    expires_at = models.DateTimeField(null=True, blank=True)
    parent = models.ForeignKey(
        'self',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='counters',
    )
    responded_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'price_proposals'
        ordering = ['created_at']

    def __str__(self):
        return f'{self.amount} {self.currency} ({self.status})'

    @property
    def is_actionable(self):
        if self.status != self.Status.PENDING:
            return False
        if self.expires_at and self.expires_at < timezone.now():
            return False
        return True


class Agreement(models.Model):
    """Accord commercial verrouillé (version 1 ; avenants en phase ultérieure)."""

    class Status(models.TextChoices):
        ACTIVE = 'active', 'Actif'
        SUPERSEDED = 'superseded', 'Remplacé'
        CANCELLED = 'cancelled', 'Annulé'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    negotiation = models.OneToOneField(
        Negotiation,
        on_delete=models.CASCADE,
        related_name='agreement',
        null=True,
        blank=True,
    )
    mission = models.ForeignKey(
        'missions.Mission',
        on_delete=models.CASCADE,
        related_name='agreements',
    )
    offer = models.ForeignKey(
        Offer,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='agreements',
    )
    client = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='agreements_as_client',
    )
    provider = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='agreements_as_provider',
    )

    final_price = models.DecimalField(max_digits=15, decimal_places=2)
    currency = models.CharField(max_length=3, default='XOF')
    includes_snapshot = models.TextField(blank=True)
    conditions_snapshot = models.TextField(blank=True)
    version = models.PositiveIntegerField(default=1)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.ACTIVE,
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'commercial_agreements'
        ordering = ['-created_at']

    def __str__(self):
        return f'Accord v{self.version} — {self.final_price} {self.currency}'


class AgreementAmendment(models.Model):
    """Avenant proposé sur un accord actif — nécessite acceptation des deux parties."""

    class Status(models.TextChoices):
        PENDING = 'pending', 'En attente'
        ACCEPTED = 'accepted', 'Accepté'
        REFUSED = 'refused', 'Refusé'
        CANCELLED = 'cancelled', 'Annulé'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    agreement = models.ForeignKey(
        Agreement,
        on_delete=models.CASCADE,
        related_name='amendments',
    )
    proposed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='proposed_amendments',
    )
    new_price = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal('0.01'))],
    )
    new_includes = models.TextField(blank=True)
    new_conditions = models.TextField(blank=True)
    reason = models.TextField()
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
    )
    responded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='responded_amendments',
    )
    response_message = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    responded_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'commercial_amendments'
        ordering = ['-created_at']

    def __str__(self):
        return f'Avenant {self.status} sur accord {self.agreement_id}'
