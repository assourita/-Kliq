"""Tests expiration de mission, prolongation, annulation pour retard et remboursements."""
from datetime import timedelta
from decimal import Decimal
from unittest.mock import patch

import pytest
from django.utils import timezone

from apps.disputes.models import Dispute
from apps.escrow.models import EscrowTransaction, ProviderDeposit
from apps.escrow.services import escrow_service
from apps.missions.models import Mission, MissionApplication
from apps.missions.services import (
    CLIENT_DECISION_HOURS,
    LATE_DEPOSIT_PENALTY_RATE,
    NO_PROVIDER_DECISION_HOURS,
    cancel_mission_with_refunds,
    continue_expired_mission,
    process_expired_missions,
    request_late_cancellation,
    respond_late_cancellation,
    retry_pending_refunds,
)
from apps.payments.models import Payment


def _past(hours=1):
    return timezone.now() - timedelta(hours=hours)


def _assign_with_deposit(mission, provider, status=Mission.Status.ACCEPTED):
    escrow_service.confirm_escrow_deposit(mission, tx_hash=f'TX-{mission.id}')
    mission.provider = provider
    mission.status = status
    mission.save()
    profile = provider.provider_profile
    profile.refresh_from_db()
    profile.deposit_balance = Decimal('100000')
    profile.save(update_fields=['deposit_balance'])
    deposit = escrow_service.lock_provider_deposit(mission, provider)
    mission.refresh_from_db()
    assert mission.deposit_paid is True
    return deposit


# ── Financée sans prestataire ────────────────────────────────────────────────

@pytest.mark.django_db
def test_no_provider_gets_24h_then_refunded(funded_mission, provider_user):
    escrow_service.confirm_escrow_deposit(funded_mission, tx_hash='TEST-TX-001')
    MissionApplication.objects.create(
        mission=funded_mission, provider=provider_user, message='Je suis disponible',
    )
    funded_mission.deadline = _past()
    funded_mission.save(update_fields=['deadline'])

    process_expired_missions()
    funded_mission.refresh_from_db()
    assert funded_mission.status == Mission.Status.FUNDED
    assert funded_mission.expiry_decision_pending is True
    delay = funded_mission.expiry_decision_due_at - timezone.now()
    assert timedelta(hours=NO_PROVIDER_DECISION_HOURS - 1) < delay <= timedelta(hours=NO_PROVIDER_DECISION_HOURS)

    funded_mission.expiry_decision_due_at = _past()
    funded_mission.save(update_fields=['expiry_decision_due_at'])
    process_expired_missions()

    funded_mission.refresh_from_db()
    assert funded_mission.status == Mission.Status.EXPIRED
    assert EscrowTransaction.objects.filter(
        mission=funded_mission, transaction_type='refund', status='confirmed',
    ).exists()
    assert funded_mission.payment.status == Payment.Status.REFUNDED
    assert MissionApplication.objects.get(mission=funded_mission).status == MissionApplication.Status.REJECTED


@pytest.mark.django_db
def test_no_provider_can_be_extended(funded_mission, client_user):
    funded_mission.deadline = _past()
    funded_mission.save(update_fields=['deadline'])
    process_expired_missions()

    new_deadline = timezone.now() + timedelta(days=2)
    result = continue_expired_mission(funded_mission, new_deadline=new_deadline, changed_by=client_user)
    assert result['ok'] is True
    funded_mission.refresh_from_db()
    assert funded_mission.status == Mission.Status.FUNDED
    assert funded_mission.expiry_decision_pending is False


@pytest.mark.django_db
def test_unpaid_mission_expires_without_refund(funded_mission):
    funded_mission.status = Mission.Status.PENDING
    funded_mission.deadline = _past()
    funded_mission.save()
    Payment.objects.filter(mission=funded_mission).update(status=Payment.Status.PENDING)

    process_expired_missions()

    funded_mission.refresh_from_db()
    assert funded_mission.status == Mission.Status.EXPIRED
    assert funded_mission.payment.status == Payment.Status.CANCELLED
    assert not EscrowTransaction.objects.filter(mission=funded_mission, transaction_type='refund').exists()


# ── Prestataire assigné, mission non démarrée ────────────────────────────────

@pytest.mark.django_db
def test_expired_with_provider_sets_decision_pending(funded_mission, provider_user):
    funded_mission.provider = provider_user
    funded_mission.status = Mission.Status.ACCEPTED
    funded_mission.deadline = _past()
    funded_mission.save()

    process_expired_missions()

    funded_mission.refresh_from_db()
    assert funded_mission.expiry_decision_pending is True
    assert funded_mission.expiry_decision_due_at is not None
    assert funded_mission.status == Mission.Status.ACCEPTED


@pytest.mark.django_db
def test_decision_timeout_cancels_with_deposit_penalty(funded_mission, provider_user):
    deposit = _assign_with_deposit(funded_mission, provider_user)
    locked = deposit.amount
    profile = provider_user.provider_profile
    profile.refresh_from_db()
    balance_before = profile.deposit_balance

    funded_mission.deadline = _past(CLIENT_DECISION_HOURS + 2)
    funded_mission.expiry_decision_pending = True
    funded_mission.expiry_decision_due_at = _past()
    funded_mission.save()

    process_expired_missions()

    funded_mission.refresh_from_db()
    assert funded_mission.status == Mission.Status.CANCELLED
    assert funded_mission.payment.status == Payment.Status.REFUNDED

    penalty = (locked * LATE_DEPOSIT_PENALTY_RATE).quantize(Decimal('1'))
    profile.refresh_from_db()
    assert profile.deposit_balance == balance_before + locked - penalty
    assert ProviderDeposit.objects.filter(
        locked_for_mission=funded_mission, status='forfeited', amount=penalty,
    ).exists()


@pytest.mark.django_db
def test_expire_decision_continue_extends_deadline(funded_mission, provider_user, client_user):
    funded_mission.provider = provider_user
    funded_mission.status = Mission.Status.ACCEPTED
    funded_mission.deadline = _past()
    funded_mission.expiry_decision_pending = True
    funded_mission.expiry_decision_due_at = timezone.now() + timedelta(hours=CLIENT_DECISION_HOURS)
    funded_mission.save()

    new_deadline = timezone.now() + timedelta(days=3)
    result = continue_expired_mission(funded_mission, new_deadline=new_deadline, changed_by=client_user)
    assert result['ok'] is True

    funded_mission.refresh_from_db()
    assert funded_mission.expiry_decision_pending is False
    assert funded_mission.deadline == new_deadline


@pytest.mark.django_db
def test_cancel_before_deadline_refunds_full_deposit(funded_mission, provider_user, client_user):
    deposit = _assign_with_deposit(funded_mission, provider_user)
    profile = provider_user.provider_profile
    profile.refresh_from_db()
    balance_before = profile.deposit_balance

    result = cancel_mission_with_refunds(funded_mission, changed_by=client_user, reason='Annulation test')
    assert result['ok'] is True
    assert result['deposit_refunded'] is True

    funded_mission.refresh_from_db()
    assert funded_mission.status == Mission.Status.CANCELLED
    assert funded_mission.deposit_paid is False
    profile.refresh_from_db()
    assert profile.deposit_balance == balance_before + deposit.amount


# ── Mission en cours en retard ───────────────────────────────────────────────

@pytest.mark.django_db
def test_cancel_in_progress_requires_dispute(funded_mission, provider_user, client_user):
    funded_mission.provider = provider_user
    funded_mission.status = Mission.Status.IN_PROGRESS
    funded_mission.save()

    result = cancel_mission_with_refunds(funded_mission, changed_by=client_user, reason='Tentative')
    assert result['ok'] is False
    assert result['dispute_required'] is True


@pytest.mark.django_db
def test_late_in_progress_notified_once(funded_mission, provider_user):
    funded_mission.provider = provider_user
    funded_mission.status = Mission.Status.IN_PROGRESS
    funded_mission.deadline = _past()
    funded_mission.save()

    process_expired_missions()
    funded_mission.refresh_from_db()
    first = funded_mission.late_notified_at
    assert first is not None
    assert funded_mission.status == Mission.Status.IN_PROGRESS

    process_expired_missions()
    funded_mission.refresh_from_db()
    assert funded_mission.late_notified_at == first


@pytest.mark.django_db
def test_late_cancel_request_accepted(funded_mission, provider_user, client_user):
    deposit = _assign_with_deposit(funded_mission, provider_user, status=Mission.Status.IN_PROGRESS)
    funded_mission.deadline = _past()
    funded_mission.save(update_fields=['deadline'])

    assert request_late_cancellation(funded_mission, requested_by=client_user, reason='Trop de retard')['ok']
    funded_mission.refresh_from_db()
    assert funded_mission.cancel_request_status == Mission.CancelRequestStatus.PENDING

    result = respond_late_cancellation(funded_mission, responder=provider_user, accept=True)
    assert result['ok'] is True and result['accepted'] is True

    funded_mission.refresh_from_db()
    assert funded_mission.status == Mission.Status.CANCELLED
    assert funded_mission.payment.status == Payment.Status.REFUNDED
    penalty = (deposit.amount * LATE_DEPOSIT_PENALTY_RATE).quantize(Decimal('1'))
    assert Decimal(result['deposit_penalty']) == penalty


@pytest.mark.django_db
def test_late_cancel_request_refused_opens_dispute(funded_mission, provider_user, client_user):
    funded_mission.provider = provider_user
    funded_mission.status = Mission.Status.IN_PROGRESS
    funded_mission.deadline = _past()
    funded_mission.save()

    request_late_cancellation(funded_mission, requested_by=client_user)
    result = respond_late_cancellation(funded_mission, responder=provider_user, accept=False, message='Presque fini')
    assert result['ok'] is True and result['accepted'] is False

    funded_mission.refresh_from_db()
    assert funded_mission.status == Mission.Status.DISPUTED
    assert funded_mission.status_before_dispute == Mission.Status.IN_PROGRESS
    dispute = Dispute.objects.get(mission=funded_mission)
    assert dispute.plaintiff == client_user
    assert dispute.defendant == provider_user
    assert dispute.reason == Dispute.Reason.LATE_DELIVERY


@pytest.mark.django_db
def test_late_cancel_request_without_answer_escalates(funded_mission, provider_user, client_user):
    funded_mission.provider = provider_user
    funded_mission.status = Mission.Status.IN_PROGRESS
    funded_mission.deadline = _past()
    funded_mission.save()

    request_late_cancellation(funded_mission, requested_by=client_user)
    Mission.objects.filter(id=funded_mission.id).update(cancel_request_due_at=_past())

    process_expired_missions()

    funded_mission.refresh_from_db()
    assert funded_mission.status == Mission.Status.DISPUTED
    assert funded_mission.cancel_request_status == Mission.CancelRequestStatus.REFUSED
    assert Dispute.objects.filter(mission=funded_mission).exists()


@pytest.mark.django_db
def test_only_assigned_provider_can_answer(funded_mission, provider_user, client_user):
    funded_mission.provider = provider_user
    funded_mission.status = Mission.Status.IN_PROGRESS
    funded_mission.deadline = _past()
    funded_mission.save()
    request_late_cancellation(funded_mission, requested_by=client_user)

    result = respond_late_cancellation(funded_mission, responder=client_user, accept=True)
    assert result['ok'] is False


# ── Remboursement en échec ───────────────────────────────────────────────────

@pytest.mark.django_db
def test_failed_refund_is_retried(funded_mission, client_user):
    escrow_service.confirm_escrow_deposit(funded_mission, tx_hash='TEST-TX-RETRY')

    with patch(
        'apps.payments.mobile_money.MobileMoneyService.refund_to_client',
        side_effect=RuntimeError('Opérateur indisponible'),
    ):
        result = cancel_mission_with_refunds(funded_mission, changed_by=client_user, reason='Annulation')
    assert result['ok'] is True
    assert result['refund_failed'] is True

    funded_mission.refresh_from_db()
    assert funded_mission.status == Mission.Status.CANCELLED
    assert funded_mission.refund_pending is True
    assert funded_mission.payment.status == Payment.Status.COMPLETED

    retry_pending_refunds()

    funded_mission.refresh_from_db()
    assert funded_mission.refund_pending is False
    assert funded_mission.payment.status == Payment.Status.REFUNDED


# ── Caution non déposée à temps ──────────────────────────────────────────────

@pytest.mark.django_db
def test_enterprise_deposit_timeout_reopens_mission(funded_mission, enterprise_user):
    funded_mission.assigned_enterprise = enterprise_user.enterprise_profile
    funded_mission.status = Mission.Status.ACCEPTED
    funded_mission.deposit_deadline = _past()
    funded_mission.save()

    process_expired_missions()

    funded_mission.refresh_from_db()
    assert funded_mission.status == Mission.Status.FUNDED
    assert funded_mission.assigned_enterprise is None


def _enterprise_mission_in_progress(mission, enterprise_user, employee_user):
    mission.assigned_enterprise = enterprise_user.enterprise_profile
    mission.provider = employee_user
    mission.status = Mission.Status.IN_PROGRESS
    mission.deadline = _past()
    mission.save()


@pytest.mark.django_db
def test_enterprise_answers_cancel_request_not_employee(funded_mission, enterprise_user, provider_user, client_user):
    _enterprise_mission_in_progress(funded_mission, enterprise_user, provider_user)
    assert request_late_cancellation(funded_mission, requested_by=client_user)['ok']

    denied = respond_late_cancellation(funded_mission, responder=provider_user, accept=True)
    assert denied['ok'] is False
    assert 'entreprise' in denied['error']

    result = respond_late_cancellation(funded_mission, responder=enterprise_user, accept=True)
    assert result['ok'] is True and result['accepted'] is True
    funded_mission.refresh_from_db()
    assert funded_mission.status == Mission.Status.CANCELLED


@pytest.mark.django_db
def test_enterprise_refusal_makes_enterprise_the_defendant(funded_mission, enterprise_user, provider_user, client_user):
    _enterprise_mission_in_progress(funded_mission, enterprise_user, provider_user)
    request_late_cancellation(funded_mission, requested_by=client_user)

    result = respond_late_cancellation(funded_mission, responder=enterprise_user, accept=False)
    assert result['ok'] is True and result['accepted'] is False
    dispute = Dispute.objects.get(id=result['dispute_id'])
    assert dispute.defendant_id == enterprise_user.id
