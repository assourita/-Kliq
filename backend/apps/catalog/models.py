"""
BlockTask 2.0 — Catalogue permanent de services prestataires / entreprises.
"""

from decimal import Decimal
import uuid

from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models
from django.utils.text import slugify


class Service(models.Model):
    """Prestation publiée dans la vitrine d'un prestataire ou d'une entreprise."""

    class PricingType(models.TextChoices):
        FIXED = 'fixed', 'Prix fixe'
        NEGOTIABLE = 'negotiable', 'Prix négociable'
        QUOTE = 'quote', 'Sur devis'

    class Status(models.TextChoices):
        DRAFT = 'draft', 'Brouillon'
        ACTIVE = 'active', 'Actif'
        PAUSED = 'paused', 'Temporairement désactivé'
        ARCHIVED = 'archived', 'Archivé'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    provider = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='catalog_services',
        help_text='Compte prestataire ou entreprise propriétaire du service',
    )
    enterprise = models.ForeignKey(
        'users.EnterpriseProfile',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='catalog_services',
        help_text='Si le service appartient à une entreprise',
    )
    category = models.ForeignKey(
        'missions.Category',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='catalog_services',
    )

    title = models.CharField(max_length=200)
    slug = models.SlugField(max_length=220, blank=True)
    description = models.TextField()
    cover_image = models.ImageField(upload_to='catalog/covers/', blank=True, null=True)

    pricing_type = models.CharField(
        max_length=20,
        choices=PricingType.choices,
        default=PricingType.FIXED,
    )
    price = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0'))],
        help_text='Prix affiché (fixe ou prix initial si négociable)',
    )
    min_price = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal('0'))],
        help_text='Prix minimum privé (négociation) — non exposé au client',
    )
    currency = models.CharField(max_length=3, default='XOF')

    estimated_duration_minutes = models.PositiveIntegerField(default=60)
    service_area = models.CharField(
        max_length=255,
        blank=True,
        help_text='Zone d\'intervention (ex. Bamako, ACI 2000)',
    )
    city = models.CharField(max_length=100, blank=True, default='Bamako')
    latitude = models.FloatField(null=True, blank=True)
    longitude = models.FloatField(null=True, blank=True)

    conditions = models.TextField(blank=True)
    includes = models.TextField(blank=True, help_text='Prestations incluses')
    excludes = models.TextField(blank=True, help_text='Prestations exclues')
    materials_provided = models.TextField(blank=True)
    execution_delay_hours = models.PositiveIntegerField(
        default=24,
        help_text='Délai d\'exécution indicatif en heures',
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.DRAFT,
    )
    is_featured = models.BooleanField(default=False)
    auto_accept_orders = models.BooleanField(
        default=False,
        help_text='Si vrai, les commandes à prix fixe pré-assignent sans confirmation manuelle',
    )
    offer_validity_hours = models.PositiveIntegerField(
        default=48,
        help_text='Durée de validité des propositions (mode négociable)',
    )

    views_count = models.PositiveIntegerField(default=0)
    orders_count = models.PositiveIntegerField(default=0)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'catalog_services'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['status', 'pricing_type']),
            models.Index(fields=['provider', 'status']),
            models.Index(fields=['category', 'status']),
            models.Index(fields=['city', 'status']),
        ]

    def __str__(self):
        return f'{self.title} ({self.get_pricing_type_display()})'

    def save(self, *args, **kwargs):
        if not self.slug:
            base = slugify(self.title)[:180] or 'service'
            candidate = base
            n = 1
            while Service.objects.filter(provider=self.provider, slug=candidate).exclude(pk=self.pk).exists():
                n += 1
                candidate = f'{base}-{n}'
            self.slug = candidate
        super().save(*args, **kwargs)

    @property
    def is_publicly_visible(self):
        return self.status == self.Status.ACTIVE


class ServiceOption(models.Model):
    """Option / supplément payant rattaché à un service."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    service = models.ForeignKey(
        Service,
        on_delete=models.CASCADE,
        related_name='options',
    )
    name = models.CharField(max_length=150)
    description = models.TextField(blank=True)
    price = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0'))],
    )
    is_active = models.BooleanField(default=True)
    is_required = models.BooleanField(default=False)
    sort_order = models.PositiveIntegerField(default=0)

    class Meta:
        db_table = 'catalog_service_options'
        ordering = ['sort_order', 'name']

    def __str__(self):
        return f'{self.name} (+{self.price})'


class ServiceMedia(models.Model):
    """Galerie d'un service catalogue."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    service = models.ForeignKey(
        Service,
        on_delete=models.CASCADE,
        related_name='media',
    )
    image = models.ImageField(upload_to='catalog/gallery/')
    caption = models.CharField(max_length=255, blank=True)
    sort_order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'catalog_service_media'
        ordering = ['sort_order', 'created_at']

    def __str__(self):
        return f'Média {self.service_id}'
