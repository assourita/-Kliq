"""
BlockTask Mission Models
Modèles pour la gestion des missions et tâches
"""

from django.db import models
from django.core.validators import MinValueValidator
import uuid


class Category(models.Model):
    """Catégories de missions"""
    
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=100, unique=True)
    slug = models.SlugField(unique=True)
    description = models.TextField(blank=True)
    icon = models.CharField(max_length=50, blank=True)  # Nom d'icône
    is_active = models.BooleanField(default=True)
    order = models.PositiveIntegerField(default=0)
    
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        db_table = 'categories'
        ordering = ['order', 'name']
        verbose_name_plural = 'Categories'
    
    def __str__(self):
        return self.name


class Mission(models.Model):
    """Mission principale créée par un client"""
    
    class Status(models.TextChoices):
        DRAFT = 'draft', 'Brouillon'
        PENDING = 'pending', 'En attente'
        FUNDED = 'funded', 'Financée'  # Fonds bloqués en escrow
        ACCEPTED = 'accepted', 'Acceptée'  # Par un prestataire
        IN_PROGRESS = 'in_progress', 'En cours'
        SUBMITTED = 'submitted', 'Preuves soumises'
        COMPLETED = 'completed', 'Terminée'
        CANCELLED = 'cancelled', 'Annulée'
        DISPUTED = 'disputed', 'En litige'
        EXPIRED = 'expired', 'Expirée'
    
    class Priority(models.TextChoices):
        LOW = 'low', 'Basse'
        NORMAL = 'normal', 'Normale'
        HIGH = 'high', 'Haute'
        URGENT = 'urgent', 'Urgente'

    class ListingMode(models.TextChoices):
        OPEN = 'open', 'Appel ouvert'
        INVITE_ONLY = 'invite_only', 'Sur invitation'

    class PricingMode(models.TextChoices):
        CLIENT_BUDGET = 'client_budget', 'Budget client'
        CATALOG_FIXED = 'catalog_fixed', 'Catalogue prix fixe'
        CATALOG_NEGOTIABLE = 'catalog_negotiable', 'Catalogue négociable'
        CATALOG_QUOTE = 'catalog_quote', 'Catalogue sur devis'
    
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    mission_hash = models.CharField(max_length=64, unique=True, blank=True, null=True)
    
    # Relations
    client = models.ForeignKey(
        'users.User',
        on_delete=models.CASCADE,
        related_name='client_missions'
    )
    provider = models.ForeignKey(
        'users.User',
        on_delete=models.SET_NULL,
        related_name='provider_missions',
        blank=True,
        null=True
    )
    assigned_enterprise = models.ForeignKey(
        'users.EnterpriseProfile',
        on_delete=models.SET_NULL,
        related_name='provider_missions',
        blank=True,
        null=True,
        help_text='Entreprise prestataire contractuelle (caution sur solde entreprise)',
    )
    executing_employee = models.ForeignKey(
        'users.Employee',
        on_delete=models.SET_NULL,
        related_name='executed_missions',
        blank=True,
        null=True,
        help_text='Chef d\'équipe / employé principal qui exécute la mission',
    )
    assigned_team = models.ForeignKey(
        'enterprises.EnterpriseTeam',
        on_delete=models.SET_NULL,
        related_name='missions',
        blank=True,
        null=True,
        help_text='Équipe entreprise affectée (si affectation par équipe)',
    )
    category = models.ForeignKey(
        Category,
        on_delete=models.SET_NULL,
        null=True,
        related_name='missions'
    )
    
    # Informations de base
    title = models.CharField(max_length=255)
    description = models.TextField()
    requirements = models.TextField(blank=True)
    
    # Localisation
    pickup_address = models.TextField(blank=True)
    pickup_latitude = models.FloatField(blank=True, null=True)
    pickup_longitude = models.FloatField(blank=True, null=True)
    # pickup_point - removed GIS dependency
    
    delivery_address = models.TextField(blank=True)
    delivery_latitude = models.FloatField(blank=True, null=True)
    delivery_longitude = models.FloatField(blank=True, null=True)
    # delivery_point - removed GIS dependency
    
    # Financier
    budget = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        validators=[MinValueValidator(0)]
    )
    final_price = models.DecimalField(max_digits=15, decimal_places=2, blank=True, null=True)
    currency = models.CharField(max_length=3, default='XOF')
    
    # Caution
    required_deposit = models.DecimalField(max_digits=15, decimal_places=2, default=0)
    deposit_amount = models.DecimalField(max_digits=15, decimal_places=2, default=0)
    deposit_paid = models.BooleanField(default=False)
    deposit_tx_hash = models.CharField(max_length=66, blank=True, null=True)
    deposit_deadline = models.DateTimeField(
        blank=True,
        null=True,
        help_text='Délai pour déposer la caution après acceptation (4h par défaut)',
    )
    
    # Timing
    deadline = models.DateTimeField()
    expected_duration = models.PositiveIntegerField(help_text="Durée estimée en minutes", default=60)
    started_at = models.DateTimeField(blank=True, null=True)
    completed_at = models.DateTimeField(blank=True, null=True)

    # Expiration : décision client requise si échéance dépassée avec prestataire assigné
    expiry_decision_pending = models.BooleanField(
        default=False,
        help_text='Le client doit choisir de continuer ou annuler après expiration de l\'échéance',
    )
    expiry_decision_due_at = models.DateTimeField(
        blank=True,
        null=True,
        help_text='Date limite pour la décision client avant annulation automatique',
    )
    late_notified_at = models.DateTimeField(
        blank=True,
        null=True,
        help_text='Retard signalé aux deux parties (mission en cours, échéance dépassée)',
    )

    class CancelRequestStatus(models.TextChoices):
        NONE = '', 'Aucune'
        PENDING = 'pending', 'En attente du prestataire'
        ACCEPTED = 'accepted', 'Acceptée'
        REFUSED = 'refused', 'Refusée (litige ouvert)'

    cancel_request_status = models.CharField(
        max_length=10,
        choices=CancelRequestStatus.choices,
        blank=True,
        default='',
    )
    cancel_requested_at = models.DateTimeField(blank=True, null=True)
    cancel_request_due_at = models.DateTimeField(
        blank=True,
        null=True,
        help_text='Sans réponse du prestataire à cette date, un litige est ouvert',
    )
    cancel_request_reason = models.TextField(blank=True, default='')

    # Remboursement client en échec : relancé automatiquement
    refund_pending = models.BooleanField(default=False)
    refund_attempts = models.PositiveSmallIntegerField(default=0)
    refund_last_error = models.TextField(blank=True, default='')
    
    # Statut
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.DRAFT
    )
    # Conservé à l'ouverture d'un litige pour le workflow UI (évite de « rétrograder » l'étape)
    status_before_dispute = models.CharField(
        max_length=20,
        blank=True,
        null=True,
        help_text='Statut métier juste avant le passage en litige',
    )
    priority = models.CharField(
        max_length=20,
        choices=Priority.choices,
        default=Priority.NORMAL
    )
    listing_mode = models.CharField(
        max_length=20,
        choices=ListingMode.choices,
        default=ListingMode.OPEN,
        help_text='open = visible sur le marché / appels ; invite_only = sollicitation ciblée uniquement',
    )

    # BlockTask 2.0 — origine commerciale
    pricing_mode = models.CharField(
        max_length=30,
        choices=PricingMode.choices,
        default=PricingMode.CLIENT_BUDGET,
        help_text='Mode de tarification à l\'origine de la mission',
    )
    source_service = models.ForeignKey(
        'catalog.Service',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='missions',
        help_text='Service catalogue à l\'origine de la commande (si applicable)',
    )
    catalog_options = models.JSONField(
        default=dict,
        blank=True,
        help_text='Options catalogue sélectionnées + détail des montants',
    )
    booking_notes = models.TextField(blank=True, default='')
    provider_booking_confirmed = models.BooleanField(
        default=False,
        help_text='Prestataire a confirmé sa disponibilité (commande catalogue)',
    )
    provider_booking_confirmed_at = models.DateTimeField(blank=True, null=True)
    
    # Options avancées
    requires_verified_provider = models.BooleanField(default=False)
    min_reputation_score = models.FloatField(default=0)
    enterprise_only = models.BooleanField(default=False)
    requires_gps_tracking = models.BooleanField(default=True)
    provider_gps_consent_at = models.DateTimeField(
        blank=True,
        null=True,
        help_text="Prestataire a accepté le partage GPS jusqu'à la fin de la mission",
    )
    requires_qr_validation = models.BooleanField(default=False)
    
    # Validation automatique (48h par défaut si client ne valide pas)
    auto_validation_delay = models.PositiveIntegerField(
        help_text="Heures avant validation auto",
        default=48
    )
    auto_validation_scheduled_at = models.DateTimeField(blank=True, null=True)

    # Demande de correction (client) avant litige — BlockTask 2.0
    revision_requested = models.BooleanField(default=False)
    revision_reason = models.TextField(blank=True, default='')
    revision_requested_at = models.DateTimeField(blank=True, null=True)
    revision_count = models.PositiveSmallIntegerField(default=0)
    
    # Blockchain
    escrow_tx_hash = models.CharField(max_length=66, blank=True, null=True)
    mission_contract_id = models.PositiveIntegerField(blank=True, null=True)
    blockchain_status = models.CharField(max_length=20, default='pending')
    
    # Paiement direct (PAYMENT_MODE=direct) : client et prestataire se paient entre eux.
    # La plateforme ne fait qu'enregistrer leurs déclarations.
    class DirectPaymentMethod(models.TextChoices):
        CASH = 'cash', 'Espèces'
        ORANGE_MONEY = 'orange_money', 'Orange Money'
        MOOV_MONEY = 'moov_money', 'Moov Money'
        OTHER = 'other', 'Autre'

    direct_payment_method = models.CharField(
        max_length=20, choices=DirectPaymentMethod.choices, blank=True, default='',
    )
    direct_payment_declared_at = models.DateTimeField(
        blank=True, null=True, help_text='Le client déclare avoir payé le prestataire',
    )
    direct_payment_confirmed_at = models.DateTimeField(
        blank=True, null=True, help_text='Le prestataire confirme avoir reçu le paiement',
    )

    # Métadonnées
    views_count = models.PositiveIntegerField(default=0)
    applications_count = models.PositiveIntegerField(default=0)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        db_table = 'missions'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['status', 'created_at']),
            models.Index(fields=['client', 'status']),
            models.Index(fields=['provider', 'status']),
            models.Index(fields=['category', 'status']),
        ]
    
    def __str__(self):
        return f"#{str(self.id)[:8]} - {self.title[:50]}"

    def save(self, *args, **kwargs):
        # En paiement direct, aucune caution n'est exigée : dès qu'un prestataire ou une
        # entreprise est retenu, la mission est considérée « prête à démarrer ».
        from apps.common.africa_config import is_direct_payment
        if is_direct_payment() and (self.provider_id or self.assigned_enterprise_id):
            changed = []
            if not self.deposit_paid:
                self.deposit_paid = True
                changed.append('deposit_paid')
            if self.required_deposit:
                self.required_deposit = 0
                self.deposit_amount = 0
                changed += ['required_deposit', 'deposit_amount']
            if self.deposit_deadline is not None:
                self.deposit_deadline = None
                changed.append('deposit_deadline')
            update_fields = kwargs.get('update_fields')
            if update_fields is not None and changed:
                kwargs['update_fields'] = list(set(update_fields) | set(changed))
        super().save(*args, **kwargs)

    @property
    def direct_payment_status(self) -> str:
        if self.direct_payment_confirmed_at:
            return 'confirmed'
        if self.direct_payment_declared_at:
            return 'declared'
        return 'none'
    
    @property
    def is_active(self):
        return self.status in [
            self.Status.FUNDED,
            self.Status.ACCEPTED,
            self.Status.IN_PROGRESS,
            self.Status.SUBMITTED
        ]
    
    @property
    def can_be_cancelled(self):
        return self.status in [self.Status.PENDING, self.Status.FUNDED]


class MissionApplication(models.Model):
    """Candidature d'un prestataire à une mission"""
    
    class Status(models.TextChoices):
        PENDING = 'pending', 'En attente'
        ACCEPTED = 'accepted', 'Acceptée'
        REJECTED = 'rejected', 'Rejetée'
        WITHDRAWN = 'withdrawn', 'Retirée'
    
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    mission = models.ForeignKey(
        Mission,
        on_delete=models.CASCADE,
        related_name='applications'
    )
    provider = models.ForeignKey(
        'users.User',
        on_delete=models.CASCADE,
        related_name='applications'
    )
    
    # Proposition
    proposed_price = models.DecimalField(max_digits=15, decimal_places=2, blank=True, null=True)
    message = models.TextField(blank=True)
    estimated_duration = models.PositiveIntegerField(help_text="Minutes", blank=True, null=True)
    
    # Statut
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING
    )
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    responded_at = models.DateTimeField(blank=True, null=True)
    
    class Meta:
        db_table = 'mission_applications'
        unique_together = ['mission', 'provider']
        ordering = ['-created_at']
    
    def __str__(self):
        return f"{self.provider} → {self.mission}"


class MissionSolicitation(models.Model):
    """Sollicitation directe d'un prestataire ou d'une entreprise par un client."""

    class TargetType(models.TextChoices):
        PROVIDER = 'provider', 'Prestataire'
        ENTERPRISE = 'enterprise', 'Entreprise'

    class Status(models.TextChoices):
        PENDING = 'pending', 'En attente'
        ACCEPTED = 'accepted', 'Acceptée'
        REJECTED = 'rejected', 'Refusée'
        CANCELLED = 'cancelled', 'Annulée'
        EXPIRED = 'expired', 'Expirée'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    mission = models.ForeignKey(
        Mission,
        on_delete=models.CASCADE,
        related_name='solicitations',
    )
    target_type = models.CharField(
        max_length=20,
        choices=TargetType.choices,
        default=TargetType.PROVIDER,
    )
    provider = models.ForeignKey(
        'users.User',
        on_delete=models.CASCADE,
        related_name='received_solicitations',
        blank=True,
        null=True,
    )
    enterprise = models.ForeignKey(
        'users.EnterpriseProfile',
        on_delete=models.CASCADE,
        related_name='received_solicitations',
        blank=True,
        null=True,
    )
    client = models.ForeignKey(
        'users.User',
        on_delete=models.CASCADE,
        related_name='sent_solicitations',
    )
    message = models.TextField(blank=True)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    responded_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        db_table = 'mission_solicitations'
        ordering = ['-created_at']

    def __str__(self):
        target = self.provider or self.enterprise
        return f"{self.client} → {target} ({self.mission})"


class MissionStatusHistory(models.Model):
    """Historique des changements de statut"""
    
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    mission = models.ForeignKey(
        Mission,
        on_delete=models.CASCADE,
        related_name='status_history'
    )
    old_status = models.CharField(max_length=20)
    new_status = models.CharField(max_length=20)
    changed_by = models.ForeignKey('users.User', on_delete=models.SET_NULL, null=True)
    reason = models.TextField(blank=True)
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        db_table = 'mission_status_history'
        ordering = ['-created_at']
        verbose_name_plural = 'Mission Status Histories'
    
    def __str__(self):
        return f"{self.mission}: {self.old_status} → {self.new_status}"


class MissionBookmark(models.Model):
    """Missions sauvegardées par les prestataires"""
    
    provider = models.ForeignKey(
        'users.User',
        on_delete=models.CASCADE,
        related_name='bookmarked_missions'
    )
    mission = models.ForeignKey(
        Mission,
        on_delete=models.CASCADE,
        related_name='bookmarks'
    )
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        db_table = 'mission_bookmarks'
        unique_together = ['provider', 'mission']
    
    def __str__(self):
        return f"{self.provider} bookmarked {self.mission}"


class MissionReview(models.Model):
    """Évaluation après mission"""
    
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    mission = models.OneToOneField(
        Mission,
        on_delete=models.CASCADE,
        related_name='review'
    )
    
    # Évaluation client → prestataire
    client_rating = models.PositiveSmallIntegerField(validators=[MinValueValidator(1)], blank=True, null=True)
    client_comment = models.TextField(blank=True)
    client_reviewed_at = models.DateTimeField(blank=True, null=True)
    
    # Évaluation prestataire → client
    provider_rating = models.PositiveSmallIntegerField(validators=[MinValueValidator(1)], blank=True, null=True)
    provider_comment = models.TextField(blank=True)
    provider_reviewed_at = models.DateTimeField(blank=True, null=True)
    
    # Signalement
    client_reported_issue = models.TextField(blank=True)
    provider_reported_issue = models.TextField(blank=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        db_table = 'mission_reviews'
    
    def __str__(self):
        return f"Review for {self.mission}"


class MissionCategoryPrice(models.Model):
    """Prix suggérés par catégorie et zone"""
    
    category = models.ForeignKey(Category, on_delete=models.CASCADE)
    city = models.CharField(max_length=100)
    min_price = models.DecimalField(max_digits=15, decimal_places=2)
    max_price = models.DecimalField(max_digits=15, decimal_places=2)
    average_price = models.DecimalField(max_digits=15, decimal_places=2)
    currency = models.CharField(max_length=3, default='XOF')
    
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        db_table = 'mission_category_prices'
        unique_together = ['category', 'city']
    
    def __str__(self):
        return f"{self.category} - {self.city}: {self.average_price}"


class MissionMedia(models.Model):
    """Photos / documents fournis par le client à la création (contexte pour le prestataire)."""

    class MediaKind(models.TextChoices):
        CONTEXT = 'context', 'Photo contexte'
        DOCUMENT = 'document', 'Document'
        OTHER = 'other', 'Autre'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    mission = models.ForeignKey(
        Mission,
        on_delete=models.CASCADE,
        related_name='media_files',
    )
    uploaded_by = models.ForeignKey(
        'users.User',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='uploaded_mission_media',
    )
    field_name = models.CharField(
        max_length=100,
        help_text='Nom du champ schéma (ex: context_photos, defect_photos)',
    )
    label = models.CharField(max_length=255, blank=True)
    kind = models.CharField(
        max_length=20,
        choices=MediaKind.choices,
        default=MediaKind.CONTEXT,
    )
    file = models.FileField(upload_to='missions/media/%Y/%m/%d/')
    file_name = models.CharField(max_length=255)
    file_size = models.PositiveIntegerField(default=0)
    mime_type = models.CharField(max_length=100, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'mission_media'
        ordering = ['created_at']
        indexes = [
            models.Index(fields=['mission', 'field_name']),
        ]

    def __str__(self):
        return f"{self.field_name} — {self.file_name}"
