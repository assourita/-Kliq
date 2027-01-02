"""Abonnements, mises en avant et quota gratuit (paiement direct uniquement)."""
import logging
from datetime import date, timedelta
from decimal import Decimal
from typing import Optional

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from .models import Purchase

logger = logging.getLogger(__name__)

DURATIONS = {
    Purchase.Kind.PROVIDER_PRO: 30,
    Purchase.Kind.ENTERPRISE_PRO: 30,
    Purchase.Kind.MISSION_BOOST: 3,
    Purchase.Kind.PROFILE_BOOST: 7,
    Purchase.Kind.CLIENT_REGULAR: 30,
}
# Abonnements qui lèvent le quota de candidatures
SUBSCRIPTION_KINDS = (Purchase.Kind.PROVIDER_PRO, Purchase.Kind.ENTERPRISE_PRO)


class PurchaseError(Exception):
    def __init__(self, message: str, code: str = 'invalid', status_code: int = 400):
        super().__init__(message)
        self.code = code
        self.status_code = status_code


def price_for(kind: str) -> int:
    return int(getattr(settings, 'DIRECT_MODE_PRICES', {}).get(kind, 0))


def free_applications_limit() -> int:
    return int(getattr(settings, 'DIRECT_MODE_FREE_APPLICATIONS', 5))


def launch_free_until() -> Optional[date]:
    """Dernier jour de la période de lancement gratuite, ou None si elle est finie ou absente."""
    raw = getattr(settings, 'LAUNCH_FREE_UNTIL', '')
    try:
        until = date.fromisoformat(raw) if raw else None
    except ValueError:
        logger.error('LAUNCH_FREE_UNTIL invalide (attendu AAAA-MM-JJ) : %s', raw)
        return None
    return until if until and timezone.localdate() <= until else None


def _active(qs):
    now = timezone.now()
    return qs.filter(status=Purchase.Status.PAID, starts_at__lte=now, ends_at__gt=now)


def subscription_kind_for(user) -> str:
    """Abonnement qui lève le quota pour ce compte."""
    if getattr(user, 'user_type', '') == 'enterprise':
        return Purchase.Kind.ENTERPRISE_PRO
    return Purchase.Kind.PROVIDER_PRO


def active_subscription(user) -> Optional[Purchase]:
    return _active(Purchase.objects.filter(user=user, kind__in=SUBSCRIPTION_KINDS)).order_by('-ends_at').first()


def has_active_subscription(user) -> bool:
    return active_subscription(user) is not None


def has_profile_boost(user) -> bool:
    return _active(Purchase.objects.filter(user=user, kind=Purchase.Kind.PROFILE_BOOST)).exists()


def boosted_mission_ids():
    return _active(Purchase.objects.filter(kind=Purchase.Kind.MISSION_BOOST)).values('mission_id')


def mission_boost_until(mission):
    p = _active(Purchase.objects.filter(mission=mission, kind=Purchase.Kind.MISSION_BOOST)).order_by('-ends_at').first()
    return p.ends_at if p else None


def applications_this_month(user) -> int:
    from apps.missions.models import MissionApplication

    start = timezone.localtime().replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    return MissionApplication.objects.filter(provider=user, created_at__gte=start).count()


def quota_status(user) -> dict:
    limit = free_applications_limit()
    used = applications_this_month(user)
    unlimited = has_active_subscription(user) or launch_free_until() is not None
    return {
        'unlimited': unlimited,
        'limit': limit,
        'used': used,
        'remaining': None if unlimited else max(limit - used, 0),
    }


def check_application_quota(user) -> Optional[str]:
    """Message d'erreur si le quota gratuit est atteint, sinon None."""
    from apps.common.africa_config import is_direct_payment

    if not is_direct_payment():
        return None
    status = quota_status(user)
    if status['unlimited'] or status['used'] < status['limit']:
        return None
    label = 'Entreprise' if subscription_kind_for(user) == Purchase.Kind.ENTERPRISE_PRO else 'Prestataire Pro'
    return (
        f'Vous avez utilisé vos {status["limit"]} candidatures gratuites ce mois-ci. '
        f'Passez à l\'abonnement {label} pour candidater sans limite.'
    )


def _is_client(user) -> bool:
    return 'client' in (getattr(user, 'user_type', ''), getattr(user, 'secondary_role', ''))


def kinds_for(user) -> list:
    """Offres que ce compte peut acheter depuis la page Abonnement."""
    from apps.users.roles import can_act_as_provider

    kinds = []
    if getattr(user, 'user_type', '') == 'enterprise' or can_act_as_provider(user):
        if launch_free_until() is None:
            kinds.append(subscription_kind_for(user))
        kinds.append(Purchase.Kind.PROFILE_BOOST)
    if _is_client(user):
        kinds.append(Purchase.Kind.CLIENT_REGULAR)
    return [str(k.value) for k in kinds]


def _until(user, kind):
    return (
        _active(Purchase.objects.filter(user=user, kind=kind))
        .order_by('-ends_at').values_list('ends_at', flat=True).first()
    )


def monthly_summary(user, day=None) -> dict:
    """Activité d'un client sur le mois civil de ``day`` (mois en cours par défaut)."""
    from django.db.models import F, Sum
    from django.db.models.functions import Coalesce

    from apps.missions.models import Mission

    start = (day or timezone.localtime()).replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    end = (start + timedelta(days=32)).replace(day=1)
    missions = Mission.objects.filter(client=user)
    done = missions.filter(status=Mission.Status.COMPLETED, completed_at__gte=start, completed_at__lt=end)
    return {
        'month': f'{start:%m/%Y}',
        'published': missions.filter(created_at__gte=start, created_at__lt=end)
                             .exclude(status=Mission.Status.DRAFT).count(),
        'completed': done.count(),
        'spent': float(done.aggregate(t=Sum(Coalesce(F('final_price'), F('budget'))))['t'] or 0),
    }


def _client_regular(user) -> Optional[dict]:
    """Avantages de l'abonnement Client régulier, s'il est actif."""
    until = _until(user, Purchase.Kind.CLIENT_REGULAR)
    if not until:
        return None
    number = ''.join(c for c in getattr(settings, 'CLIENT_REGULAR_WHATSAPP', '') if c.isdigit())
    return {
        'ends_at': until,
        'whatsapp_url': f'https://wa.me/{number}' if number else '',
        'summary': monthly_summary(user),
    }


def offers_for(user) -> dict:
    sub = active_subscription(user)
    return {
        'kinds': kinds_for(user),
        'launch_free_until': launch_free_until(),
        'client_regular': _client_regular(user),
        'prices': {k: price_for(k) for k in Purchase.Kind.values},
        'durations': {k: d for k, d in DURATIONS.items()},
        'labels': dict(Purchase.Kind.choices),
        'subscription_kind': subscription_kind_for(user),
        'active_subscription': {
            'kind': sub.kind, 'label': sub.get_kind_display(), 'ends_at': sub.ends_at,
        } if sub else None,
        'profile_boost_until': _until(user, Purchase.Kind.PROFILE_BOOST),
        'quota': quota_status(user),
    }


def _validate_kind(user, kind: str, mission):
    from apps.missions.models import Mission
    from apps.users.roles import can_act_as_provider

    is_enterprise = getattr(user, 'user_type', '') == 'enterprise'
    if kind in SUBSCRIPTION_KINDS and launch_free_until():
        raise PurchaseError(
            f'Les candidatures sont illimitées et gratuites jusqu\'au {launch_free_until():%d/%m/%Y}. '
            'Aucun abonnement à payer pour le moment.', 'launch_free',
        )
    if kind == Purchase.Kind.CLIENT_REGULAR:
        if not _is_client(user):
            raise PurchaseError('Abonnement réservé aux clients.', 'forbidden', 403)
    elif kind == Purchase.Kind.PROVIDER_PRO:
        if is_enterprise or not can_act_as_provider(user):
            raise PurchaseError('Abonnement réservé aux prestataires.', 'forbidden', 403)
    elif kind == Purchase.Kind.ENTERPRISE_PRO:
        if not is_enterprise:
            raise PurchaseError('Abonnement réservé aux entreprises.', 'forbidden', 403)
    elif kind == Purchase.Kind.PROFILE_BOOST:
        if not (is_enterprise or can_act_as_provider(user)):
            raise PurchaseError('Mise en avant réservée aux prestataires et entreprises.', 'forbidden', 403)
    elif kind == Purchase.Kind.MISSION_BOOST:
        if mission is None:
            raise PurchaseError('Choisissez la mission à mettre en avant.', 'mission_required')
        if mission.client_id != user.id:
            raise PurchaseError('Seul le créateur de la mission peut la mettre en avant.', 'forbidden', 403)
        if mission.status != Mission.Status.FUNDED or mission.provider_id or mission.assigned_enterprise_id:
            raise PurchaseError('Seule une mission publiée et sans prestataire peut être mise en avant.',
                                'mission_not_open')
    else:
        raise PurchaseError('Offre inconnue.', 'invalid_kind')


def _period_start(user, kind: str, mission):
    """Un renouvellement commence à la fin de la période en cours."""
    qs = Purchase.objects.filter(kind=kind)
    qs = qs.filter(mission=mission) if kind == Purchase.Kind.MISSION_BOOST else qs.filter(user=user)
    current = _active(qs).order_by('-ends_at').first()
    now = timezone.now()
    return current.ends_at if current and current.ends_at > now else now


def activate(purchase: Purchase, gateway_data: Optional[dict] = None) -> bool:
    """Active l'achat une fois payé (idempotent)."""
    with transaction.atomic():
        locked = Purchase.objects.select_for_update().get(pk=purchase.pk)
        if locked.status != Purchase.Status.PENDING:
            return False
        start = _period_start(locked.user, locked.kind, locked.mission)
        locked.status = Purchase.Status.PAID
        locked.paid_at = timezone.now()
        locked.starts_at = start
        locked.ends_at = start + timedelta(days=locked.duration_days)
        if gateway_data:
            locked.metadata = {**(locked.metadata or {}), 'gateway_confirmation': gateway_data}
        locked.save(update_fields=['status', 'paid_at', 'starts_at', 'ends_at', 'metadata'])
    _notify_paid(locked)
    purchase.refresh_from_db()
    return True


def fail(purchase: Purchase, gateway_data: Optional[dict] = None) -> bool:
    if purchase.status != Purchase.Status.PENDING:
        return False
    purchase.status = Purchase.Status.FAILED
    if gateway_data:
        purchase.metadata = {**(purchase.metadata or {}), 'gateway_failure': gateway_data}
    purchase.save(update_fields=['status', 'metadata'])
    return True


def _notify_paid(purchase):
    try:
        from apps.notifications.services import create_notification
        create_notification(
            purchase.user, 'system_announcement', 'Paiement reçu',
            f'{purchase.get_kind_display()} activé jusqu\'au {timezone.localtime(purchase.ends_at):%d/%m/%Y}.',
            mission=purchase.mission,
        )
    except Exception:
        pass


def apply_gateway_state(purchase: Purchase, data: dict) -> None:
    from apps.payments import jemenipay

    outcome = jemenipay.map_state(data.get('state'))
    if outcome == 'completed':
        activate(purchase, data)
    elif outcome == 'failed':
        fail(purchase, data)


def sync(purchase: Purchase) -> str:
    from apps.payments import jemenipay

    if purchase.status != Purchase.Status.PENDING or not purchase.external_reference:
        return purchase.status
    try:
        data = jemenipay.JemenipayClient().get_payment(purchase.external_reference)
    except jemenipay.JemenipayError:
        return purchase.status
    apply_gateway_state(purchase, data)
    purchase.refresh_from_db()
    return purchase.status


def start_purchase(user, *, kind: str, mission=None, data: dict) -> Purchase:
    from apps.common.africa_config import is_direct_payment
    from apps.payments.deposit_funding import resolve_mobile_money_details
    from apps.payments.mobile_money import MobileMoneyError, MobileMoneyService

    if not is_direct_payment():
        raise PurchaseError('Les abonnements existent seulement en mode paiement direct.', 'not_direct_mode')
    _validate_kind(user, kind, mission)

    phone, operator = resolve_mobile_money_details(user, data)
    if not phone or not operator:
        raise PurchaseError('Numéro et opérateur Mobile Money requis (Orange ou Moov).', 'payment_method_required')

    amount = Decimal(price_for(kind))
    purchase = Purchase.objects.create(
        user=user, kind=kind, mission=mission, amount=amount,
        duration_days=DURATIONS[kind], phone_number=phone, operator=operator,
    )
    try:
        result = MobileMoneyService.collect_platform_fee(
            amount=amount,
            phone_number=phone,
            operator=operator,
            otp=data.get('otp') or data.get('pin'),
            reference=f'{kind}-{purchase.id.hex[:12]}',
            description=f'{purchase.get_kind_display()} Kliq',
            kind=f'purchase_{kind}',
        )
    except MobileMoneyError as exc:
        fail(purchase, {'error': str(exc)})
        raise PurchaseError(str(exc), getattr(exc, 'code', 'payment_failed')) from exc

    purchase.external_reference = (result.get('transaction_id') or '')[:120]
    purchase.checkout_url = result.get('checkout_url', '') or ''
    purchase.metadata = {'sandbox': result.get('sandbox', False), 'message': result.get('message', '')}
    purchase.save(update_fields=['external_reference', 'checkout_url', 'metadata'])

    if not result.get('pending'):
        activate(purchase, {'state': 'completed'})
    return purchase
