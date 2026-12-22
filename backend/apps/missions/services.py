"""Services métier missions (caution, expiration, remboursements)."""
from datetime import timedelta
from decimal import Decimal

from django.db.models import Q
from django.utils import timezone

from .models import Mission, MissionApplication, MissionSolicitation, MissionStatusHistory
from apps.common.africa_config import is_direct_payment

DEPOSIT_GRACE_HOURS = 4
CLIENT_DECISION_HOURS = 48
# Mission financée sans prestataire : délai laissé au client pour prolonger avant remboursement
NO_PROVIDER_DECISION_HOURS = 24
# Mission en cours en retard : délai de réponse du prestataire à une demande d'annulation
PROVIDER_CANCEL_RESPONSE_HOURS = 24
# Part de la caution retenue quand la mission n'a pas été démarrée / menée à temps
LATE_DEPOSIT_PENALTY_RATE = Decimal('0.20')
# Au-delà, l'échec de remboursement est signalé aux administrateurs
REFUND_ALERT_ATTEMPTS = 3
COMPLETED_RETENTION_DAYS = 30

# Litiges encore actifs : bloquent la purge des missions terminées
OPEN_DISPUTE_STATUSES = frozenset({
    'open',
    'under_review',
    'pending_evidence',
    'arbitration',
    'appealed',
})

# Statuts annulables sans litige (prestataire pas encore engagé en exécution)
CANCELLABLE_STATUSES = frozenset({
    Mission.Status.PENDING,
    Mission.Status.FUNDED,
    Mission.Status.ACCEPTED,
})

# Statuts nécessitant un litige si le client veut annuler
DISPUTE_REQUIRED_STATUSES = frozenset({
    Mission.Status.IN_PROGRESS,
    Mission.Status.SUBMITTED,
})


def schedule_deposit_deadline(mission) -> None:
    from apps.common.africa_config import is_direct_payment
    if is_direct_payment():
        # Pas de caution : rien à déposer, la mission peut démarrer.
        mission.deposit_deadline = None
        mission.deposit_paid = True
        return
    mission.deposit_deadline = timezone.now() + timedelta(hours=DEPOSIT_GRACE_HOURS)


def start_mission_record(mission, user, reason='Mission démarrée') -> bool:
    """Passe ACCEPTED → IN_PROGRESS. Retourne False si statut incompatible."""
    if mission.status != Mission.Status.ACCEPTED:
        return False
    old_status = mission.status
    mission.status = Mission.Status.IN_PROGRESS
    mission.started_at = timezone.now()
    mission.save(update_fields=['status', 'started_at', 'updated_at'])
    MissionStatusHistory.objects.create(
        mission=mission,
        old_status=old_status,
        new_status=Mission.Status.IN_PROGRESS,
        changed_by=user,
        reason=reason,
    )
    return True


def reopen_after_deposit_timeout(mission, *, changed_by=None) -> bool:
    """Rouvre une mission acceptée dont la caution n'a pas été déposée à temps."""
    now = timezone.now()
    if (
        mission.status != Mission.Status.ACCEPTED
        or mission.deposit_paid
        or not mission.deposit_deadline
        or mission.deposit_deadline >= now
    ):
        return False

    provider = provider_side_user(mission)
    old_name = (
        mission.assigned_enterprise.company_name
        if mission.assigned_enterprise_id
        else (provider.get_full_name() if provider else '')
    )

    if mission.provider_id:
        MissionApplication.objects.filter(
            mission=mission,
            provider=mission.provider,
            status=MissionApplication.Status.ACCEPTED,
        ).update(
            status=MissionApplication.Status.REJECTED,
            responded_at=now,
        )

    mission.provider = None
    mission.assigned_enterprise = None
    mission.executing_employee = None
    mission.assigned_team = None
    mission.status = Mission.Status.FUNDED
    mission.deposit_deadline = None
    mission.deposit_amount = 0
    mission.required_deposit = 0
    mission.save(update_fields=[
        'provider', 'assigned_enterprise', 'executing_employee', 'assigned_team',
        'status', 'deposit_deadline', 'deposit_amount', 'required_deposit', 'updated_at',
    ])

    MissionStatusHistory.objects.create(
        mission=mission,
        old_status=Mission.Status.ACCEPTED,
        new_status=Mission.Status.FUNDED,
        changed_by=changed_by or mission.client,
        reason=(
            f'Caution non déposée dans les {DEPOSIT_GRACE_HOURS}h '
            f'({old_name}). Mission rouverte.'
        ),
    )

    from apps.notifications.services import create_notification, notify_mission_event
    notify_mission_event(
        mission,
        'deposit_expired',
        mission.client,
        'Mission rouverte',
        f'La mission « {mission.title} » est à nouveau disponible (caution non reçue à temps).',
    )
    if provider:
        create_notification(
            provider,
            'deposit_expired',
            'Délai de caution dépassé',
            (
                f'La caution n\'a pas été déposée à temps pour « {mission.title} ». '
                f'La mission a été rouverte à d\'autres prestataires.'
            ),
            mission=mission,
        )
    return True


def release_expired_deposit_deadlines() -> int:
    """Libère les missions dont le prestataire n'a pas déposé la caution à temps."""
    expired = Mission.objects.filter(
        status=Mission.Status.ACCEPTED,
        deposit_paid=False,
        deposit_deadline__lt=timezone.now(),
    ).select_related('provider', 'client', 'assigned_enterprise__user')
    return sum(1 for mission in expired if reopen_after_deposit_timeout(mission))


def provider_side_user(mission):
    """
    Partie contractante côté exécution : l'entreprise assignée (qui a versé la caution et
    affecté l'employé) prime sur l'employé ; sinon le prestataire indépendant.
    """
    if mission.assigned_enterprise_id:
        return mission.assigned_enterprise.user
    if mission.provider_id:
        return mission.provider
    return None


def provider_side_recipients(mission) -> list:
    """Destinataires des notifications côté exécution : l'entreprise et l'employé qui exécute."""
    users = []
    for user in (provider_side_user(mission), mission.provider if mission.provider_id else None):
        if user and all(u.id != user.id for u in users):
            users.append(user)
    return users


def mark_refund_failed(mission, error: str) -> None:
    """Note un remboursement client en échec ; il sera relancé par ``retry_pending_refunds``."""
    mission.refund_pending = True
    mission.refund_attempts = (mission.refund_attempts or 0) + 1
    mission.refund_last_error = (error or '')[:500]
    mission.save(update_fields=['refund_pending', 'refund_attempts', 'refund_last_error', 'updated_at'])


def _close_open_offers(mission, reason: str) -> None:
    """Ferme candidatures et sollicitations encore ouvertes et prévient les concernés."""
    from apps.notifications.services import create_notification

    now = timezone.now()
    applications = list(
        MissionApplication.objects.filter(mission=mission, status=MissionApplication.Status.PENDING)
        .select_related('provider')
    )
    for app in applications:
        app.status = MissionApplication.Status.REJECTED
        app.responded_at = now
        app.save(update_fields=['status', 'responded_at'])
        create_notification(
            app.provider,
            'application_rejected',
            'Mission fermée',
            f'La mission « {mission.title} » n\'est plus disponible : {reason}',
            mission=mission,
        )
    MissionSolicitation.objects.filter(
        mission=mission, status=MissionSolicitation.Status.PENDING,
    ).update(status=MissionSolicitation.Status.EXPIRED)


def cancel_mission_with_refunds(
    mission,
    *,
    changed_by,
    reason: str,
    new_status: str = Mission.Status.CANCELLED,
    deposit_penalty_rate: Decimal = Decimal('0'),
) -> dict:
    """
    Annule ou expire une mission en remboursant le client et, si applicable, la caution prestataire.
    Ne pas utiliser si la mission est en cours ou soumise (litige requis) —
    sauf via provider_cancel_in_progress.
    """
    if mission.status in DISPUTE_REQUIRED_STATUSES:
        return {
            'ok': False,
            'error': (
                'La mission est en cours ou des preuves ont été soumises. '
                'Ouvrez un litige pour résoudre la situation.'
            ),
            'dispute_required': True,
        }

    if mission.status in (Mission.Status.COMPLETED, Mission.Status.CANCELLED, Mission.Status.EXPIRED):
        return {'ok': False, 'error': 'Cette mission ne peut plus être annulée'}

    return _finalize_cancel_with_refunds(
        mission,
        changed_by=changed_by,
        reason=reason,
        new_status=new_status,
        deposit_penalty_rate=deposit_penalty_rate,
    )


def provider_cancel_in_progress(
    mission,
    *,
    changed_by,
    reason: str = '',
) -> dict:
    """
    Annulation par le prestataire d'une mission en cours.
    - Rembourse le client (fonds escrow)
    - Confisque la caution prestataire (pénalité d'abandon)
    """
    if mission.status != Mission.Status.IN_PROGRESS:
        return {
            'ok': False,
            'error': (
                'Seul une mission en cours peut être annulée par le prestataire. '
                'Après soumission des preuves, ouvrez un litige.'
            ),
        }
    if not mission.provider_id or mission.provider_id != getattr(changed_by, 'id', None):
        return {'ok': False, 'error': 'Seul le prestataire assigné peut annuler cette mission'}

    return _finalize_cancel_with_refunds(
        mission,
        changed_by=changed_by,
        reason=reason or 'Annulation par le prestataire — mission abandonnée en cours d\'exécution',
        new_status=Mission.Status.CANCELLED,
        deposit_penalty_rate=Decimal('1'),
    )


def _finalize_cancel_with_refunds(
    mission,
    *,
    changed_by,
    reason: str,
    new_status: str,
    deposit_penalty_rate: Decimal = Decimal('0'),
) -> dict:
    from apps.escrow.services import escrow_service
    from apps.payments.models import Payment

    old_status = mission.status
    client_refund = None
    refund_failed = False
    deposit_refund = False
    deposit_forfeited = False
    deposit_penalty = Decimal('0')

    if mission.status in (
        Mission.Status.FUNDED,
        Mission.Status.ACCEPTED,
        Mission.Status.IN_PROGRESS,
    ):
        client_refund = escrow_service.refund_client(mission, reason=reason)
        refund_failed = bool((client_refund or {}).get('failed'))
    elif mission.status in (Mission.Status.DRAFT, Mission.Status.PENDING):
        Payment.objects.filter(
            mission=mission, status__in=[Payment.Status.PENDING, Payment.Status.PROCESSING],
        ).update(status=Payment.Status.CANCELLED)

    if mission.deposit_paid and (mission.provider_id or mission.assigned_enterprise_id):
        rate = Decimal(deposit_penalty_rate or 0)
        if rate > 0:
            settled = escrow_service.settle_deposit_with_penalty(mission, rate)
            deposit_penalty = settled.get('penalty', Decimal('0'))
            deposit_forfeited = rate >= 1
            deposit_refund = settled.get('returned', Decimal('0')) > 0
        else:
            deposit_refund = escrow_service.refund_provider_deposit(mission)
        mission.deposit_paid = False

    if mission.provider and old_status in (Mission.Status.ACCEPTED, Mission.Status.IN_PROGRESS):
        MissionApplication.objects.filter(
            mission=mission,
            provider=mission.provider,
            status=MissionApplication.Status.ACCEPTED,
        ).update(
            status=MissionApplication.Status.WITHDRAWN,
            responded_at=timezone.now(),
        )

    provider_recipients = provider_side_recipients(mission)
    mission.status = new_status
    mission.expiry_decision_pending = False
    mission.expiry_decision_due_at = None
    mission.auto_validation_scheduled_at = None
    mission.late_notified_at = None
    if mission.cancel_request_status == Mission.CancelRequestStatus.PENDING:
        mission.cancel_request_status = Mission.CancelRequestStatus.ACCEPTED
    mission.cancel_request_due_at = None
    if new_status in (Mission.Status.CANCELLED, Mission.Status.EXPIRED):
        mission.provider = None
        mission.deposit_deadline = None
    if refund_failed:
        mission.refund_pending = True
        mission.refund_attempts = (mission.refund_attempts or 0) + 1
        mission.refund_last_error = str(client_refund.get('error', ''))[:500]
    mission.save(update_fields=[
        'status', 'deposit_paid', 'expiry_decision_pending', 'expiry_decision_due_at',
        'provider', 'deposit_deadline', 'auto_validation_scheduled_at', 'late_notified_at',
        'cancel_request_status', 'cancel_request_due_at',
        'refund_pending', 'refund_attempts', 'refund_last_error', 'updated_at',
    ])

    if new_status in (Mission.Status.CANCELLED, Mission.Status.EXPIRED):
        _close_open_offers(mission, 'mission annulée ou expirée')

    MissionStatusHistory.objects.create(
        mission=mission,
        old_status=old_status,
        new_status=new_status,
        changed_by=changed_by,
        reason=reason,
    )

    from apps.notifications.services import create_notification, notify_mission_event
    client_msg = reason
    if refund_failed:
        client_msg = (
            f'{reason} Le remboursement Mobile Money a échoué : '
            f'une nouvelle tentative est faite automatiquement.'
        )
    notify_mission_event(mission, 'cancelled', mission.client, 'Mission annulée', client_msg)
    if deposit_forfeited:
        deposit_msg = 'Votre caution a été confisquée.'
    elif deposit_penalty > 0:
        deposit_msg = f'Votre caution a été restituée, moins une pénalité de {deposit_penalty} {mission.currency}.'
    elif deposit_refund:
        deposit_msg = 'Votre caution a été restituée.'
    else:
        deposit_msg = ''
    for index, recipient in enumerate(provider_recipients):
        create_notification(
            recipient,
            'mission_cancelled',
            'Mission annulée',
            f'La mission « {mission.title} » a été annulée. {deposit_msg if index == 0 else ""}'.strip(),
            mission=mission,
        )

    return {
        'ok': True,
        'client_refund': client_refund,
        'refund_failed': refund_failed,
        'deposit_refunded': deposit_refund,
        'deposit_forfeited': deposit_forfeited,
        'deposit_penalty': str(deposit_penalty),
        'status': new_status,
    }


DEFAULT_AUTO_VALIDATION_HOURS = 48
MAX_REVISION_REQUESTS = 3


def schedule_auto_validation(mission) -> None:
    """Planifie la validation auto après soumission des preuves."""
    delay_h = mission.auto_validation_delay or DEFAULT_AUTO_VALIDATION_HOURS
    if delay_h < DEFAULT_AUTO_VALIDATION_HOURS:
        delay_h = DEFAULT_AUTO_VALIDATION_HOURS
    mission.auto_validation_delay = delay_h
    mission.auto_validation_scheduled_at = timezone.now() + timedelta(hours=delay_h)
    mission.save(update_fields=['auto_validation_delay', 'auto_validation_scheduled_at', 'updated_at'])


def request_mission_revision(mission, *, requested_by, reason: str = '') -> dict:
    """
    Client demande une correction après soumission des preuves (avant litige).
    Remet la mission en cours et annule la validation auto.
    """
    if mission.client_id != requested_by.id:
        return {'ok': False, 'error': 'Seul le client peut demander une correction'}
    if mission.status != Mission.Status.SUBMITTED:
        return {'ok': False, 'error': 'La mission doit être en attente de validation'}
    reason = (reason or '').strip()
    if len(reason) < 5:
        return {'ok': False, 'error': 'Précisez la correction attendue'}
    if mission.revision_count >= MAX_REVISION_REQUESTS:
        return {
            'ok': False,
            'error': f'Limite de {MAX_REVISION_REQUESTS} demandes de correction atteinte — ouvrez un litige si nécessaire',
        }

    old_status = mission.status
    mission.status = Mission.Status.IN_PROGRESS
    mission.revision_requested = True
    mission.revision_reason = reason
    mission.revision_requested_at = timezone.now()
    mission.revision_count = (mission.revision_count or 0) + 1
    mission.auto_validation_scheduled_at = None
    mission.save(update_fields=[
        'status', 'revision_requested', 'revision_reason', 'revision_requested_at',
        'revision_count', 'auto_validation_scheduled_at', 'updated_at',
    ])
    MissionStatusHistory.objects.create(
        mission=mission,
        old_status=old_status,
        new_status=mission.status,
        changed_by=requested_by,
        reason=f'Demande de correction #{mission.revision_count}: {reason}',
    )

    from apps.notifications.services import create_notification, notify_mission_event
    if mission.provider_id:
        create_notification(
            mission.provider,
            'revision_requested',
            'Correction demandée',
            f'Le client demande une correction sur « {mission.title} » : {reason}',
            mission=mission,
            priority='high',
        )
    notify_mission_event(
        mission, 'revision_requested', mission.client,
        'Correction demandée',
        'Votre demande de correction a été transmise au prestataire.',
    )
    return {
        'ok': True,
        'revision_count': mission.revision_count,
        'status': mission.status,
    }


def complete_mission_and_payout(mission, *, changed_by=None, reason: str = '') -> dict:
    """
    Passe SUBMITTED → COMPLETED et libère le paiement prestataire.
    Utilisé par validation client et auto-validation 48h.
    """
    if mission.status != Mission.Status.SUBMITTED:
        return {'ok': False, 'error': 'La mission doit être en statut soumise'}

    # Litige ouvert → pas d'auto-paiement
    if mission.disputes.filter(status__in=['open', 'under_review', 'pending_evidence', 'arbitration']).exists():
        return {'ok': False, 'error': 'Litige ouvert — validation bloquée', 'dispute_open': True}
    if mission.revision_requested:
        return {'ok': False, 'error': 'Correction en cours — validation bloquée'}

    old_status = mission.status
    mission.status = Mission.Status.COMPLETED
    mission.completed_at = timezone.now()
    mission.auto_validation_scheduled_at = None
    mission.revision_requested = False
    if mission.final_price is None:
        mission.final_price = mission.budget
    mission.save(update_fields=[
        'status', 'completed_at', 'final_price', 'auto_validation_scheduled_at',
        'revision_requested', 'updated_at',
    ])

    if mission.provider_id and hasattr(mission.provider, 'provider_profile'):
        from django.db.models import Sum, F, Value, DecimalField
        from django.db.models.functions import Coalesce
        profile = mission.provider.provider_profile
        completed = Mission.objects.filter(
            provider=mission.provider, status=Mission.Status.COMPLETED,
        )
        profile.total_missions_completed = completed.count()
        profile.total_earnings = completed.aggregate(
            t=Sum(Coalesce(
                F('final_price'), F('budget'), Value(0),
                output_field=DecimalField(max_digits=15, decimal_places=2),
            ))
        )['t'] or 0
        profile.save(update_fields=['total_missions_completed', 'total_earnings'])

    MissionStatusHistory.objects.create(
        mission=mission,
        old_status=old_status,
        new_status=Mission.Status.COMPLETED,
        changed_by=changed_by or mission.client,
        reason=reason or 'Mission validée',
    )

    from apps.payments.mobile_money import MobileMoneyService, MobileMoneyError
    from apps.escrow.services import escrow_service
    from apps.common.africa_config import is_direct_payment

    direct = is_direct_payment()
    payment = None if direct else getattr(mission, 'payment', None)
    payout = None
    payout_error = None
    if payment:
        try:
            payout = MobileMoneyService.release_to_provider(payment)
        except MobileMoneyError as exc:
            payout_error = str(exc)

    # Paiement direct : aucun fonds en séquestre ni caution à libérer.
    blockchain_release = None if direct else escrow_service.release_payment_to_provider(mission)
    if blockchain_release:
        payout = {**(payout or {}), **blockchain_release}

    # Restituer caution prestataire si encore bloquée
    if not direct and mission.provider and mission.deposit_paid:
        escrow_service.release_provider_deposit(mission)
        mission.deposit_paid = False
        mission.save(update_fields=['deposit_paid', 'updated_at'])
        try:
            from apps.finance.services import mark_guarantee_released
            mark_guarantee_released(mission)
        except Exception:
            pass

    from apps.notifications.services import notify_mission_event, create_notification
    if mission.provider:
        notify_mission_event(
            mission, 'completed', mission.provider,
            'Mission validée',
            reason or (
                f'La mission « {mission.title} » a été validée. Le client vous paie directement.'
                if direct else
                f'La mission « {mission.title} » a été validée — paiement en cours.'
            ),
        )
    create_notification(
        mission.client,
        'completed',
        'Mission terminée',
        reason or f'La mission « {mission.title} » est terminée.',
        mission=mission,
    )

    # Paie interne employés (entreprise) — accrual selon solo / équipe
    payroll_earnings = []
    if getattr(mission, 'assigned_enterprise_id', None):
        try:
            from apps.enterprises.payroll_services import accrue_employee_earnings_for_mission
            payroll_earnings = accrue_employee_earnings_for_mission(mission)
        except Exception:
            payroll_earnings = []

    return {
        'ok': True,
        'payout': payout,
        'payout_error': payout_error,
        'status': Mission.Status.COMPLETED,
        'employee_earnings_count': len(payroll_earnings),
    }


def process_auto_validations(*, force_overdue: bool = True) -> dict:
    """Valide automatiquement les missions soumises dont le délai client est dépassé.

    Inclut aussi les anciennes missions SUBMITTED sans auto_validation_scheduled_at
    si updated_at dépasse le délai (48h par défaut).
    """
    from django.db.models import Q

    now = timezone.now()
    cutoff = now - timedelta(hours=DEFAULT_AUTO_VALIDATION_HOURS)
    qs = Mission.objects.filter(status=Mission.Status.SUBMITTED).select_related(
        'client', 'provider', 'payment',
    )
    if force_overdue:
        due = qs.filter(
            Q(auto_validation_scheduled_at__lte=now)
            | Q(auto_validation_scheduled_at__isnull=True, updated_at__lte=cutoff)
        )
    else:
        due = qs.filter(auto_validation_scheduled_at__lte=now)

    stats = {'validated': 0, 'skipped_dispute': 0, 'errors': 0, 'candidates': due.count()}
    for mission in due:
        result = complete_mission_and_payout(
            mission,
            changed_by=mission.client,
            reason=(
                f'Validation automatique après {mission.auto_validation_delay or DEFAULT_AUTO_VALIDATION_HOURS}h '
                + ('sans action du client' if is_direct_payment() else 'sans action du client — paiement libéré au prestataire')
            ),
        )
        if result.get('ok'):
            stats['validated'] += 1
        elif result.get('dispute_open'):
            stats['skipped_dispute'] += 1
        else:
            stats['errors'] += 1
    return stats


def _notify(user, kind, title, message, mission, **extra):
    if not user:
        return
    from apps.notifications.services import create_notification
    create_notification(user, kind, title, message, mission=mission, **extra)


def _notify_provider_side(kind, title, message, mission, **extra):
    for user in provider_side_recipients(mission):
        _notify(user, kind, title, message, mission, **extra)


def process_expired_missions() -> dict:
    """
    Traite les missions dont l'échéance est dépassée :
    - non payée → expirée, rien à rembourser
    - financée sans prestataire → le client a 24 h pour prolonger, sinon remboursement
    - prestataire assigné, non démarrée → le client a 48 h ; sans décision, annulation
      avec remboursement client et caution restituée moins la pénalité
    - en cours → retard signalé aux deux parties (aucune annulation automatique)
    - demande d'annulation sans réponse du prestataire → litige
    - remboursements en échec → nouvelle tentative
    """
    release_expired_deposit_deadlines()

    now = timezone.now()
    stats = {
        'unpaid_expired': 0,
        'no_provider_notified': 0,
        'auto_expired': 0,
        'decision_notified': 0,
        'auto_cancelled': 0,
        'late_notified': 0,
        'cancel_requests_escalated': 0,
        'refunds_retried': 0,
    }

    # 0. Échéance dépassée sans paiement : rien n'a été versé
    for mission in Mission.objects.filter(
        deadline__lt=now,
        status__in=[Mission.Status.DRAFT, Mission.Status.PENDING],
    ).select_related('client'):
        result = cancel_mission_with_refunds(
            mission,
            changed_by=mission.client,
            reason='Échéance dépassée avant le paiement de la mission — aucun montant à rembourser',
            new_status=Mission.Status.EXPIRED,
        )
        if result.get('ok'):
            stats['unpaid_expired'] += 1

    no_provider = Mission.objects.filter(
        deadline__lt=now,
        status=Mission.Status.FUNDED,
        provider__isnull=True,
        assigned_enterprise__isnull=True,
    ).select_related('client')

    # A1. Financée sans prestataire : on laisse 24 h au client pour prolonger
    for mission in no_provider.filter(expiry_decision_pending=False):
        mission.expiry_decision_pending = True
        mission.expiry_decision_due_at = now + timedelta(hours=NO_PROVIDER_DECISION_HOURS)
        mission.save(update_fields=['expiry_decision_pending', 'expiry_decision_due_at', 'updated_at'])
        _notify(
            mission.client,
            'mission_expired_decision',
            'Échéance dépassée sans prestataire',
            (
                f'Aucun prestataire n\'a été assigné à « {mission.title} » avant l\'échéance. '
                f'Prolongez la mission sous {NO_PROVIDER_DECISION_HOURS} h pour garder les candidatures, '
                f'sinon vous serez remboursé automatiquement.'
            ),
            mission,
            action_url=f'/missions/{mission.id}',
        )
        stats['no_provider_notified'] += 1

    # A2. Délai écoulé sans prolongation : remboursement et expiration
    for mission in no_provider.filter(expiry_decision_pending=True, expiry_decision_due_at__lt=now):
        result = cancel_mission_with_refunds(
            mission,
            changed_by=mission.client,
            reason='Échéance dépassée sans prestataire assigné — fonds remboursés au client',
            new_status=Mission.Status.EXPIRED,
        )
        if result.get('ok'):
            stats['auto_expired'] += 1

    assigned = Q(provider__isnull=False) | Q(assigned_enterprise__isnull=False)

    # B1. Prestataire assigné, mission non démarrée : décision client sous 48 h
    for mission in Mission.objects.filter(
        assigned,
        deadline__lt=now,
        status=Mission.Status.ACCEPTED,
        expiry_decision_pending=False,
    ).select_related('client', 'provider', 'assigned_enterprise__user'):
        mission.expiry_decision_pending = True
        mission.expiry_decision_due_at = now + timedelta(hours=CLIENT_DECISION_HOURS)
        mission.save(update_fields=['expiry_decision_pending', 'expiry_decision_due_at', 'updated_at'])
        _notify(
            mission.client,
            'mission_expired_decision',
            'Échéance dépassée — action requise',
            (
                f'La mission « {mission.title} » n\'a pas démarré avant l\'échéance. '
                f'Prolongez-la ou annulez-la sous {CLIENT_DECISION_HOURS} h '
                f'(remboursement intégral ; la caution du prestataire est restituée moins '
                f'{int(LATE_DEPOSIT_PENALTY_RATE * 100)} %).'
            ),
            mission,
            action_url=f'/missions/{mission.id}',
        )
        _notify_provider_side(
            'mission_expired_decision',
            'Échéance dépassée',
            (
                f'La mission « {mission.title} » n\'a pas démarré avant l\'échéance. '
                f'Le client peut la prolonger ou l\'annuler ; en cas d\'annulation, '
                f'{int(LATE_DEPOSIT_PENALTY_RATE * 100)} % de votre caution seront retenus.'
            ),
            mission,
        )
        stats['decision_notified'] += 1

    # B2. Décision non prise à temps : annulation avec pénalité sur la caution
    for mission in Mission.objects.filter(
        expiry_decision_pending=True,
        expiry_decision_due_at__lt=now,
        status=Mission.Status.ACCEPTED,
    ).select_related('client', 'provider', 'assigned_enterprise__user'):
        result = cancel_mission_with_refunds(
            mission,
            changed_by=mission.client,
            reason=(
                f'Mission non démarrée et décision non prise dans les {CLIENT_DECISION_HOURS} h '
                f'après l\'échéance — annulation automatique'
            ),
            new_status=Mission.Status.CANCELLED,
            deposit_penalty_rate=LATE_DEPOSIT_PENALTY_RATE,
        )
        if result.get('ok'):
            stats['auto_cancelled'] += 1

    # C. Mission en cours en retard : on prévient une seule fois les deux parties
    for mission in Mission.objects.filter(
        deadline__lt=now,
        status=Mission.Status.IN_PROGRESS,
        late_notified_at__isnull=True,
    ).select_related('client', 'provider', 'assigned_enterprise__user'):
        mission.late_notified_at = now
        mission.save(update_fields=['late_notified_at', 'updated_at'])
        _notify(
            mission.client,
            'mission_late',
            'Mission en retard',
            (
                f'L\'échéance de « {mission.title} » est dépassée alors que la mission est en cours. '
                f'Vous pouvez la prolonger ou demander son annulation au prestataire.'
            ),
            mission,
            action_url=f'/missions/{mission.id}',
        )
        _notify_provider_side(
            'mission_late',
            'Mission en retard',
            (
                f'L\'échéance de « {mission.title} » est dépassée. Terminez la mission au plus vite '
                f'ou contactez le client pour qu\'il la prolonge.'
            ),
            mission,
        )
        stats['late_notified'] += 1

    # D. Demande d'annulation sans réponse du prestataire : litige
    for mission in Mission.objects.filter(
        status=Mission.Status.IN_PROGRESS,
        cancel_request_status=Mission.CancelRequestStatus.PENDING,
        cancel_request_due_at__lt=now,
    ).select_related('client', 'provider', 'assigned_enterprise__user'):
        mission.cancel_request_status = Mission.CancelRequestStatus.REFUSED
        mission.cancel_request_due_at = None
        mission.save(update_fields=['cancel_request_status', 'cancel_request_due_at', 'updated_at'])
        open_late_dispute(
            mission,
            note=(
                f'Le prestataire n\'a pas répondu dans les {PROVIDER_CANCEL_RESPONSE_HOURS} h '
                f'à la demande d\'annulation.'
            ),
        )
        stats['cancel_requests_escalated'] += 1

    stats['refunds_retried'] = retry_pending_refunds().get('succeeded', 0)
    return stats


def continue_expired_mission(mission, *, new_deadline, changed_by) -> dict:
    """Prolonge une mission dont l'échéance est dépassée (décision du client seul)."""
    allowed = (Mission.Status.FUNDED, Mission.Status.ACCEPTED, Mission.Status.IN_PROGRESS)
    if mission.status not in allowed:
        return {'ok': False, 'error': 'Cette mission ne peut plus être prolongée'}

    now = timezone.now()
    if mission.deadline >= now and not mission.expiry_decision_pending:
        return {'ok': False, 'error': 'L\'échéance n\'est pas encore dépassée'}

    if new_deadline <= now:
        return {'ok': False, 'error': 'La nouvelle échéance doit être dans le futur'}

    old_deadline = mission.deadline
    mission.deadline = new_deadline
    mission.expiry_decision_pending = False
    mission.expiry_decision_due_at = None
    mission.late_notified_at = None
    if mission.cancel_request_status == Mission.CancelRequestStatus.PENDING:
        mission.cancel_request_status = Mission.CancelRequestStatus.NONE
        mission.cancel_request_due_at = None
    mission.save(update_fields=[
        'deadline', 'expiry_decision_pending', 'expiry_decision_due_at',
        'late_notified_at', 'cancel_request_status', 'cancel_request_due_at', 'updated_at',
    ])

    MissionStatusHistory.objects.create(
        mission=mission,
        old_status=mission.status,
        new_status=mission.status,
        changed_by=changed_by,
        reason=f'Échéance prolongée ({old_deadline.isoformat()} → {new_deadline.isoformat()})',
    )

    label = new_deadline.astimezone(timezone.get_current_timezone()).strftime('%d/%m/%Y %H:%M')
    _notify(
        mission.client,
        'mission_extended',
        'Mission prolongée',
        f'La mission « {mission.title} » a été prolongée jusqu\'au {label}.',
        mission,
    )
    _notify_provider_side(
        'mission_extended',
        'Mission prolongée',
        f'Le client a prolongé la mission « {mission.title} » jusqu\'au {label}.',
        mission,
    )
    return {'ok': True, 'deadline': new_deadline.isoformat()}


def request_late_cancellation(mission, *, requested_by, reason: str = '') -> dict:
    """Le client demande l'annulation d'une mission en cours dont l'échéance est dépassée."""
    if mission.status != Mission.Status.IN_PROGRESS:
        return {'ok': False, 'error': 'Seule une mission en cours peut faire l\'objet de cette demande'}
    if mission.deadline >= timezone.now():
        return {
            'ok': False,
            'error': 'L\'échéance n\'est pas dépassée : ouvrez un litige pour annuler une mission en cours.',
            'dispute_required': True,
        }
    if mission.cancel_request_status == Mission.CancelRequestStatus.PENDING:
        return {'ok': False, 'error': 'Une demande d\'annulation est déjà en attente'}

    provider = provider_side_user(mission)
    if not provider:
        return {'ok': False, 'error': 'Aucun prestataire à consulter'}

    now = timezone.now()
    mission.cancel_request_status = Mission.CancelRequestStatus.PENDING
    mission.cancel_requested_at = now
    mission.cancel_request_due_at = now + timedelta(hours=PROVIDER_CANCEL_RESPONSE_HOURS)
    mission.cancel_request_reason = (reason or '').strip()[:1000]
    mission.save(update_fields=[
        'cancel_request_status', 'cancel_requested_at', 'cancel_request_due_at',
        'cancel_request_reason', 'updated_at',
    ])

    MissionStatusHistory.objects.create(
        mission=mission,
        old_status=mission.status,
        new_status=mission.status,
        changed_by=requested_by,
        reason=f'Demande d\'annulation pour retard. {mission.cancel_request_reason}'.strip(),
    )

    _notify_provider_side(
        'cancel_requested',
        'Demande d\'annulation',
        (
            f'Le client demande l\'annulation de « {mission.title} » (échéance dépassée). '
            f'Répondez sous {PROVIDER_CANCEL_RESPONSE_HOURS} h : sans réponse ou en cas de refus, '
            f'un litige est ouvert.'
        ),
        mission,
        priority='high',
    )
    return {'ok': True, 'due_at': mission.cancel_request_due_at.isoformat()}


def respond_late_cancellation(mission, *, responder, accept: bool, message: str = '') -> dict:
    """Réponse du prestataire : accepter l'annulation ou la refuser (litige)."""
    if mission.cancel_request_status != Mission.CancelRequestStatus.PENDING:
        return {'ok': False, 'error': 'Aucune demande d\'annulation en attente'}
    provider = provider_side_user(mission)
    if not provider or provider.id != getattr(responder, 'id', None):
        if mission.assigned_enterprise_id:
            name = mission.assigned_enterprise.company_name
            return {'ok': False, 'error': f'Seule l\'entreprise « {name} » peut répondre à cette demande'}
        return {'ok': False, 'error': 'Seul le prestataire de la mission peut répondre'}
    who = 'l\'entreprise' if mission.assigned_enterprise_id else 'le prestataire'

    if accept:
        result = _finalize_cancel_with_refunds(
            mission,
            changed_by=responder,
            reason=f'Annulation acceptée par {who} après dépassement de l\'échéance',
            new_status=Mission.Status.CANCELLED,
            deposit_penalty_rate=LATE_DEPOSIT_PENALTY_RATE,
        )
        return {**result, 'accepted': True}

    mission.cancel_request_status = Mission.CancelRequestStatus.REFUSED
    mission.cancel_request_due_at = None
    mission.save(update_fields=['cancel_request_status', 'cancel_request_due_at', 'updated_at'])
    dispute = open_late_dispute(
        mission,
        note=f'{who[0].upper()}{who[1:]} a refusé l\'annulation. {(message or "").strip()}'.strip(),
    )
    return {'ok': True, 'accepted': False, 'dispute_id': str(dispute.id) if dispute else None}


def open_late_dispute(mission, *, note: str = ''):
    """Ouvre un litige « retard » au nom du client (demande d'annulation refusée ou sans réponse)."""
    from apps.disputes.models import Dispute

    if mission.disputes.filter(status__in=OPEN_DISPUTE_STATUSES).exists():
        return mission.disputes.filter(status__in=OPEN_DISPUTE_STATUSES).first()

    defendant = provider_side_user(mission)
    if not defendant:
        return None

    old_status = mission.status
    mission.status_before_dispute = old_status
    mission.status = Mission.Status.DISPUTED
    mission.save(update_fields=['status', 'status_before_dispute', 'updated_at'])
    MissionStatusHistory.objects.create(
        mission=mission,
        old_status=old_status,
        new_status=Mission.Status.DISPUTED,
        changed_by=mission.client,
        reason=f'Litige ouvert automatiquement (retard). {note}'.strip(),
    )

    description = 'Mission en cours non terminée avant l\'échéance ; le client a demandé l\'annulation.'
    if mission.cancel_request_reason:
        description += f' Motif du client : {mission.cancel_request_reason}'
    if note:
        description += f' {note}'

    dispute = Dispute.objects.create(
        mission=mission,
        plaintiff=mission.client,
        defendant=defendant,
        reason=Dispute.Reason.LATE_DELIVERY,
        description=description,
        requested_resolution='Annulation de la mission et remboursement du client',
        status=Dispute.Status.PENDING_EVIDENCE,
        evidence_deadline=timezone.now() + timedelta(hours=72),
    )

    for user in (mission.client, defendant):
        _notify(
            user,
            'dispute_opened',
            'Litige ouvert',
            (
                f'Un litige a été ouvert pour « {mission.title} » : '
                + ('l\'équipe BlockTask examine le dossier. ' if is_direct_payment()
                   else 'le paiement reste gelé jusqu\'à la décision du médiateur. ')
                + 'Ajoutez vos preuves sous 72 h.'
            ),
            mission,
            dispute=dispute,
            priority='high',
        )
    return dispute


def retry_pending_refunds() -> dict:
    """Relance les remboursements client en échec ; alerte les admins après plusieurs échecs."""
    from apps.escrow.services import escrow_service

    stats = {'candidates': 0, 'succeeded': 0, 'failed': 0}
    for mission in Mission.objects.filter(refund_pending=True).select_related('client'):
        stats['candidates'] += 1
        result = escrow_service.refund_client(
            mission,
            reason=f'Nouvelle tentative de remboursement — mission « {mission.title} »',
        )
        if result and not result.get('failed'):
            mission.refund_pending = False
            mission.refund_last_error = ''
            mission.save(update_fields=['refund_pending', 'refund_last_error', 'updated_at'])
            stats['succeeded'] += 1
            continue

        mark_refund_failed(mission, (result or {}).get('error', 'Remboursement impossible'))
        stats['failed'] += 1
        if mission.refund_attempts == REFUND_ALERT_ATTEMPTS:
            from apps.users.models import User
            for admin in User.objects.filter(is_staff=True, is_active=True):
                _notify(
                    admin,
                    'refund_failed',
                    'Remboursement bloqué',
                    (
                        f'Le remboursement de « {mission.title} » a échoué {mission.refund_attempts} fois '
                        f'({mission.refund_last_error}). Intervention manuelle requise.'
                    ),
                    mission,
                    priority='high',
                )
    return stats


def purge_old_completed_missions(*, retention_days: int = COMPLETED_RETENTION_DAYS, dry_run: bool = False) -> dict:
    """Supprime les missions terminées depuis plus de ``retention_days`` sans litige ouvert.

    Les litiges résolus/fermés n'empêchent pas la purge. CASCADE sur les relations mission.
    """
    from django.db.models import Exists, OuterRef, Q

    from apps.disputes.models import Dispute

    cutoff = timezone.now() - timedelta(days=retention_days)
    open_dispute = Dispute.objects.filter(
        mission_id=OuterRef('pk'),
        status__in=OPEN_DISPUTE_STATUSES,
    )

    qs = (
        Mission.objects.filter(status=Mission.Status.COMPLETED)
        .annotate(has_open_dispute=Exists(open_dispute))
        .filter(has_open_dispute=False)
        .filter(
            Q(completed_at__lte=cutoff)
            | Q(completed_at__isnull=True, updated_at__lte=cutoff)
        )
    )

    ids = list(qs.values_list('id', flat=True))
    stats = {
        'candidates': len(ids),
        'deleted': 0,
        'retention_days': retention_days,
        'dry_run': dry_run,
        'skipped_open_dispute': Mission.objects.filter(
            status=Mission.Status.COMPLETED,
        )
        .annotate(has_open_dispute=Exists(open_dispute))
        .filter(has_open_dispute=True)
        .count(),
    }

    if dry_run or not ids:
        return stats

    deleted, _ = Mission.objects.filter(id__in=ids).delete()
    # delete() returns total objects deleted across cascade
    stats['deleted'] = len(ids)
    stats['cascaded_objects'] = deleted
    return stats


def purge_all_mission_related_data(*, dry_run: bool = False, reset_balances: bool = True) -> dict:
    """Supprime TOUTES les missions et les données liées (chats, preuves, litiges, paiements, cautions…).

    Conservé : utilisateurs, catégories, paramètres plateforme, slides landing, règles litige.
    """
    from django.db import transaction

    from apps.chat.models import Conversation
    from apps.disputes.models import Dispute
    from apps.escrow.models import (
        BlockchainEvent,
        EnterpriseDeposit,
        EscrowTransaction,
        PaymentLog,
        ProviderDeposit,
    )
    from apps.notifications.models import Notification
    from apps.payments.models import Payment
    from apps.proofs.models import GPSLocation, MissionProof
    from apps.reputation.models import ReputationHistory, ReputationPenalty
    from apps.users.models import EnterpriseProfile, ProviderProfile, WalletTransaction

    mission_count = Mission.objects.count()
    counts = {
        'missions': mission_count,
        'conversations': Conversation.objects.count(),
        'disputes': Dispute.objects.count(),
        'payments': Payment.objects.count(),
        'payment_logs': PaymentLog.objects.count(),
        'escrow_transactions': EscrowTransaction.objects.count(),
        'provider_deposits': ProviderDeposit.objects.count(),
        'enterprise_deposits': EnterpriseDeposit.objects.count(),
        'proofs': MissionProof.objects.count(),
        'gps_locations': GPSLocation.objects.count(),
        'blockchain_events': BlockchainEvent.objects.filter(mission__isnull=False).count(),
        'notifications_mission': Notification.objects.filter(mission__isnull=False).count(),
        'reputation_history_mission': ReputationHistory.objects.filter(mission__isnull=False).count(),
        'reputation_penalties_mission': ReputationPenalty.objects.filter(mission__isnull=False).count(),
        'wallet_mission_tx': WalletTransaction.objects.filter(
            transaction_type__in=[
                WalletTransaction.TransactionType.MISSION_PAYMENT,
                WalletTransaction.TransactionType.REFUND,
                WalletTransaction.TransactionType.COMMISSION,
                WalletTransaction.TransactionType.DEPOSIT_LOCK,
                WalletTransaction.TransactionType.DEPOSIT_RELEASE,
            ]
        ).count(),
    }

    stats = {
        'dry_run': dry_run,
        'reset_balances': reset_balances,
        'before': counts,
        'deleted': {},
    }

    if dry_run:
        return stats

    with transaction.atomic():
        # Nettoyage explicite des liens SET_NULL / cautions / fonds mission
        deleted = {}
        deleted['wallet_mission_tx'], _ = WalletTransaction.objects.filter(
            transaction_type__in=[
                WalletTransaction.TransactionType.MISSION_PAYMENT,
                WalletTransaction.TransactionType.REFUND,
                WalletTransaction.TransactionType.COMMISSION,
                WalletTransaction.TransactionType.DEPOSIT_LOCK,
                WalletTransaction.TransactionType.DEPOSIT_RELEASE,
            ]
        ).delete()
        deleted['payment_logs'], _ = PaymentLog.objects.all().delete()
        deleted['provider_deposits'], _ = ProviderDeposit.objects.all().delete()
        deleted['enterprise_deposits'], _ = EnterpriseDeposit.objects.all().delete()
        deleted['reputation_history_mission'], _ = ReputationHistory.objects.filter(
            mission__isnull=False
        ).delete()
        deleted['reputation_penalties_mission'], _ = ReputationPenalty.objects.filter(
            mission__isnull=False
        ).delete()
        deleted['notifications_mission'], _ = Notification.objects.filter(
            mission__isnull=False
        ).delete()
        deleted['blockchain_events_mission'], _ = BlockchainEvent.objects.filter(
            mission__isnull=False
        ).delete()

        # Cascade : chat, preuves, litiges, payments, applications, media, earnings…
        deleted['missions_cascade'], _ = Mission.objects.all().delete()

        if reset_balances:
            ProviderProfile.objects.update(
                deposit_balance=0,
                deposit_locked=0,
                total_missions_completed=0,
            )
            EnterpriseProfile.objects.update(
                deposit_balance=0,
                total_missions_posted=0,
            )
            try:
                from apps.enterprises.models import EmployeeAvailability
                EmployeeAvailability.objects.filter(current_mission__isnull=False).update(
                    current_mission=None,
                    status='offline',
                )
            except Exception:
                pass

        stats['deleted'] = deleted
        stats['after_missions'] = Mission.objects.count()

    return stats


def solicit_preferred_target(mission, *, provider_id=None, enterprise_id=None, message: str = ''):
    """
    Attribution directe choisie dans le formulaire de création : une fois la mission
    financée, on sollicite automatiquement le prestataire (ou l'entreprise) choisi.
    Retourne la sollicitation, ou None si la cible n'est plus valable.
    """
    import logging
    from apps.notifications.services import create_notification
    from apps.users.models import EnterpriseProfile, User
    from apps.users.roles import can_act_as_provider

    logger = logging.getLogger(__name__)
    if mission.status != Mission.Status.FUNDED or mission.provider_id:
        return None
    client = mission.client
    client_name = client.get_full_name()
    message = message or 'Mission proposée dès sa création.'

    if enterprise_id:
        enterprise = EnterpriseProfile.objects.select_related('user').filter(
            user_id=enterprise_id, user__is_active=True,
        ).first()
        if not enterprise:
            logger.warning('Attribution directe : entreprise %s introuvable (mission %s)', enterprise_id, mission.pk)
            return None
        solicitation, _ = MissionSolicitation.objects.get_or_create(
            mission=mission, enterprise=enterprise,
            target_type=MissionSolicitation.TargetType.ENTERPRISE,
            status=MissionSolicitation.Status.PENDING,
            defaults={'client': client, 'message': message},
        )
        create_notification(
            enterprise.user, 'mission_created', 'Nouvelle sollicitation entreprise',
            f'{client_name} souhaite confier la mission « {mission.title} » à {enterprise.company_name}.',
            mission=mission, action_url='/enterprise/solicitations',
        )
        return solicitation

    provider = User.objects.filter(pk=provider_id, is_active=True).first() if provider_id else None
    if not provider or not can_act_as_provider(provider) or provider.pk == client.pk:
        logger.warning('Attribution directe : prestataire %s non valable (mission %s)', provider_id, mission.pk)
        return None
    solicitation, _ = MissionSolicitation.objects.get_or_create(
        mission=mission, provider=provider,
        target_type=MissionSolicitation.TargetType.PROVIDER,
        status=MissionSolicitation.Status.PENDING,
        defaults={'client': client, 'message': message},
    )
    create_notification(
        provider, 'mission_created', 'Nouvelle sollicitation',
        f'{client_name} souhaite vous confier la mission « {mission.title} ».',
        mission=mission, action_url='/provider/missions/solicitations',
    )
    return solicitation
