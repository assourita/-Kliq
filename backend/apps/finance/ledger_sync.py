"""Alimente le registre comptable à partir des transactions escrow.

Chaque mouvement d'argent d'une mission laisse une écriture, une seule fois :
- paiement client confirmé            → « Paiement client » (crédit)
- paiement libéré au prestataire      → « Commission plateforme » (crédit)
                                        + « Reversement prestataire » (débit, montant net)
- remboursement client confirmé       → « Remboursement » (débit)
- pénalité confirmée                  → « Ajustement » (crédit)

La référence `escrow:<id>:<type>` rend l'opération idempotente : rejouer la
synchronisation (signal ou commande backfill_ledger) ne crée jamais de doublon.
"""
from __future__ import annotations

import logging
from decimal import Decimal

from .models import LedgerEntry

logger = logging.getLogger(__name__)

E = LedgerEntry.EntryType
D = LedgerEntry.Direction


def _currency(tx) -> str:
    cur = (getattr(tx.mission, 'currency', None) or tx.currency or 'XOF').upper()
    return cur if len(cur) <= 3 else 'XOF'


def _record(tx, entry_type, direction, amount, label, user, metadata=None) -> bool:
    from .services import record_ledger_entry

    amount = Decimal(str(amount or 0))
    if amount <= 0:
        return False
    reference = f'escrow:{tx.id}:{entry_type}'
    if LedgerEntry.objects.filter(reference=reference).exists():
        return False
    record_ledger_entry(
        entry_type=entry_type,
        direction=direction,
        amount=amount,
        label=label,
        mission=tx.mission,
        user=user,
        currency=_currency(tx),
        reference=reference,
        metadata={'escrow_status': tx.status, **(metadata or {})},
    )
    return True


def _was_paid(tx) -> bool:
    """Un remboursement n'est une sortie d'argent que si le client a réellement payé."""
    from apps.escrow.models import EscrowTransaction
    from apps.payments.models import Payment

    if EscrowTransaction.objects.filter(mission=tx.mission, transaction_type='deposit', status='confirmed').exists():
        return True
    return Payment.objects.filter(mission=tx.mission, status=Payment.Status.COMPLETED).exists()


def sync_escrow_transaction(tx) -> int:
    """Crée les écritures manquantes pour une transaction escrow. Renvoie le nombre créé."""
    title = getattr(tx.mission, 'title', '') or 'Mission'
    created = 0
    kind, status = tx.transaction_type, tx.status

    if kind == 'deposit' and status == 'confirmed':
        created += _record(tx, E.CLIENT_PAYMENT, D.CREDIT, tx.amount, f'Paiement client · {title}', tx.client)

    elif kind == 'release' and status in ('pending', 'confirmed'):
        # Le paiement est dû au prestataire dès la validation, même si le virement
        # n'est pas encore parti (statut gardé dans metadata.escrow_status).
        from .services import compute_commission

        split = compute_commission(tx.amount, _currency(tx))
        meta = {'gross_amount': str(split.gross_amount), 'fee_percent': str(split.fee_percent)}
        created += _record(tx, E.PLATFORM_COMMISSION, D.CREDIT, split.platform_fee,
                           f'Commission plateforme · {title}', None, meta)
        created += _record(tx, E.PROVIDER_PAYOUT, D.DEBIT, split.provider_amount,
                           f'Reversement prestataire · {title}', tx.provider, meta)

    elif kind == 'refund' and status == 'confirmed' and _was_paid(tx):
        created += _record(tx, E.REFUND, D.DEBIT, tx.amount, f'Remboursement client · {title}', tx.client)

    elif kind == 'penalty' and status == 'confirmed':
        created += _record(tx, E.ADJUSTMENT, D.CREDIT, tx.amount, f'Pénalité · {title}', tx.provider)

    return created


def on_escrow_saved(sender, instance, **kwargs):
    try:
        sync_escrow_transaction(instance)
    except Exception:  # le registre ne doit jamais bloquer un paiement
        logger.exception('Écriture du registre impossible pour la transaction %s', instance.pk)
