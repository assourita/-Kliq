from decimal import Decimal

from django.db.models import Q
from django.utils import timezone
from rest_framework import viewsets, status as http_status
from rest_framework.decorators import api_view, permission_classes, action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.missions.models import Mission, Category
from apps.users.permissions import HasKycPlatformAccess
from apps.users.models import User

from .models import Guarantee, LedgerEntry
from .serializers import GuaranteeSerializer, LedgerEntrySerializer
from .services import (
    build_finance_summary,
    compute_commission,
    evaluate_guarantee_from_rule,
    sync_mission_guarantee,
    contest_guarantee,
    resolve_guarantee_contest,
    FinanceError,
)


class GuaranteeViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsAuthenticated, HasKycPlatformAccess]
    serializer_class = GuaranteeSerializer

    def get_queryset(self):
        user = self.request.user
        qs = Guarantee.objects.select_related('mission', 'provider')
        contest = self.request.query_params.get('contest_status')
        if contest:
            qs = qs.filter(contest_status=contest)
        status_filter = self.request.query_params.get('status')
        if status_filter:
            qs = qs.filter(status=status_filter)
        if user.is_staff or getattr(user, 'user_type', '') == 'admin':
            return qs
        return qs.filter(Q(provider=user) | Q(mission__client=user))

    @action(detail=True, methods=['post'], url_path='contest')
    def contest(self, request, pk=None):
        guarantee = self.get_object()
        try:
            guarantee = contest_guarantee(
                guarantee=guarantee,
                actor=request.user,
                reason=request.data.get('reason', ''),
            )
        except FinanceError as exc:
            return Response({'detail': exc.message, 'code': exc.code}, status=http_status.HTTP_400_BAD_REQUEST)
        return Response(GuaranteeSerializer(guarantee).data)

    @action(detail=True, methods=['post'], url_path='resolve-contest')
    def resolve_contest(self, request, pk=None):
        guarantee = self.get_object()
        uphold = bool(request.data.get('uphold', False))
        try:
            guarantee = resolve_guarantee_contest(
                guarantee=guarantee,
                admin=request.user,
                uphold=uphold,
                resolution=request.data.get('resolution', ''),
            )
        except FinanceError as exc:
            return Response({'detail': exc.message, 'code': exc.code}, status=http_status.HTTP_400_BAD_REQUEST)
        return Response(GuaranteeSerializer(guarantee).data)


class LedgerViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsAuthenticated, HasKycPlatformAccess]
    serializer_class = LedgerEntrySerializer

    def get_queryset(self):
        user = self.request.user
        qs = LedgerEntry.objects.select_related('mission', 'user')
        mission_id = self.request.query_params.get('mission')
        if mission_id:
            qs = qs.filter(mission_id=mission_id)
        if user.is_staff or getattr(user, 'user_type', '') == 'admin':
            return qs
        return qs.filter(Q(user=user) | Q(mission__client=user) | Q(mission__provider=user))


@api_view(['GET'])
@permission_classes([IsAuthenticated, HasKycPlatformAccess])
def mission_finance_summary(request, mission_id):
    try:
        mission = Mission.objects.select_related('category', 'provider', 'client').get(pk=mission_id)
    except Mission.DoesNotExist:
        return Response({'detail': 'Mission introuvable.'}, status=404)

    user = request.user
    allowed = (
        user.is_staff
        or getattr(user, 'user_type', '') == 'admin'
        or user.id in (mission.client_id, mission.provider_id)
    )
    if not allowed:
        return Response({'detail': 'Non autorisé.'}, status=403)

    summary = build_finance_summary(mission)
    try:
        summary['guarantee_record'] = GuaranteeSerializer(mission.guarantee).data
    except Guarantee.DoesNotExist:
        summary['guarantee_record'] = None

    summary['ledger'] = LedgerEntrySerializer(
        LedgerEntry.objects.filter(mission=mission).order_by('-created_at')[:50],
        many=True,
    ).data
    return Response(summary)


@api_view(['POST'])
@permission_classes([IsAuthenticated, HasKycPlatformAccess])
def preview_finance(request):
    """Aperçu commission + caution avant accord."""
    amount = request.data.get('amount')
    currency = request.data.get('currency') or 'XOF'
    category_id = request.data.get('category_id')
    mission_id = request.data.get('mission_id')
    provider_id = request.data.get('provider_id')

    if mission_id:
        try:
            mission = Mission.objects.select_related('category', 'provider').get(pk=mission_id)
        except Mission.DoesNotExist:
            return Response({'detail': 'Mission introuvable.'}, status=404)
        provider = mission.provider
        if provider_id:
            provider = User.objects.filter(pk=provider_id).first() or provider
        return Response(build_finance_summary(mission, provider=provider))

    if amount is None:
        return Response({'detail': 'amount ou mission_id requis.'}, status=400)

    commission = compute_commission(amount, currency)
    provider = User.objects.filter(pk=provider_id).first() if provider_id else None

    if category_id:
        category = Category.objects.filter(pk=category_id).first()
        if not category:
            return Response({'detail': 'Catégorie introuvable.'}, status=404)
        guarantee = evaluate_guarantee_from_rule(
            category=category,
            amount=Decimal(str(amount)),
            currency=currency,
            provider=provider,
        ).to_dict()
    else:
        guarantee = {
            'required': False,
            'amount': '0',
            'currency': currency,
            'deposit_mode': 'none',
            'reason': 'Fournissez category_id pour estimer la caution.',
            'release_conditions': 'N/A',
            'category_slug': '',
            'reputation_adjusted': False,
            'floor': 0,
            'cap': None,
        }

    return Response({
        'commission': commission.to_dict(),
        'guarantee': guarantee,
        'client_pays': str(commission.gross_amount),
        'provider_receives': str(commission.provider_amount),
        'currency': currency,
        'previewed_at': timezone.now().isoformat(),
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated, HasKycPlatformAccess])
def sync_guarantee(request, mission_id):
    try:
        mission = Mission.objects.select_related('category', 'provider').get(pk=mission_id)
    except Mission.DoesNotExist:
        return Response({'detail': 'Mission introuvable.'}, status=404)
    user = request.user
    if not (
        user.is_staff
        or getattr(user, 'user_type', '') == 'admin'
        or user.id in (mission.client_id, mission.provider_id)
    ):
        return Response({'detail': 'Non autorisé.'}, status=403)
    guarantee = sync_mission_guarantee(mission)
    return Response(GuaranteeSerializer(guarantee).data)
