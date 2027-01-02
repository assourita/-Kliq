"""
Intégration Mobile Money — Mali (Orange Money, Moov Money).
Mode sandbox par défaut ; brancher les APIs réelles via les variables d'environnement.
"""
import logging
import os
import uuid
from decimal import Decimal
from typing import Optional

import requests
from django.conf import settings
from django.db import transaction
from django.utils import timezone

from . import jemenipay

logger = logging.getLogger(__name__)


class MobileMoneyError(Exception):
    def __init__(self, message: str, code: str = 'payment_failed'):
        self.code = code
        super().__init__(message)


def ensure_simulation_allowed() -> None:
    """Sans clé de paiement, on refuse au lieu de valider un paiement qui n'a pas eu lieu."""
    if not getattr(settings, 'ALLOW_SIMULATED_PAYMENTS', False):
        logger.error('Paiement refusé : aucune passerelle configurée (clés Jɛmɛnipay absentes).')
        raise MobileMoneyError(
            'Le paiement est momentanément indisponible. Réessayez plus tard.', 'payment_unavailable',
        )


class BaseMobileMoneyProvider:
    operator_id: str = ''
    operator_name: str = ''

    def initiate_payment(self, payment, otp: Optional[str] = None) -> dict:
        raise NotImplementedError


class OrangeMoneyMali(BaseMobileMoneyProvider):
    operator_id = 'orange'
    operator_name = 'Orange Money Mali'

    def initiate_payment(self, payment, otp: Optional[str] = None) -> dict:
        cfg = getattr(settings, 'MOBILE_MONEY_CONFIG', {})
        api_key = cfg.get('ORANGE_MONEY_API_KEY', '')
        merchant_id = cfg.get('ORANGE_MONEY_MERCHANT_ID', '')
        sandbox = cfg.get('SANDBOX', True)

        if sandbox or not api_key:
            return self._sandbox_payment(payment, otp)

        # Production — API Orange Money Mali (Omci)
        base_url = cfg.get('ORANGE_MONEY_API_URL', 'https://api.orange.com/orange-money-webpay/ml/v1')
        payload = {
            'merchant_key': merchant_id,
            'currency': payment.currency,
            'order_id': str(payment.id),
            'amount': str(int(payment.amount)),
            'return_url': cfg.get('PAYMENT_RETURN_URL', ''),
            'cancel_url': cfg.get('PAYMENT_CANCEL_URL', ''),
            'notif_url': cfg.get('PAYMENT_WEBHOOK_URL', ''),
            'lang': 'fr',
            'reference': f'Kliq-{payment.mission_id}',
        }
        try:
            resp = requests.post(
                f'{base_url}/webpayment',
                json=payload,
                headers={'Authorization': f'Bearer {api_key}', 'Content-Type': 'application/json'},
                timeout=30,
            )
            resp.raise_for_status()
            data = resp.json()
            return {
                'success': True,
                'transaction_id': data.get('pay_token') or data.get('transaction_id', ''),
                'payment_url': data.get('payment_url'),
                'message': 'Paiement Orange Money initié',
                'sandbox': False,
            }
        except requests.RequestException as exc:
            logger.error('Orange Money API error: %s', exc)
            raise MobileMoneyError('Échec Orange Money Mali', 'orange_api_error') from exc

    def _sandbox_payment(self, payment, otp: Optional[str]) -> dict:
        ensure_simulation_allowed()
        if otp and otp not in ('1234', '0000', '1111'):
            raise MobileMoneyError(
                'Code OTP invalide. En mode test, utilisez 1234.',
                'invalid_otp'
            )
        tx_id = f'OM-SBX-{uuid.uuid4().hex[:12].upper()}'
        return {
            'success': True,
            'transaction_id': tx_id,
            'message': f'[Sandbox] Paiement Orange Money {payment.amount} {payment.currency} confirmé',
            'sandbox': True,
        }


class MoovMoneyMali(BaseMobileMoneyProvider):
    operator_id = 'moov'
    operator_name = 'Moov Money Mali'

    def initiate_payment(self, payment, otp: Optional[str] = None) -> dict:
        cfg = getattr(settings, 'MOBILE_MONEY_CONFIG', {})
        api_key = cfg.get('MOOV_MONEY_API_KEY', '')
        sandbox = cfg.get('SANDBOX', True)

        if sandbox or not api_key:
            return self._sandbox_payment(payment, otp)

        base_url = cfg.get('MOOV_MONEY_API_URL', 'https://api.moov-africa.ml/payment/v1')
        payload = {
            'amount': str(int(payment.amount)),
            'currency': payment.currency,
            'phone': payment.phone_number,
            'reference': str(payment.id),
            'description': f'Kliq mission {payment.mission_id}',
        }
        try:
            resp = requests.post(
                f'{base_url}/charge',
                json=payload,
                headers={'X-API-Key': api_key, 'Content-Type': 'application/json'},
                timeout=30,
            )
            resp.raise_for_status()
            data = resp.json()
            return {
                'success': True,
                'transaction_id': data.get('transaction_id', ''),
                'message': 'Paiement Moov Money initié',
                'sandbox': False,
            }
        except requests.RequestException as exc:
            logger.error('Moov Money API error: %s', exc)
            raise MobileMoneyError('Échec Moov Money Mali', 'moov_api_error') from exc

    def _sandbox_payment(self, payment, otp: Optional[str]) -> dict:
        ensure_simulation_allowed()
        if otp and otp not in ('1234', '0000', '1111'):
            raise MobileMoneyError(
                'Code OTP invalide. En mode test, utilisez 1234.',
                'invalid_otp'
            )
        tx_id = f'MV-SBX-{uuid.uuid4().hex[:12].upper()}'
        return {
            'success': True,
            'transaction_id': tx_id,
            'message': f'[Sandbox] Paiement Moov Money {payment.amount} {payment.currency} confirmé',
            'sandbox': True,
        }


PROVIDERS = {
    'orange': OrangeMoneyMali(),
    'moov': MoovMoneyMali(),
}


class MobileMoneyService:
    """Orchestre les paiements Mobile Money UEMOA."""

    @staticmethod
    def get_provider(operator: str) -> BaseMobileMoneyProvider:
        provider = PROVIDERS.get(operator)
        if not provider:
            raise MobileMoneyError(
                f'Opérateur « {operator} » non supporté pour le Mali. Utilisez orange ou moov.',
                'unsupported_operator'
            )
        return provider

    @staticmethod
    def uses_jemenipay() -> bool:
        return jemenipay.is_enabled()

    @staticmethod
    def _jemenipay_phone(phone_number: str) -> str:
        """En sandbox, Jɛmɛnipay n'accepte que son numéro de test."""
        cfg = jemenipay.get_config()
        if jemenipay.is_sandbox() and cfg.get('SANDBOX_PHONE'):
            return cfg['SANDBOX_PHONE']
        return phone_number

    @classmethod
    def _jemenipay_collect(cls, *, amount, phone_number: str, reference: str, metadata: dict,
                           description: str = '') -> dict:
        """
        Démarre un paiement Jɛmɛnipay.
        Par défaut « checkout » : page hébergée où le client choisit Orange/Moov et valide.
        Le mode « direct » (push sur le téléphone) exige que le payeur ait un compte Jɛmɛnipay.
        """
        cfg = getattr(settings, 'MOBILE_MONEY_CONFIG', {})
        client = jemenipay.JemenipayClient()
        flow = (jemenipay.get_config().get('FLOW') or 'checkout').lower()
        try:
            if flow == 'direct':
                data = client.create_payment(
                    amount=amount,
                    phone=cls._jemenipay_phone(phone_number),
                    reference=reference,
                    return_url=cfg.get('PAYMENT_RETURN_URL', ''),
                    metadata=metadata,
                )
                tx = data
                checkout_url = ''
            else:
                data = client.create_checkout(
                    amount=amount,
                    reference=reference,
                    description=description or 'Paiement Kliq',
                    return_url=cfg.get('PAYMENT_RETURN_URL', ''),
                    metadata=metadata,
                )
                tx = data.get('transaction') or {}
                checkout_url = data.get('checkout_url', '')
        except jemenipay.JemenipayError as exc:
            raise MobileMoneyError(str(exc), exc.code) from exc
        tx_id = tx.get('id') or ''
        if not tx_id:
            raise MobileMoneyError('Réponse Jɛmɛnipay sans identifiant de transaction', 'jemenipay_invalid_response')
        return {
            'success': True,
            'pending': True,
            'gateway': 'jemenipay',
            'transaction_id': tx_id,
            'checkout_url': checkout_url,
            'expires_at': data.get('expires_at', ''),
            'payment_reference': tx.get('reference') or (tx.get('payment') or {}).get('payment_reference', ''),
            'state': tx.get('state'),
            'message': (
                'Finalisez le paiement sur la page Jɛmɛnipay (Orange Money ou Moov Money).'
                if checkout_url else
                'Validez le paiement sur votre téléphone (Orange Money ou Moov Money).'
            ),
            'sandbox': jemenipay.is_sandbox(),
        }

    @classmethod
    def charge_deposit(
        cls,
        *,
        amount,
        phone_number: str,
        operator: str,
        otp: Optional[str] = None,
        reference: str = '',
    ) -> dict:
        """Débite un compte Mobile Money pour alimenter le solde caution."""
        from types import SimpleNamespace

        payment = SimpleNamespace(
            id=uuid.uuid4(),
            amount=amount,
            currency='XOF',
            phone_number=phone_number,
            operator=operator,
            mission_id=reference or 'deposit-fund',
            payment_method='mobile_money',
        )
        if cls.uses_jemenipay():
            return cls._jemenipay_collect(
                amount=amount,
                phone_number=phone_number,
                reference=f'BT-{payment.mission_id}-{payment.id.hex[:8]}',
                metadata={'kind': 'deposit_funding', 'reference': str(payment.mission_id)},
                description='Alimentation de la caution Kliq',
            )
        provider = cls.get_provider(operator)
        return provider.initiate_payment(payment, otp=otp)

    @classmethod
    def collect_platform_fee(
        cls,
        *,
        amount,
        phone_number: str,
        operator: str,
        otp: Optional[str] = None,
        reference: str,
        description: str,
        kind: str,
    ) -> dict:
        """Encaisse un montant pour Kliq (abonnement, mise en avant) : aucun reversement."""
        from types import SimpleNamespace

        payment = SimpleNamespace(
            id=uuid.uuid4(),
            amount=amount,
            currency='XOF',
            phone_number=phone_number,
            operator=operator,
            mission_id=reference,
            payment_method='mobile_money',
        )
        if cls.uses_jemenipay():
            return cls._jemenipay_collect(
                amount=amount,
                phone_number=phone_number,
                reference=f'BT-{reference}-{payment.id.hex[:8]}',
                metadata={'kind': kind, 'reference': reference},
                description=description,
            )
        provider = cls.get_provider(operator)
        return provider.initiate_payment(payment, otp=otp)

    @classmethod
    def process_payment(cls, payment, otp: Optional[str] = None) -> dict:
        if payment.payment_method != payment.PaymentMethod.MOBILE_MONEY:
            raise MobileMoneyError('Méthode de paiement non Mobile Money')

        if not payment.phone_number:
            raise MobileMoneyError('Numéro Mobile Money requis')
        if not payment.operator:
            raise MobileMoneyError('Opérateur Mobile Money requis (orange ou moov)')

        if cls.uses_jemenipay():
            # Paiement réel (ou sandbox Jɛmɛnipay) : asynchrone, confirmé par webhook ou par sync_payment().
            result = cls._jemenipay_collect(
                amount=payment.amount,
                phone_number=payment.phone_number,
                reference=f'BT-{payment.id}',
                metadata={'kind': 'mission_payment', 'payment_id': str(payment.id), 'mission_id': str(payment.mission_id)},
                description=f'Mission Kliq : {payment.mission.title}'[:255],
            )
            payment.external_transaction_id = result['transaction_id']
            payment.external_reference = f'BT-{payment.id}'
            payment.status = payment.Status.PROCESSING
            payment.processed_at = timezone.now()
            payment.error_message = ''
            payment.metadata = {
                **(payment.metadata or {}),
                'gateway': 'jemenipay',
                'jemenipay_initiation': result,
            }
            payment.save()
            return result

        provider = cls.get_provider(payment.operator)
        result = provider.initiate_payment(payment, otp=otp)
        payment.external_reference = f'BT-{payment.id}'
        payment.metadata = {
            **(payment.metadata or {}),
            'mobile_money_result': result,
            'operator_name': provider.operator_name,
        }
        payment.save(update_fields=['external_reference', 'metadata'])
        cls.finalize_payment(payment, result.get('transaction_id', ''))
        return result

    @classmethod
    def finalize_payment(cls, payment, transaction_id: str = '', gateway_data: Optional[dict] = None) -> bool:
        """
        Marque le paiement comme réussi et finance la mission (escrow).
        Idempotent : un webhook rejoué ou un double polling ne finance qu'une fois.
        Retourne True si le paiement vient d'être finalisé.
        """
        from apps.payments.models import Payment

        with transaction.atomic():
            locked = Payment.objects.select_for_update().select_related('mission', 'client').get(pk=payment.pk)
            if locked.status == Payment.Status.COMPLETED:
                return False
            if locked.status not in (Payment.Status.PENDING, Payment.Status.PROCESSING):
                logger.warning('Paiement %s finalisé alors qu\'il est %s : ignoré', locked.pk, locked.status)
                return False

            tx_id = transaction_id or locked.external_transaction_id
            now = timezone.now()
            locked.external_transaction_id = tx_id
            locked.status = Payment.Status.COMPLETED
            locked.processed_at = locked.processed_at or now
            locked.completed_at = now
            locked.error_message = ''
            if gateway_data:
                locked.metadata = {**(locked.metadata or {}), 'gateway_confirmation': gateway_data}
            locked.save()

            mission = locked.mission
            mission.status = mission.Status.FUNDED
            mission.escrow_tx_hash = (tx_id or '')[:66]
            mission.save(update_fields=['status', 'escrow_tx_hash', 'updated_at'])

            from apps.escrow.services import escrow_service
            escrow_service.confirm_escrow_deposit(mission, tx_hash=tx_id)

        direct = (locked.metadata or {}).get('direct_assignment') or {}
        if direct.get('provider_id') or direct.get('enterprise_id'):
            try:
                from apps.missions.services import solicit_preferred_target
                mission.refresh_from_db()
                solicit_preferred_target(
                    mission,
                    provider_id=direct.get('provider_id'),
                    enterprise_id=direct.get('enterprise_id'),
                )
            except Exception:
                logger.exception('Attribution directe impossible (mission %s)', mission.pk)

        try:
            from apps.notifications.services import notify_mission_event
            notify_mission_event(
                mission, 'accepted', locked.client,
                'Mission financée',
                f'Votre paiement de {locked.amount} {locked.currency} est confirmé. La mission est publiée.'
            )
        except Exception:
            logger.exception('Notification de paiement impossible (paiement %s)', locked.pk)

        payment.refresh_from_db()
        return True

    @classmethod
    def fail_payment(cls, payment, reason: str = 'Paiement refusé ou annulé', gateway_data: Optional[dict] = None) -> bool:
        from apps.payments.models import Payment

        with transaction.atomic():
            locked = Payment.objects.select_for_update().get(pk=payment.pk)
            if locked.status not in (Payment.Status.PENDING, Payment.Status.PROCESSING):
                return False
            locked.status = Payment.Status.FAILED
            locked.error_message = reason
            if gateway_data:
                locked.metadata = {**(locked.metadata or {}), 'gateway_failure': gateway_data}
            locked.save(update_fields=['status', 'error_message', 'metadata'])
        payment.refresh_from_db()
        return True

    @classmethod
    def sync_payment(cls, payment) -> str:
        """Interroge Jɛmɛnipay et applique le résultat. Retourne le statut interne du paiement."""
        if payment.status != payment.Status.PROCESSING or not payment.external_transaction_id:
            return payment.status
        if (payment.metadata or {}).get('gateway') != 'jemenipay':
            return payment.status
        try:
            data = jemenipay.JemenipayClient().get_payment(payment.external_transaction_id)
        except jemenipay.JemenipayError as exc:
            logger.warning('Statut Jɛmɛnipay indisponible pour %s : %s', payment.pk, exc)
            return payment.status
        cls.apply_gateway_state(payment, data)
        payment.refresh_from_db()
        return payment.status

    @classmethod
    def apply_gateway_state(cls, payment, data: dict) -> None:
        outcome = jemenipay.map_state(data.get('state'))
        if outcome == 'completed':
            cls.finalize_payment(payment, data.get('id') or payment.external_transaction_id, gateway_data=data)
        elif outcome == 'failed':
            cls.fail_payment(payment, 'Paiement refusé ou annulé sur le téléphone.', gateway_data=data)

    @classmethod
    def release_to_provider(cls, payment) -> dict:
        """Libère les fonds au prestataire (ou compte entreprise) après validation mission."""
        from apps.missions.executor_helpers import payout_recipient_user

        mission = payment.mission
        provider = payout_recipient_user(mission)
        if not provider:
            raise MobileMoneyError('Aucun destinataire de paiement')

        amount = payment.provider_amount or (payment.amount * Decimal('0.95'))
        tx_id = f'PAYOUT-{uuid.uuid4().hex[:12].upper()}'

        payment.metadata = {
            **(payment.metadata or {}),
            'provider_payout': {
                'transaction_id': tx_id,
                'amount': str(amount),
                'provider_id': str(provider.id),
                'enterprise_id': str(mission.assigned_enterprise_id) if mission.assigned_enterprise_id else None,
                'released_at': timezone.now().isoformat(),
            },
        }
        payment.save(update_fields=['metadata'])

        from apps.notifications.services import notify_mission_event
        notify_mission_event(
            mission, 'completed', provider,
            'Paiement reçu',
            f'Vous avez reçu {amount} {payment.currency} pour la mission « {mission.title} »'
        )

        return {'transaction_id': tx_id, 'amount': str(amount), 'sandbox': True}

    @classmethod
    def refund_to_client(cls, payment, reason: str = '') -> dict:
        """Rembourse le client (annulation ou expiration de mission)."""
        if payment.status == payment.Status.REFUNDED:
            return {
                'transaction_id': payment.metadata.get('client_refund', {}).get('transaction_id', ''),
                'amount': str(payment.escrow_amount or payment.amount),
                'sandbox': True,
                'already_refunded': True,
            }

        amount = payment.escrow_amount or payment.amount
        tx_id = f'REFUND-{uuid.uuid4().hex[:12].upper()}'

        payment.metadata = {
            **(payment.metadata or {}),
            'client_refund': {
                'transaction_id': tx_id,
                'amount': str(amount),
                'reason': reason,
                'refunded_at': timezone.now().isoformat(),
            },
        }
        payment.save(update_fields=['metadata'])

        from apps.notifications.services import notify_mission_event
        try:
            notify_mission_event(
                payment.mission,
                'cancelled',
                payment.client,
                'Remboursement reçu',
                f'Vous avez été remboursé de {amount} {payment.currency} pour « {payment.mission.title} ».',
            )
        except Exception:
            # L'argent est rendu : une notification en échec ne doit pas annuler le remboursement
            logger.exception('Notification de remboursement impossible (paiement %s)', payment.id)

        return {'transaction_id': tx_id, 'amount': str(amount), 'sandbox': True}
