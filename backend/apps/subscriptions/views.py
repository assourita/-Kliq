from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.common.africa_config import is_direct_payment

from .models import Purchase
from .serializers import PurchaseRequestSerializer, PurchaseSerializer
from .services import PurchaseError, offers_for, start_purchase, sync


def _not_direct():
    return Response(
        {'error': 'Les abonnements existent seulement en mode paiement direct.', 'code': 'not_direct_mode'},
        status=status.HTTP_400_BAD_REQUEST,
    )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def offers(request):
    """Prix, abonnement en cours, quota de candidatures et mises en avant actives."""
    if not is_direct_payment():
        return _not_direct()
    return Response(offers_for(request.user))


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def purchases(request):
    if not is_direct_payment():
        return _not_direct()
    if request.method == 'GET':
        qs = Purchase.objects.filter(user=request.user).select_related('mission')[:100]
        return Response(PurchaseSerializer(qs, many=True).data)

    payload = PurchaseRequestSerializer(data=request.data)
    payload.is_valid(raise_exception=True)
    data = payload.validated_data
    mission = None
    if data.get('mission_id'):
        from apps.missions.models import Mission
        mission = Mission.objects.filter(pk=data['mission_id']).first()
        if mission is None:
            return Response({'error': 'Mission introuvable'}, status=status.HTTP_404_NOT_FOUND)
    try:
        purchase = start_purchase(request.user, kind=data['kind'], mission=mission, data=data)
    except PurchaseError as exc:
        return Response({'error': str(exc), 'code': exc.code}, status=exc.status_code)
    body = PurchaseSerializer(purchase).data
    body['message'] = (purchase.metadata or {}).get('message', '')
    return Response(body, status=status.HTTP_201_CREATED)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def sync_purchase(request, pk):
    """Relit l'état du paiement chez Jɛmɛnipay (après retour de la page de paiement)."""
    purchase = Purchase.objects.filter(pk=pk, user=request.user).first()
    if purchase is None:
        return Response({'error': 'Achat introuvable'}, status=status.HTTP_404_NOT_FOUND)
    sync(purchase)
    return Response(PurchaseSerializer(purchase).data)
