"""Règles des signalements et sanctions graduées."""
from datetime import timedelta

from django.db import transaction
from django.utils import timezone

from .models import Report

SUSPENSION_DAYS = 7
# Délai après la fin d'une mission avant de pouvoir signaler un impayé.
UNPAID_DELAY_HOURS = 72

OPEN_STATUSES = (Report.Status.OPEN, Report.Status.UNDER_REVIEW)

# Correspondance motif → type de pénalité de réputation
PENALTY_TYPES = {
    Report.Reason.WORK_NOT_DONE: 'fake_proof',
    Report.Reason.UNPAID: 'fraud',
    Report.Reason.NO_SHOW: 'no_show',
    Report.Reason.BEHAVIOR: 'rude_behavior',
    Report.Reason.FRAUD: 'fraud',
    Report.Reason.FAKE_PROFILE: 'fraud',
    Report.Reason.OTHER: 'rude_behavior',
}
PENALTY_POINTS = {
    Report.Sanction.WARNING: 5,
    Report.Sanction.SUSPENSION: 15,
    Report.Sanction.BAN: 30,
}


class ReportError(Exception):
    def __init__(self, message: str, code: str = 'invalid'):
        super().__init__(message)
        self.code = code


def mission_parties(mission) -> list:
    """Client et côté exécution (prestataire, entreprise, employé) d'une mission."""
    users = [mission.client]
    if mission.provider_id:
        users.append(mission.provider)
    if mission.assigned_enterprise_id:
        users.append(mission.assigned_enterprise.user)
    employee = getattr(mission, 'executing_employee', None)
    if employee is not None and getattr(employee, 'user_id', None):
        users.append(employee.user)
    return [u for u in users if u is not None]


def validate_new_report(*, reporter, reported_user, mission, reason) -> None:
    if reporter.id == reported_user.id:
        raise ReportError('Vous ne pouvez pas vous signaler vous-même.', 'self_report')
    if not reported_user.is_active:
        raise ReportError('Ce compte est déjà désactivé.', 'inactive')

    if mission is not None:
        parties = {u.id for u in mission_parties(mission)}
        if reporter.id not in parties or reported_user.id not in parties:
            raise ReportError('Seules les parties de la mission peuvent la signaler.', 'not_party')

    if reason == Report.Reason.UNPAID:
        if mission is None:
            raise ReportError('Un impayé se signale depuis la mission concernée.', 'mission_required')
        if reporter.id == mission.client_id:
            raise ReportError('Seul le prestataire peut signaler un impayé.', 'not_provider')
        if mission.direct_payment_confirmed_at:
            raise ReportError('Le paiement de cette mission a été confirmé.', 'already_paid')
        finished_at = mission.completed_at
        if mission.status != mission.Status.COMPLETED or not finished_at:
            raise ReportError('La mission doit être terminée pour signaler un impayé.', 'not_completed')
        if finished_at > timezone.now() - timedelta(hours=UNPAID_DELAY_HOURS):
            raise ReportError(
                f'Laissez au client {UNPAID_DELAY_HOURS} h après la fin de la mission pour payer.',
                'too_early',
            )

    duplicate = Report.objects.filter(
        reporter=reporter, reported_user=reported_user, mission=mission, status__in=OPEN_STATUSES,
    ).exists()
    if duplicate:
        raise ReportError('Vous avez déjà un signalement en cours pour cette personne.', 'duplicate')


def next_sanction(reported_user) -> str:
    """Sanction graduée selon le nombre de signalements fondés (celui-ci compris)."""
    founded = Report.objects.filter(reported_user=reported_user, status=Report.Status.FOUNDED).count()
    if founded <= 1:
        return Report.Sanction.WARNING
    if founded == 2:
        return Report.Sanction.SUSPENSION
    return Report.Sanction.BAN


def _notify(user, title, message, report):
    try:
        from apps.notifications.services import create_notification
        create_notification(user, 'system', title, message, mission=report.mission)
    except Exception:
        pass


def apply_sanction(report) -> str:
    from apps.reputation.models import ReputationPenalty

    user = report.reported_user
    sanction = next_sanction(user)
    now = timezone.now()
    fields = []
    if sanction == Report.Sanction.SUSPENSION:
        user.suspended_until = now + timedelta(days=SUSPENSION_DAYS)
        fields.append('suspended_until')
    elif sanction == Report.Sanction.BAN:
        user.is_active = False
        fields.append('is_active')
    if fields:
        user.save(update_fields=fields)

    ReputationPenalty.objects.create(
        user=user,
        penalty_type=PENALTY_TYPES.get(report.reason, 'rude_behavior'),
        points_deducted=PENALTY_POINTS[sanction],
        mission=report.mission,
        description=f'Signalement fondé : {report.get_reason_display()}',
        applied_by=report.decided_by,
        is_temporary=sanction == Report.Sanction.SUSPENSION,
        expires_at=user.suspended_until if sanction == Report.Sanction.SUSPENSION else None,
    )

    messages = {
        Report.Sanction.WARNING: 'Un signalement vous concernant a été jugé fondé. Ceci est un avertissement : '
                                 'un deuxième entraînera une suspension.',
        Report.Sanction.SUSPENSION: f'Un deuxième signalement fondé entraîne la suspension de votre compte '
                                    f'pendant {SUSPENSION_DAYS} jours.',
        Report.Sanction.BAN: 'Après plusieurs signalements fondés, votre compte BlockTask est fermé.',
    }
    _notify(user, 'Sanction BlockTask', messages[sanction], report)
    return sanction


@transaction.atomic
def decide_report(report, *, admin, founded: bool, note: str = '') -> Report:
    if report.status in (Report.Status.FOUNDED, Report.Status.UNFOUNDED):
        raise ReportError('Ce signalement a déjà été traité.', 'already_decided')
    report.status = Report.Status.FOUNDED if founded else Report.Status.UNFOUNDED
    report.admin_note = note
    report.decided_by = admin
    report.decided_at = timezone.now()
    report.save(update_fields=['status', 'admin_note', 'decided_by', 'decided_at', 'updated_at'])

    if founded:
        report.sanction = apply_sanction(report)
        report.save(update_fields=['sanction', 'updated_at'])
        _notify(report.reporter, 'Signalement traité',
                'Votre signalement a été jugé fondé et une sanction a été appliquée.', report)
    else:
        _notify(report.reporter, 'Signalement traité',
                "Après examen, votre signalement n'a pas été retenu.", report)
    return report


def is_suspended(user) -> bool:
    until = getattr(user, 'suspended_until', None)
    return bool(until and until > timezone.now())
