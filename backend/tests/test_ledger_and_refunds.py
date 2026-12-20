"""Registre comptable alimenté par l'escrow, remboursements et partages de litige."""
from datetime import timedelta
from decimal import Decimal

import pytest
from django.db import connection
from django.utils import timezone
from django.test.utils import CaptureQueriesContext
from rest_framework.test import APIClient

from apps.escrow.models import EscrowTransaction
from apps.escrow.services import escrow_service
from apps.finance.ledger_sync import sync_escrow_transaction
from apps.finance.models import LedgerEntry
from apps.missions.models import Mission


def _entries(mission, entry_type):
    return LedgerEntry.objects.filter(mission=mission, entry_type=entry_type)


@pytest.mark.django_db
def test_client_payment_is_written_once(funded_mission):
    escrow_service.confirm_escrow_deposit(funded_mission, tx_hash='TX-LEDGER-1')
    tx = EscrowTransaction.objects.get(mission=funded_mission, transaction_type='deposit')
    assert _entries(funded_mission, LedgerEntry.EntryType.CLIENT_PAYMENT).count() == 1

    # Rejouer la synchronisation ne crée pas de doublon.
    assert sync_escrow_transaction(tx) == 0
    entry = _entries(funded_mission, LedgerEntry.EntryType.CLIENT_PAYMENT).get()
    assert entry.direction == LedgerEntry.Direction.CREDIT
    assert entry.amount == tx.amount


@pytest.mark.django_db
def test_release_splits_commission_and_payout(funded_mission, provider_user):
    escrow_service.confirm_escrow_deposit(funded_mission, tx_hash='TX-LEDGER-2')
    funded_mission.provider = provider_user
    funded_mission.save(update_fields=['provider'])

    escrow_service.release_payment_to_provider(funded_mission)

    fee = _entries(funded_mission, LedgerEntry.EntryType.PLATFORM_COMMISSION).get()
    payout = _entries(funded_mission, LedgerEntry.EntryType.PROVIDER_PAYOUT).get()
    gross = funded_mission.final_price or funded_mission.budget
    assert fee.amount + payout.amount == Decimal(str(gross))
    assert payout.user == provider_user


@pytest.mark.django_db
def test_unpaid_mission_is_not_refunded(funded_mission):
    # Mission marquée financée sans aucun paiement ni dépôt escrow.
    funded_mission.payment.delete() if hasattr(funded_mission, 'payment') else None
    funded_mission.refresh_from_db()
    result = escrow_service.refund_client(funded_mission, reason='Test')

    assert result == {'nothing_to_refund': True}
    assert not EscrowTransaction.objects.filter(mission=funded_mission, transaction_type='refund').exists()
    assert not _entries(funded_mission, LedgerEntry.EntryType.REFUND).exists()


@pytest.mark.django_db
def test_partial_refund_and_partial_release(funded_mission, provider_user):
    escrow_service.confirm_escrow_deposit(funded_mission, tx_hash='TX-LEDGER-3')
    funded_mission.provider = provider_user
    funded_mission.save(update_fields=['provider'])
    total = EscrowTransaction.objects.get(mission=funded_mission, transaction_type='deposit').amount
    half = (total / 2).quantize(Decimal('0.01'))

    refund = escrow_service.refund_client(funded_mission, reason='Partage', amount=half)
    release = escrow_service.release_payment_to_provider(funded_mission, amount=total - half)

    assert Decimal(refund['amount']) == half
    rel = EscrowTransaction.objects.get(pk=release['release_id'])
    # Le total versé ne dépasse jamais ce que le client a payé.
    assert Decimal(refund['amount']) + rel.amount == total


@pytest.mark.django_db
def test_mission_list_query_count_does_not_grow_per_row(client_user, category):
    for i in range(12):
        Mission.objects.create(
            title=f'Mission perf {i}', description='Test', category=category, client=client_user,
            budget=Decimal('5000'), status=Mission.Status.FUNDED,
            deadline=timezone.now() + timedelta(days=3),
        )
    api = APIClient()
    api.force_authenticate(client_user)
    api.get('/api/missions/')  # premier appel : tâche d'expiration
    with CaptureQueriesContext(connection) as q:
        r = api.get('/api/missions/?page_size=12')
    assert r.status_code == 200
    assert len(r.json()['results']) == 12
    assert len(q.captured_queries) <= 10


@pytest.mark.django_db
def test_page_size_parameter_is_honoured(client_user, category):
    for i in range(25):
        Mission.objects.create(
            title=f'Mission page {i}', description='Test', category=category, client=client_user,
            budget=Decimal('5000'), status=Mission.Status.FUNDED,
            deadline=timezone.now() + timedelta(days=3),
        )
    api = APIClient()
    api.force_authenticate(client_user)
    assert len(api.get('/api/missions/').json()['results']) == 20
    assert len(api.get('/api/missions/?page_size=25').json()['results']) >= 25
