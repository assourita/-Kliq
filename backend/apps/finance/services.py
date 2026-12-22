"""
Évaluation caution conditionnelle, commissions et registre financier.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass
from decimal import Decimal, ROUND_HALF_UP
from typing import Any

from django.db import transaction
from django.utils import timezone

from apps.common.models import PlatformSettings
from apps.missions.category_rules import calculate_category_deposit, get_category_rule
from apps.missions.models import Mission

from .models import Guarantee, LedgerEntry


@dataclass
class GuaranteeEvaluation:
    required: bool
    amount: Decimal
    currency: str
    deposit_mode: str
    reason: str
    release_conditions: str
    category_slug: str
    reputation_adjusted: bool
    floor: float
    cap: float | None

    def to_dict(self) -> dict[str, Any]:
        data = asdict(self)
        data['amount'] = str(self.amount)
        return data


@dataclass
class CommissionBreakdown:
    gross_amount: Decimal
    fee_percent: Decimal
    platform_fee: Decimal
    provider_amount: Decimal
    currency: str

    def to_dict(self) -> dict[str, Any]:
        return {
            'gross_amount': str(self.gross_amount),
            'fee_percent': str(self.fee_percent),
            'platform_fee': str(self.platform_fee),
            'provider_amount': str(self.provider_amount),
            'currency': self.currency,
        }


def _q(amount: Decimal) -> Decimal:
    return amount.quantize(Decimal('1'), rounding=ROUND_HALF_UP)


def evaluate_guarantee_from_rule(
    *,
    category,
    amount: Decimal,
    currency: str = 'XOF',
    provider=None,
    merchandise_value: Decimal | None = None,
) -> GuaranteeEvaluation:
    """Évaluation sans mission persistée (aperçu commercial)."""
    rule = get_category_rule(category)
    amount = _q(Decimal(str(amount or 0)))

    from apps.common.africa_config import is_direct_payment
    if is_direct_payment():
        return GuaranteeEvaluation(
            required=False,
            amount=Decimal('0'),
            currency=currency,
            deposit_mode='none',
            reason='Paiement direct : aucune caution.',
            release_conditions='N/A',
            category_slug=rule.slug,
            reputation_adjusted=False,
            floor=0.0,
            cap=0.0,
        )

    if not rule.requires_deposit or rule.deposit_mode == 'none':
        return GuaranteeEvaluation(
            required=False,
            amount=Decimal('0'),
            currency=currency,
            deposit_mode=rule.deposit_mode or 'none',
            reason=rule.deposit_reason or 'Aucune caution requise pour cette catégorie.',
            release_conditions='N/A',
            category_slug=rule.slug,
            reputation_adjusted=False,
            floor=float(rule.deposit_floor),
            cap=float(rule.deposit_cap) if rule.deposit_cap else None,
        )

    floor = Decimal(str(rule.deposit_floor))
    cap = Decimal(str(rule.deposit_cap)) if rule.deposit_cap else None
    merchandise = Decimal(str(merchandise_value or 0))

    if rule.deposit_mode == 'merchandise_value':
        dep = merchandise if merchandise > 0 else amount
    elif rule.deposit_mode == 'merchandise_or_budget':
        pct = amount * Decimal(str(rule.deposit_percent)) / Decimal('100')
        dep = max(merchandise, pct)
    elif rule.deposit_mode == 'percent_budget':
        dep = amount * Decimal(str(rule.deposit_percent)) / Decimal('100')
    elif rule.deposit_mode == 'fixed':
        dep = Decimal(str(rule.deposit_fixed))
    else:
        dep = Decimal('0')

    reputation_adjusted = False
    if provider and rule.deposit_mode not in ('merchandise_value', 'merchandise_or_budget'):
        try:
            score = float(provider.provider_profile.reputation_score)
            if score >= 90:
                dep *= Decimal('0.5')
                reputation_adjusted = True
            elif score >= 70:
                dep *= Decimal('0.75')
                reputation_adjusted = True
        except Exception:
            pass

    dep = max(dep, floor)
    if cap and dep > cap:
        dep = cap
    dep = _q(dep)
    required = dep > 0

    return GuaranteeEvaluation(
        required=required,
        amount=dep if required else Decimal('0'),
        currency=currency,
        deposit_mode=rule.deposit_mode,
        reason=rule.deposit_reason or (
            f'Caution calculée ({rule.deposit_mode}) — catégorie « {rule.label} ».'
        ),
        release_conditions=(
            'Restitution après validation client (ou auto-validation), '
            'sauf litige ouvert ou pénalité justifiée selon la procédure plateforme.'
        ),
        category_slug=rule.slug,
        reputation_adjusted=reputation_adjusted,
        floor=float(rule.deposit_floor),
        cap=float(rule.deposit_cap) if rule.deposit_cap else None,
    )


def evaluate_guarantee(mission: Mission, provider=None) -> GuaranteeEvaluation:
    """Décision transparente : caution requise ou non, montant et motif."""
    provider = provider or mission.provider
    currency = mission.currency or 'XOF'
    rule = get_category_rule(mission.category)

    from apps.common.africa_config import is_direct_payment
    if is_direct_payment() or not rule.requires_deposit or rule.deposit_mode == 'none':
        return evaluate_guarantee_from_rule(
            category=mission.category,
            amount=Decimal(str(mission.final_price or mission.budget or 0)),
            currency=currency,
            provider=provider,
        )

    amount = _q(Decimal(str(calculate_category_deposit(mission, provider=provider) or 0)))
    required = amount > 0
    reputation_adjusted = False
    if provider and rule.deposit_mode not in ('merchandise_value', 'merchandise_or_budget'):
        try:
            score = float(provider.provider_profile.reputation_score)
            reputation_adjusted = score >= 70
        except Exception:
            pass

    reason = rule.deposit_reason or (
        f'Caution calculée ({rule.deposit_mode}) selon les règles de la catégorie « {rule.label} ».'
    )
    if not required:
        reason = 'Montant de caution nul après application des règles.'

    return GuaranteeEvaluation(
        required=required,
        amount=amount,
        currency=currency,
        deposit_mode=rule.deposit_mode,
        reason=reason,
        release_conditions=(
            'Restitution après validation client (ou auto-validation), '
            'sauf litige ouvert ou pénalité justifiée selon la procédure plateforme.'
        ),
        category_slug=rule.slug,
        reputation_adjusted=reputation_adjusted,
        floor=float(rule.deposit_floor),
        cap=float(rule.deposit_cap) if rule.deposit_cap else None,
    )


def compute_commission(gross_amount: Decimal | int | float | str, currency: str = 'XOF') -> CommissionBreakdown:
    settings = PlatformSettings.get_solo()
    fee_percent = Decimal(str(settings.service_fee_percent or 5))
    from apps.common.africa_config import is_direct_payment
    if is_direct_payment():
        # Paiement direct : BlockTask ne prélève rien sur la mission.
        fee_percent = Decimal('0')
    gross = _q(Decimal(str(gross_amount)))
    platform_fee = _q(gross * fee_percent / Decimal('100'))
    provider_amount = max(gross - platform_fee, Decimal('0'))
    return CommissionBreakdown(
        gross_amount=gross,
        fee_percent=fee_percent,
        platform_fee=platform_fee,
        provider_amount=provider_amount,
        currency=currency or settings.default_currency or 'XOF',
    )


def build_finance_summary(mission: Mission, provider=None) -> dict[str, Any]:
    provider = provider or mission.provider
    price = Decimal(str(mission.final_price or mission.budget or 0))
    guarantee = evaluate_guarantee(mission, provider=provider)
    commission = compute_commission(price, mission.currency or 'XOF')
    return {
        'mission_id': str(mission.id),
        'pricing_mode': mission.pricing_mode,
        'status': mission.status,
        'guarantee': guarantee.to_dict(),
        'commission': commission.to_dict(),
        'client_pays': str(commission.gross_amount),
        'provider_receives': str(commission.provider_amount),
        'currency': mission.currency or 'XOF',
    }


@transaction.atomic
def sync_mission_guarantee(mission: Mission, provider=None) -> Guarantee:
    """Crée / met à jour la caution conditionnelle et aligne Mission.required_deposit."""
    provider = provider or mission.provider
    evaluation = evaluate_guarantee(mission, provider=provider)

    mission.required_deposit = evaluation.amount if evaluation.required else Decimal('0')
    # Ne pas écraser deposit_amount déjà payé
    if not mission.deposit_paid:
        mission.deposit_amount = mission.required_deposit
    mission.save(update_fields=['required_deposit', 'deposit_amount', 'updated_at'])

    guarantee, created = Guarantee.objects.get_or_create(
        mission=mission,
        defaults={
            'provider': provider,
            'required': evaluation.required,
            'amount': evaluation.amount,
            'currency': evaluation.currency,
            'deposit_mode': evaluation.deposit_mode,
            'reason': evaluation.reason,
            'release_conditions': evaluation.release_conditions,
            'status': (
                Guarantee.Status.REQUIRED if evaluation.required
                else Guarantee.Status.NOT_REQUIRED
            ),
            'evaluation_snapshot': evaluation.to_dict(),
        },
    )

    if not created:
        # Ne pas rétrograder une caution déjà bloquée / libérée
        if guarantee.status in (
            Guarantee.Status.HELD,
            Guarantee.Status.RELEASED,
            Guarantee.Status.PARTIAL_RELEASE,
            Guarantee.Status.FORFEITED,
            Guarantee.Status.DISPUTED,
        ):
            guarantee.evaluation_snapshot = evaluation.to_dict()
            guarantee.provider = provider or guarantee.provider
            guarantee.save(update_fields=['evaluation_snapshot', 'provider', 'updated_at'])
            return guarantee

        guarantee.provider = provider
        guarantee.required = evaluation.required
        guarantee.amount = evaluation.amount
        guarantee.currency = evaluation.currency
        guarantee.deposit_mode = evaluation.deposit_mode
        guarantee.reason = evaluation.reason
        guarantee.release_conditions = evaluation.release_conditions
        guarantee.evaluation_snapshot = evaluation.to_dict()
        if evaluation.required:
            if mission.deposit_paid:
                guarantee.status = Guarantee.Status.HELD
                guarantee.amount_held = evaluation.amount
            else:
                guarantee.status = Guarantee.Status.PENDING_DEPOSIT
        else:
            guarantee.status = Guarantee.Status.NOT_REQUIRED
            guarantee.amount_held = Decimal('0')
        guarantee.save()

    elif evaluation.required and not mission.deposit_paid:
        guarantee.status = Guarantee.Status.PENDING_DEPOSIT
        guarantee.save(update_fields=['status', 'updated_at'])

    return guarantee


def record_ledger_entry(
    *,
    entry_type: str,
    direction: str,
    amount: Decimal | int | float | str,
    label: str,
    mission=None,
    user=None,
    currency: str = 'XOF',
    reference: str = '',
    metadata: dict | None = None,
) -> LedgerEntry:
    amount = _q(Decimal(str(amount)))
    if amount <= 0:
        raise ValueError('Montant ledger invalide')
    return LedgerEntry.objects.create(
        mission=mission,
        user=user,
        entry_type=entry_type,
        direction=direction,
        amount=amount,
        currency=currency,
        label=label,
        reference=reference or '',
        metadata=metadata or {},
    )


@transaction.atomic
def record_agreement_finance(*, mission: Mission, provider=None) -> dict[str, Any]:
    """Au moment de l'accord : synchronise caution + écriture commission prévisionnelle."""
    provider = provider or mission.provider
    guarantee = sync_mission_guarantee(mission, provider=provider)
    commission = compute_commission(
        mission.final_price or mission.budget or 0,
        mission.currency or 'XOF',
    )

    # Écriture informative (prévision) — une seule par mission
    exists = LedgerEntry.objects.filter(
        mission=mission,
        entry_type=LedgerEntry.EntryType.PLATFORM_COMMISSION,
        metadata__preview=True,
    ).exists()
    if not exists and commission.platform_fee > 0:
        record_ledger_entry(
            entry_type=LedgerEntry.EntryType.PLATFORM_COMMISSION,
            direction=LedgerEntry.Direction.CREDIT,
            amount=commission.platform_fee,
            label=f'Commission prévisionnelle ({commission.fee_percent}%)',
            mission=mission,
            currency=commission.currency,
            metadata={
                'preview': True,
                'fee_percent': str(commission.fee_percent),
                'gross_amount': str(commission.gross_amount),
                'provider_amount': str(commission.provider_amount),
            },
        )

    if guarantee.required:
        exists_g = LedgerEntry.objects.filter(
            mission=mission,
            entry_type=LedgerEntry.EntryType.GUARANTEE_HOLD,
            metadata__preview=True,
        ).exists()
        if not exists_g:
            record_ledger_entry(
                entry_type=LedgerEntry.EntryType.GUARANTEE_HOLD,
                direction=LedgerEntry.Direction.DEBIT,
                amount=guarantee.amount,
                label='Caution conditionnelle à déposer',
                mission=mission,
                user=provider,
                currency=guarantee.currency,
                metadata={
                    'preview': True,
                    'reason': guarantee.reason,
                    'deposit_mode': guarantee.deposit_mode,
                },
            )

    return {
        'guarantee': {
            'id': str(guarantee.id),
            'required': guarantee.required,
            'amount': str(guarantee.amount),
            'status': guarantee.status,
            'reason': guarantee.reason,
            'deposit_mode': guarantee.deposit_mode,
            'release_conditions': guarantee.release_conditions,
        },
        'commission': commission.to_dict(),
    }


@transaction.atomic
def mark_guarantee_held(mission: Mission, amount: Decimal | None = None) -> Guarantee | None:
    try:
        guarantee = mission.guarantee
    except Guarantee.DoesNotExist:
        guarantee = sync_mission_guarantee(mission)
    if not guarantee.required:
        return guarantee
    held = _q(Decimal(str(amount if amount is not None else guarantee.amount)))
    guarantee.amount_held = held
    guarantee.status = Guarantee.Status.HELD
    guarantee.deposited_at = timezone.now()
    guarantee.save(update_fields=['amount_held', 'status', 'deposited_at', 'updated_at'])
    record_ledger_entry(
        entry_type=LedgerEntry.EntryType.GUARANTEE_HOLD,
        direction=LedgerEntry.Direction.DEBIT,
        amount=held,
        label='Caution déposée et bloquée',
        mission=mission,
        user=guarantee.provider,
        currency=guarantee.currency,
        metadata={'preview': False},
    )
    return guarantee


@transaction.atomic
def mark_guarantee_released(mission: Mission, *, forfeited: Decimal = Decimal('0'), reason: str = '') -> Guarantee | None:
    try:
        guarantee = mission.guarantee
    except Guarantee.DoesNotExist:
        return None
    if guarantee.status in (Guarantee.Status.NOT_REQUIRED, Guarantee.Status.RELEASED):
        return guarantee

    forfeited = _q(Decimal(str(forfeited or 0)))
    held = guarantee.amount_held or guarantee.amount
    released = max(held - forfeited, Decimal('0'))
    guarantee.amount_released = released
    guarantee.amount_forfeited = forfeited
    guarantee.released_at = timezone.now()
    if forfeited > 0 and released > 0:
        guarantee.status = Guarantee.Status.PARTIAL_RELEASE
        guarantee.forfeiture_reason = reason
    elif forfeited > 0:
        guarantee.status = Guarantee.Status.FORFEITED
        guarantee.forfeiture_reason = reason
    else:
        guarantee.status = Guarantee.Status.RELEASED
    guarantee.save()

    if released > 0:
        record_ledger_entry(
            entry_type=LedgerEntry.EntryType.GUARANTEE_RELEASE,
            direction=LedgerEntry.Direction.CREDIT,
            amount=released,
            label='Restitution de caution',
            mission=mission,
            user=guarantee.provider,
            currency=guarantee.currency,
        )
    if forfeited > 0:
        record_ledger_entry(
            entry_type=LedgerEntry.EntryType.GUARANTEE_FORFEIT,
            direction=LedgerEntry.Direction.DEBIT,
            amount=forfeited,
            label=reason or 'Retenue de caution',
            mission=mission,
            user=guarantee.provider,
            currency=guarantee.currency,
        )
    return guarantee


class FinanceError(Exception):
    def __init__(self, message, code='finance_error'):
        self.message = message
        self.code = code
        super().__init__(message)


@transaction.atomic
def contest_guarantee(*, guarantee: Guarantee, actor, reason: str) -> Guarantee:
    """Le prestataire (ou le client) conteste une retenue / non-restitution de caution."""
    reason = (reason or '').strip()
    if len(reason) < 10:
        raise FinanceError('Motif de contestation trop court (10 caractères min.).', code='reason_short')
    if guarantee.contest_status == Guarantee.ContestStatus.OPEN:
        raise FinanceError('Une contestation est déjà ouverte.', code='contest_open')
    if guarantee.status not in (
        Guarantee.Status.HELD,
        Guarantee.Status.FORFEITED,
        Guarantee.Status.PARTIAL_RELEASE,
        Guarantee.Status.DISPUTED,
    ):
        raise FinanceError('Cette caution ne peut pas être contestée dans cet état.', code='bad_status')

    mission = guarantee.mission
    if actor.id not in (mission.client_id, guarantee.provider_id) and not (
        actor.is_staff or getattr(actor, 'user_type', '') == 'admin'
    ):
        raise FinanceError('Non autorisé.', code='forbidden')

    guarantee.contest_status = Guarantee.ContestStatus.OPEN
    guarantee.contest_reason = reason
    guarantee.contested_by = actor
    guarantee.contested_at = timezone.now()
    guarantee.status = Guarantee.Status.DISPUTED
    guarantee.save()
    return guarantee


@transaction.atomic
def resolve_guarantee_contest(
    *,
    guarantee: Guarantee,
    admin,
    uphold: bool,
    resolution: str = '',
    release_amount: Decimal | None = None,
) -> Guarantee:
    """Admin tranche la contestation : restitution (uphold) ou maintien (reject)."""
    if not (admin.is_staff or getattr(admin, 'user_type', '') == 'admin'):
        raise FinanceError('Réservé aux administrateurs.', code='forbidden')
    if guarantee.contest_status != Guarantee.ContestStatus.OPEN:
        raise FinanceError('Aucune contestation ouverte.', code='no_contest')

    guarantee.contest_resolved_by = admin
    guarantee.contest_resolved_at = timezone.now()
    guarantee.contest_resolution = (resolution or '').strip()

    if uphold:
        guarantee.contest_status = Guarantee.ContestStatus.UPHELD
        amount = release_amount
        if amount is None:
            amount = guarantee.amount_forfeited or guarantee.amount_held or guarantee.amount
        mark_guarantee_released(
            guarantee.mission,
            forfeited=Decimal('0'),
            reason=resolution or 'Contestation acceptée — restitution ordonnée',
        )
        guarantee.refresh_from_db()
        guarantee.contest_status = Guarantee.ContestStatus.UPHELD
        guarantee.contest_resolution = (resolution or '').strip()
        guarantee.contest_resolved_by = admin
        guarantee.contest_resolved_at = timezone.now()
        guarantee.save()
    else:
        guarantee.contest_status = Guarantee.ContestStatus.REJECTED
        # Revenir à l'état de retenue si applicable
        if guarantee.amount_forfeited and guarantee.amount_forfeited > 0:
            if guarantee.amount_released and guarantee.amount_released > 0:
                guarantee.status = Guarantee.Status.PARTIAL_RELEASE
            else:
                guarantee.status = Guarantee.Status.FORFEITED
        elif guarantee.amount_held and guarantee.amount_held > 0:
            guarantee.status = Guarantee.Status.HELD
        else:
            guarantee.status = Guarantee.Status.RELEASED
        guarantee.save()
    return guarantee
