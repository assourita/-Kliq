from django.db.models.signals import post_save
from django.dispatch import receiver

from .models import ReputationScore, ReputationPenalty
from .services import recalculate_reputation


@receiver(post_save, sender=ReputationPenalty)
def on_penalty_applied(sender, instance, created, **kwargs):
    if created:
        recalculate_reputation(
            instance.user,
            event_type='penalty',
            mission=instance.mission,
            description=f'Pénalité: {instance.get_penalty_type_display()} (-{instance.points_deducted})',
        )


@receiver(post_save, sender=ReputationPenalty)
def refresh_badge_on_penalty(sender, instance, created, **kwargs):
    if created and instance.user_id:
        from apps.users.trust import refresh_verified_badge
        try:
            refresh_verified_badge(instance.user)
        except Exception:
            pass
