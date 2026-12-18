"""Alimentation du solde caution via Mobile Money (prestataire / entreprise)."""
from decimal import Decimal, InvalidOperation
from typing import Optional

from django.utils import timezone

from apps.payments.mobile_money import MobileMoneyError, MobileMoneyService
from apps.payments.models import UserPaymentMethod
from apps.users.models import WalletTransaction


def resolve_mobile_money_details(user, data: dict) -> tuple[str, str]:
    phone = (data.get('phone_number') or '').strip()
    operator = (data.get('operator') or '').strip()
    if phone and operator:
        return phone, operator

    default_pm = (
        UserPaymentMethod.objects.filter(
            user=user,
            is_active=True,
            type=UserPaymentMethod.Type.MOBILE_MONEY,
        )
        .order_by('-is_default', '-created_at')
        .first()
    )
    if default_pm:
        phone = phone or (default_pm.phone_number or '')
        operator = operator or (default_pm.operator or '')
    return phone, operator


def fund_deposit_balance(user, data: dict) -> dict:
    """
    Débite Mobile Money et crédite deposit_balance (prestataire ou entreprise).
    data: amount, phone_number?, operator?, otp?
    """
    try:
        amount = Decimal(str(data.get('amount', 0)))
    except (InvalidOperation, TypeError) as exc:
        raise MobileMoneyError('Montant invalide', 'invalid_amount') from exc

    if amount < 1000:
        raise MobileMoneyError('Montant minimum : 1 000 FCFA', 'amount_too_low')

    phone, operator = resolve_mobile_money_details(user, data)
    if not phone:
        raise MobileMoneyError(
            'Numéro Mobile Money requis. Enregistrez une méthode de paiement ou saisissez votre numéro.',
            'payment_method_required',
        )
    if not operator:
        raise MobileMoneyError(
            'Opérateur Mobile Money requis (orange ou moov).',
            'operator_required',
        )

    user_type = getattr(user, 'user_type', '')
    if user_type == 'enterprise':
        profile = user.enterprise_profile
        profile_label = 'entreprise'
    elif user_type == 'provider':
        profile = user.provider_profile
        profile_label = 'prestataire'
    else:
        raise MobileMoneyError(
            'Réservé aux prestataires et entreprises',
            'forbidden',
        )

    otp = data.get('otp') or data.get('pin')
    result = MobileMoneyService.charge_deposit(
        amount=amount,
        phone_number=phone,
        operator=operator,
        otp=otp,
        reference=f'deposit-{user.id}',
    )

    tx_id = result.get('transaction_id', '')

    if result.get('pending'):
        # Jɛmɛnipay : le solde n'est crédité qu'après validation sur le téléphone.
        wallet_tx = WalletTransaction.objects.create(
            user=user,
            transaction_type=WalletTransaction.TransactionType.DEPOSIT,
            amount=amount,
            currency='XOF',
            status=WalletTransaction.Status.PENDING,
            mobile_money_provider=operator,
            mobile_money_reference=tx_id,
            description=f'Alimentation caution {profile_label}',
            metadata={
                'sandbox': result.get('sandbox', False),
                'fund_type': 'deposit_balance',
                'phone_number': phone,
                'gateway': 'jemenipay',
            },
        )
        return {
            'pending': True,
            'wallet_transaction_id': str(wallet_tx.id),
            'deposit_balance': float(profile.deposit_balance),
            'deposit_locked': float(profile.deposit_locked),
            'transaction_id': tx_id,
            'checkout_url': result.get('checkout_url', ''),
            'message': result.get('message'),
            'sandbox': result.get('sandbox', False),
        }

    profile.deposit_balance += amount
    profile.save(update_fields=['deposit_balance'])

    WalletTransaction.objects.create(
        user=user,
        transaction_type=WalletTransaction.TransactionType.DEPOSIT,
        amount=amount,
        currency='XOF',
        status=WalletTransaction.Status.COMPLETED,
        blockchain_tx_hash=(tx_id or '')[:66] or None,
        mobile_money_provider=operator,
        mobile_money_reference=tx_id,
        description=f'Alimentation caution {profile_label}',
        metadata={
            'sandbox': result.get('sandbox', False),
            'fund_type': 'deposit_balance',
            'phone_number': phone,
        },
        completed_at=timezone.now(),
    )

    return {
        'deposit_balance': float(profile.deposit_balance),
        'deposit_locked': float(profile.deposit_locked),
        'transaction_id': tx_id,
        'message': result.get('message')
        or f'{amount} FCFA débités depuis votre compte Mobile Money',
        'sandbox': result.get('sandbox', False),
    }


def _profile_for(user):
    if getattr(user, 'user_type', '') == 'enterprise':
        return user.enterprise_profile
    return user.provider_profile


def finalize_deposit_funding(wallet_tx, gateway_data: Optional[dict] = None) -> bool:
    """Crédite le solde caution une fois le paiement Jɛmɛnipay confirmé (idempotent)."""
    from django.db import transaction

    with transaction.atomic():
        locked = WalletTransaction.objects.select_for_update().select_related('user').get(pk=wallet_tx.pk)
        if locked.status != WalletTransaction.Status.PENDING:
            return False
        profile = _profile_for(locked.user)
        profile = type(profile).objects.select_for_update().get(pk=profile.pk)
        profile.deposit_balance += locked.amount
        profile.save(update_fields=['deposit_balance'])
        locked.status = WalletTransaction.Status.COMPLETED
        locked.completed_at = timezone.now()
        if gateway_data:
            locked.metadata = {**(locked.metadata or {}), 'gateway_confirmation': gateway_data}
        locked.save(update_fields=['status', 'completed_at', 'metadata'])
    return True


def fail_deposit_funding(wallet_tx, gateway_data: Optional[dict] = None) -> bool:
    if wallet_tx.status != WalletTransaction.Status.PENDING:
        return False
    wallet_tx.status = WalletTransaction.Status.FAILED
    if gateway_data:
        wallet_tx.metadata = {**(wallet_tx.metadata or {}), 'gateway_failure': gateway_data}
    wallet_tx.save(update_fields=['status', 'metadata'])
    return True


def apply_deposit_gateway_state(wallet_tx, data: dict) -> None:
    from apps.payments import jemenipay

    outcome = jemenipay.map_state(data.get('state'))
    if outcome == 'completed':
        finalize_deposit_funding(wallet_tx, data)
    elif outcome == 'failed':
        fail_deposit_funding(wallet_tx, data)


def sync_deposit_funding(wallet_tx) -> str:
    from apps.payments import jemenipay

    if wallet_tx.status != WalletTransaction.Status.PENDING or not wallet_tx.mobile_money_reference:
        return wallet_tx.status
    try:
        data = jemenipay.JemenipayClient().get_payment(wallet_tx.mobile_money_reference)
    except jemenipay.JemenipayError:
        return wallet_tx.status
    apply_deposit_gateway_state(wallet_tx, data)
    wallet_tx.refresh_from_db()
    return wallet_tx.status
