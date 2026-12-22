"""Signalements entre utilisateurs et sanctions graduées.

Sans argent bloqué (paiement direct), la plateforme ne rembourse rien : un signalement
sert à établir les faits, puis à avertir, suspendre ou bannir.
"""
import uuid

from django.conf import settings
from django.db import models


class Report(models.Model):
    class Reason(models.TextChoices):
        WORK_NOT_DONE = 'work_not_done', 'Travail non fait ou mal fait'
        UNPAID = 'unpaid', 'Client qui ne paie pas'
        NO_SHOW = 'no_show', 'Absence au rendez-vous'
        BEHAVIOR = 'behavior', 'Comportement inapproprié'
        FRAUD = 'fraud', 'Fraude ou arnaque'
        FAKE_PROFILE = 'fake_profile', 'Faux profil'
        OTHER = 'other', 'Autre'

    class Status(models.TextChoices):
        OPEN = 'open', 'Ouvert'
        UNDER_REVIEW = 'under_review', "En cours d'examen"
        FOUNDED = 'founded', 'Fondé'
        UNFOUNDED = 'unfounded', 'Non fondé'

    class Sanction(models.TextChoices):
        NONE = '', 'Aucune'
        WARNING = 'warning', 'Avertissement'
        SUSPENSION = 'suspension', 'Suspension'
        BAN = 'ban', 'Bannissement'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    reporter = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='reports_sent',
    )
    reported_user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='reports_received',
    )
    mission = models.ForeignKey(
        'missions.Mission', on_delete=models.SET_NULL, null=True, blank=True, related_name='reports',
    )
    reason = models.CharField(max_length=20, choices=Reason.choices)
    description = models.TextField()
    evidence = models.FileField(upload_to='reports/evidence/', blank=True, null=True)

    status = models.CharField(max_length=20, choices=Status.choices, default=Status.OPEN)
    admin_note = models.TextField(blank=True, default='')
    decided_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='reports_decided',
    )
    decided_at = models.DateTimeField(blank=True, null=True)
    sanction = models.CharField(max_length=20, choices=Sanction.choices, blank=True, default='')

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'user_reports'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['status', 'created_at']),
            models.Index(fields=['reported_user', 'status']),
        ]

    def __str__(self):
        return f'Signalement {self.get_reason_display()} — {self.reported_user}'
