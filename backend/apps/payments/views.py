"""
Kliq Payment Views
"""

import json
import logging

from rest_framework.exceptions import MethodNotAllowed
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from django.utils import timezone

from .models import Payment, PaymentRefund, UserPaymentMethod
from .serializers import (
    PaymentSerializer, PaymentCreateSerializer,
    PaymentRefundSerializer,
    UserPaymentMethodSerializer
)
from .mobile_money import MobileMoneyService, MobileMoneyError
from apps.users.roles import get_effective_role

logger = logging.getLogger(__name__)


class PaymentViewSet(viewsets.ModelViewSet):
    """ViewSet pour les paiements"""
    serializer_class = PaymentSerializer
    permission_classes = [IsAuthenticated]
    http_method_names = ['get', 'post', 'head', 'options']

    def get_queryset(self):
        user = self.request.user
        role = get_effective_role(user)
        if role == 'provider':
            return Payment.objects.filter(mission__provider=user).select_related('mission')
        return Payment.objects.filter(client=user).select_related('mission')

    def get_serializer_class(self):
        if self.action == 'create':
            return PaymentCreateSerializer
        return PaymentSerializer

    def create(self, request, *args, **kwargs):
        # Un paiement naît avec sa mission ; POST ne sert qu'aux actions ci-dessous.
        raise MethodNotAllowed('POST')

    @action(detail=True, methods=['post'])
    def confirm_payment(self, request, pk=None):
        """Confirme un paiement Mobile Money et finance la mission (escrow)."""
        payment = self.get_object()

        if payment.client != request.user and not request.user.is_staff:
            return Response({'detail': 'Non autorisé'}, status=status.HTTP_403_FORBIDDEN)

        if payment.status == Payment.Status.PROCESSING:
            # Paiement déjà envoyé au téléphone : on renvoie son état plutôt qu'une erreur.
            return self._status_response(payment, sync=True)

        if payment.status == Payment.Status.FAILED and MobileMoneyService.uses_jemenipay():
            # Nouvel essai après un refus ou une expiration sur le téléphone.
            payment.status = Payment.Status.PENDING
            payment.save(update_fields=['status'])

        if payment.status != Payment.Status.PENDING:
            return Response(
                {'detail': 'Ce paiement ne peut pas être confirmé.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        from apps.missions.category_rules import missing_required_media
        missing_media = missing_required_media(payment.mission)
        if missing_media:
            return Response(
                {
                    'detail': (
                        'Ajoutez les fichiers obligatoires avant de payer : '
                        + ', '.join(missing_media)
                    ),
                    'missing_media': missing_media,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        otp = request.data.get('otp') or request.data.get('pin')

        try:
            result = MobileMoneyService.process_payment(payment, otp=otp)
        except MobileMoneyError as exc:
            payment.status = Payment.Status.FAILED
            payment.error_message = str(exc)
            payment.save(update_fields=['status', 'error_message'])
            return Response(
                {'detail': str(exc), 'code': exc.code},
                status=status.HTTP_400_BAD_REQUEST
            )

        payment.refresh_from_db()
        if result.get('pending'):
            return Response({
                'pending': True,
                'payment_status': payment.status,
                'detail': result.get('message'),
                'transaction_id': result.get('transaction_id'),
                'checkout_url': result.get('checkout_url', ''),
                'mission_id': str(payment.mission_id),
                'mission_status': payment.mission.status,
                'sandbox': result.get('sandbox', False),
            }, status=status.HTTP_202_ACCEPTED)
        return Response({
            'pending': False,
            'payment_status': payment.status,
            'detail': result.get('message', 'Paiement confirmé et fonds bloqués en escrow.'),
            'transaction_id': result.get('transaction_id'),
            'escrow_tx_hash': payment.escrow_tx_hash,
            'mission_id': str(payment.mission_id),
            'mission_status': payment.mission.status,
            'sandbox': result.get('sandbox', False),
        })

    @action(detail=True, methods=['get'], url_path='status')
    def payment_status(self, request, pk=None):
        """État du paiement ; interroge Jɛmɛnipay tant qu'il est en cours (le webhook peut tarder)."""
        payment = self.get_object()
        return self._status_response(payment, sync=True)

    def _status_response(self, payment, sync: bool = False):
        if sync:
            MobileMoneyService.sync_payment(payment)
            payment.refresh_from_db()
        messages = {
            Payment.Status.PROCESSING: 'En attente de validation sur le téléphone.',
            Payment.Status.COMPLETED: 'Paiement confirmé : fonds bloqués en escrow, mission publiée.',
            Payment.Status.FAILED: payment.error_message or 'Paiement refusé ou annulé.',
        }
        return Response({
            'pending': payment.status == Payment.Status.PROCESSING,
            'payment_status': payment.status,
            'detail': messages.get(payment.status, ''),
            'transaction_id': payment.external_transaction_id,
            'checkout_url': ((payment.metadata or {}).get('jemenipay_initiation') or {}).get('checkout_url', '')
            if payment.status == Payment.Status.PROCESSING else '',
            'mission_id': str(payment.mission_id),
            'mission_status': payment.mission.status,
        })

    @action(detail=True, methods=['post'])
    def request_refund(self, request, pk=None):
        payment = self.get_object()

        if payment.client != request.user:
            return Response(
                {'detail': 'Seul le client peut demander un remboursement.'},
                status=status.HTTP_403_FORBIDDEN
            )

        if payment.mission.status not in ['pending', 'funded']:
            return Response(
                {'detail': 'Cette mission ne peut pas être remboursée.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        reason = request.data.get('reason', 'other')
        reason_details = request.data.get('reason_details', '')

        refund = PaymentRefund.objects.create(
            payment=payment,
            amount=payment.escrow_amount,
            reason=reason,
            reason_details=reason_details
        )

        return Response({
            'detail': 'Demande de remboursement créée.',
            'refund_id': str(refund.id)
        })


class PaymentRefundViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = PaymentRefundSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        role = get_effective_role(user)
        if role == 'provider':
            return PaymentRefund.objects.filter(payment__mission__provider=user)
        return PaymentRefund.objects.filter(payment__client=user)


class UserPaymentMethodViewSet(viewsets.ModelViewSet):
    serializer_class = UserPaymentMethodSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return UserPaymentMethod.objects.filter(
            user=self.request.user,
            is_active=True
        )

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    @action(detail=True, methods=['post'])
    def set_default(self, request, pk=None):
        payment_method = self.get_object()
        UserPaymentMethod.objects.filter(
            user=request.user,
            is_default=True
        ).update(is_default=False)
        payment_method.is_default = True
        payment_method.save()
        return Response({'detail': 'Méthode de paiement définie par défaut.'})

    @action(detail=True, methods=['post'])
    def verify(self, request, pk=None):
        payment_method = self.get_object()
        payment_method.is_verified = True
        payment_method.save()
        return Response({'detail': 'Méthode de paiement vérifiée.'})


class JemenipayWebhookView(APIView):
    """
    Webhook Jɛmɛnipay (payment.success / payment.failed).
    La signature X-Jemeni-Signature (HMAC-SHA512 du corps) est vérifiée, puis l'état est
    relu auprès de Jɛmɛnipay avant de toucher à l'escrow.
    """
    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        from . import jemenipay
        from .deposit_funding import apply_deposit_gateway_state
        from apps.users.models import WalletTransaction

        raw = request.body
        signature = request.headers.get('X-Jemeni-Signature', '')
        if not jemenipay.verify_webhook_signature(raw, signature):
            logger.warning('Webhook Jɛmɛnipay rejeté : signature invalide')
            return Response({'detail': 'Signature invalide'}, status=status.HTTP_401_UNAUTHORIZED)

        try:
            event = json.loads(raw.decode('utf-8') or '{}')
        except ValueError:
            return Response({'detail': 'JSON invalide'}, status=status.HTTP_400_BAD_REQUEST)

        data = event.get('data') or {}
        tx_id = data.get('transaction_id') or data.get('id') or ''
        if not tx_id:
            return Response({'detail': 'ignored'})

        # On ne se fie pas au seul webhook : on relit la transaction chez Jɛmɛnipay.
        try:
            confirmed = jemenipay.JemenipayClient().get_payment(tx_id)
        except jemenipay.JemenipayError as exc:
            logger.error('Webhook Jɛmɛnipay %s : relecture impossible (%s)', tx_id, exc)
            return Response({'detail': 'retry'}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        confirmed = {**confirmed, 'webhook_event': event.get('event')}

        payment = Payment.objects.filter(external_transaction_id=tx_id).first()
        if payment:
            MobileMoneyService.apply_gateway_state(payment, confirmed)
            return Response({'detail': 'ok'})

        wallet_tx = WalletTransaction.objects.filter(mobile_money_reference=tx_id).first()
        if wallet_tx:
            apply_deposit_gateway_state(wallet_tx, confirmed)
            return Response({'detail': 'ok'})

        from apps.subscriptions.models import Purchase
        purchase = Purchase.objects.filter(external_reference=tx_id).first()
        if purchase:
            from apps.subscriptions.services import apply_gateway_state
            apply_gateway_state(purchase, confirmed)
            return Response({'detail': 'ok'})

        logger.warning('Webhook Jɛmɛnipay pour une transaction inconnue : %s', tx_id)
        return Response({'detail': 'unknown transaction'})
