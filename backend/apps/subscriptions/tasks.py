"""Rappels d'abonnement et bilan mensuel des clients réguliers."""
import logging
from datetime import timedelta

from celery import shared_task
from django.utils import timezone

from .models import Purchase
from .services import SUBSCRIPTION_KINDS, _active, monthly_summary

logger = logging.getLogger(__name__)

REMINDER_DAYS = 3
RENEWABLE_KINDS = (*SUBSCRIPTION_KINDS, Purchase.Kind.CLIENT_REGULAR)


@shared_task(name='subscriptions.send_reminders')
def send_reminders() -> int:
    """Prévient une fois, 3 jours avant la fin, ceux qui n'ont pas déjà prolongé."""
    from apps.notifications.services import create_notification

    now = timezone.now()
    ending = _active(Purchase.objects.filter(kind__in=RENEWABLE_KINDS, user__is_active=True)).filter(
        ends_at__lte=now + timedelta(days=REMINDER_DAYS),
    ).select_related('user')
    sent = 0
    for purchase in ending:
        if (purchase.metadata or {}).get('reminded_at'):
            continue
        renewed = Purchase.objects.filter(
            user=purchase.user, kind=purchase.kind, status=Purchase.Status.PAID, ends_at__gt=purchase.ends_at,
        ).exists()
        if renewed:
            continue
        purchase.metadata = {**(purchase.metadata or {}), 'reminded_at': now.isoformat()}
        purchase.save(update_fields=['metadata'])
        create_notification(
            purchase.user, 'system_announcement', 'Votre abonnement se termine bientôt',
            f'{purchase.get_kind_display()} : actif jusqu\'au {timezone.localtime(purchase.ends_at):%d/%m/%Y}. '
            'Prolongez-le depuis la page Abonnement, les jours restants sont conservés.',
            priority='high',
        )
        sent += 1
    return sent


@shared_task(name='subscriptions.send_monthly_summaries')
def send_monthly_summaries() -> int:
    """Envoie le 1er du mois le bilan du mois écoulé aux clients réguliers."""
    from apps.notifications.services import create_notification

    last_month = timezone.localtime().replace(day=1) - timedelta(days=1)
    sent = 0
    for purchase in _active(
        Purchase.objects.filter(kind=Purchase.Kind.CLIENT_REGULAR, user__is_active=True)
    ).select_related('user'):
        s = monthly_summary(purchase.user, last_month)
        create_notification(
            purchase.user, 'system_announcement', f'Votre bilan de {s["month"]}',
            f'{s["published"]} mission(s) publiée(s), {s["completed"]} terminée(s), '
            f'{int(s["spent"])} FCFA de prestations.',
        )
        sent += 1
    return sent
