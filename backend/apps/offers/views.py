from django.db.models import Q, Prefetch
from django.utils import timezone
from rest_framework import viewsets, status, mixins  # noqa: F401 — mixins used by Proposal/Amendment
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.missions.models import Mission
from apps.catalog.models import Service
from apps.users.permissions import HasKycPlatformAccess

from .models import Offer, Negotiation, PriceProposal, Agreement, AgreementAmendment
from .serializers import (
    OfferSerializer, OfferCreateSerializer,
    NegotiationSerializer, AgreementSerializer, AgreementAmendmentSerializer,
    AmendmentCreateSerializer,
    ProposeSerializer, StartCatalogNegotiationSerializer,
    StartOfferNegotiationSerializer, PriceProposalSerializer,
)
from .services import (
    OfferError,
    submit_mission_offer, withdraw_offer, select_offer,
    start_offer_negotiation, start_catalog_negotiation,
    counter_proposal, refuse_proposal, accept_proposal,
    cancel_negotiation, add_proposal,
    propose_amendment, respond_amendment,
)


def _err(exc: OfferError):
    return Response({'detail': exc.message, 'code': exc.code}, status=status.HTTP_400_BAD_REQUEST)


class OfferViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsAuthenticated, HasKycPlatformAccess]
    serializer_class = OfferSerializer

    def get_queryset(self):
        user = self.request.user
        qs = Offer.objects.select_related(
            'provider', 'provider__provider_profile', 'mission', 'mission__client',
        )
        # Admin
        if user.is_staff or getattr(user, 'user_type', '') == 'admin':
            return qs
        return qs.filter(Q(provider=user) | Q(mission__client=user))

    def retrieve(self, request, *args, **kwargs):
        offer = self.get_object()
        # Marquer consultée si le client ouvre
        if (
            request.user.id == offer.mission.client_id
            and offer.status == Offer.Status.SUBMITTED
        ):
            offer.status = Offer.Status.VIEWED
            offer.viewed_at = timezone.now()
            offer.save(update_fields=['status', 'viewed_at', 'updated_at'])
        return Response(OfferSerializer(offer, context={'request': request}).data)

    @action(detail=False, methods=['post'], url_path='submit')
    def submit(self, request):
        ser = OfferCreateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        try:
            mission = Mission.objects.get(pk=ser.validated_data['mission_id'])
        except Mission.DoesNotExist:
            return Response({'detail': 'Mission introuvable.'}, status=404)
        try:
            offer = submit_mission_offer(
                mission=mission,
                provider=request.user,
                data=ser.validated_data,
            )
        except OfferError as exc:
            return _err(exc)
        return Response(OfferSerializer(offer, context={'request': request}).data, status=201)

    @action(detail=True, methods=['post'], url_path='withdraw')
    def withdraw(self, request, pk=None):
        offer = self.get_object()
        try:
            offer = withdraw_offer(offer=offer, provider=request.user)
        except OfferError as exc:
            return _err(exc)
        return Response(OfferSerializer(offer, context={'request': request}).data)

    @action(detail=True, methods=['post'], url_path='select')
    def select(self, request, pk=None):
        offer = self.get_object()
        try:
            agreement = select_offer(offer=offer, client=request.user)
        except OfferError as exc:
            return _err(exc)
        return Response(AgreementSerializer(agreement, context={'request': request}).data)

    @action(detail=False, methods=['get'], url_path='by-mission')
    def by_mission(self, request):
        mission_id = request.query_params.get('mission')
        if not mission_id:
            return Response({'detail': 'Paramètre mission requis.'}, status=400)
        qs = self.get_queryset().filter(mission_id=mission_id)
        return Response(OfferSerializer(qs, many=True, context={'request': request}).data)


class NegotiationViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsAuthenticated, HasKycPlatformAccess]
    serializer_class = NegotiationSerializer

    def get_queryset(self):
        user = self.request.user
        qs = Negotiation.objects.select_related(
            'client', 'provider', 'mission', 'service', 'offer',
        ).prefetch_related(
            Prefetch('proposals', queryset=PriceProposal.objects.select_related('author').order_by('created_at')),
        )
        if user.is_staff or getattr(user, 'user_type', '') == 'admin':
            return qs
        return qs.filter(Q(client=user) | Q(provider=user))

    @action(detail=False, methods=['post'], url_path='start-catalog')
    def start_catalog(self, request):
        ser = StartCatalogNegotiationSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        try:
            service = Service.objects.get(pk=ser.validated_data['service_id'])
        except Service.DoesNotExist:
            return Response({'detail': 'Service introuvable.'}, status=404)
        try:
            nego = start_catalog_negotiation(
                service=service,
                client=request.user,
                amount=ser.validated_data['amount'],
                message=ser.validated_data.get('message', ''),
            )
        except OfferError as exc:
            return _err(exc)
        nego = self.get_queryset().get(pk=nego.pk)
        return Response(NegotiationSerializer(nego, context={'request': request}).data, status=201)

    @action(detail=False, methods=['post'], url_path='start-offer')
    def start_offer(self, request):
        ser = StartOfferNegotiationSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        try:
            offer = Offer.objects.select_related('mission').get(pk=ser.validated_data['offer_id'])
        except Offer.DoesNotExist:
            return Response({'detail': 'Offre introuvable.'}, status=404)
        # Accès
        if request.user.id not in (offer.mission.client_id, offer.provider_id):
            return Response({'detail': 'Non autorisé.'}, status=403)
        try:
            nego = start_offer_negotiation(
                offer=offer,
                initiator=request.user,
                amount=ser.validated_data['amount'],
                message=ser.validated_data.get('message', ''),
            )
        except OfferError as exc:
            return _err(exc)
        nego = self.get_queryset().get(pk=nego.pk)
        return Response(NegotiationSerializer(nego, context={'request': request}).data, status=201)

    @action(detail=True, methods=['post'], url_path='propose')
    def propose(self, request, pk=None):
        """Nouvelle proposition (après refus / en relance)."""
        nego = self.get_object()
        ser = ProposeSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        try:
            nego = add_proposal(
                nego,
                author=request.user,
                amount=ser.validated_data['amount'],
                message=ser.validated_data.get('message', ''),
            )
        except OfferError as exc:
            return _err(exc)
        nego = self.get_queryset().get(pk=nego.pk)
        return Response(NegotiationSerializer(nego, context={'request': request}).data)

    @action(detail=True, methods=['post'], url_path='cancel')
    def cancel(self, request, pk=None):
        nego = self.get_object()
        try:
            nego = cancel_negotiation(negotiation=nego, actor=request.user)
        except OfferError as exc:
            return _err(exc)
        return Response(NegotiationSerializer(nego, context={'request': request}).data)


class ProposalViewSet(mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    permission_classes = [IsAuthenticated, HasKycPlatformAccess]
    serializer_class = PriceProposalSerializer

    def get_queryset(self):
        user = self.request.user
        return PriceProposal.objects.select_related(
            'negotiation', 'author', 'negotiation__client', 'negotiation__provider',
        ).filter(
            Q(negotiation__client=user) | Q(negotiation__provider=user)
        )

    @action(detail=True, methods=['post'], url_path='accept')
    def accept(self, request, pk=None):
        proposal = self.get_object()
        try:
            agreement = accept_proposal(proposal=proposal, actor=request.user)
        except OfferError as exc:
            return _err(exc)
        return Response(AgreementSerializer(agreement, context={'request': request}).data)

    @action(detail=True, methods=['post'], url_path='refuse')
    def refuse(self, request, pk=None):
        proposal = self.get_object()
        try:
            nego = refuse_proposal(proposal=proposal, actor=request.user)
        except OfferError as exc:
            return _err(exc)
        return Response(NegotiationSerializer(
            Negotiation.objects.prefetch_related('proposals').get(pk=nego.pk),
            context={'request': request},
        ).data)

    @action(detail=True, methods=['post'], url_path='counter')
    def counter(self, request, pk=None):
        proposal = self.get_object()
        ser = ProposeSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        try:
            nego = counter_proposal(
                proposal=proposal,
                author=request.user,
                amount=ser.validated_data['amount'],
                message=ser.validated_data.get('message', ''),
            )
        except OfferError as exc:
            return _err(exc)
        nego = Negotiation.objects.prefetch_related(
            Prefetch('proposals', queryset=PriceProposal.objects.select_related('author')),
        ).select_related('client', 'provider', 'mission', 'service').get(pk=nego.pk)
        return Response(NegotiationSerializer(nego, context={'request': request}).data)


class AgreementViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsAuthenticated, HasKycPlatformAccess]
    serializer_class = AgreementSerializer

    def get_queryset(self):
        user = self.request.user
        qs = Agreement.objects.select_related(
            'client', 'provider', 'mission', 'offer',
        ).prefetch_related('amendments', 'amendments__proposed_by')
        if user.is_staff or getattr(user, 'user_type', '') == 'admin':
            return qs
        return qs.filter(Q(client=user) | Q(provider=user))

    @action(detail=True, methods=['post'], url_path='amend')
    def amend(self, request, pk=None):
        agreement = self.get_object()
        ser = AmendmentCreateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        try:
            amendment = propose_amendment(
                agreement=agreement,
                proposer=request.user,
                data=ser.validated_data,
            )
        except OfferError as exc:
            return _err(exc)
        return Response(
            AgreementAmendmentSerializer(amendment, context={'request': request}).data,
            status=201,
        )


class AmendmentViewSet(mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    permission_classes = [IsAuthenticated, HasKycPlatformAccess]
    serializer_class = AgreementAmendmentSerializer

    def get_queryset(self):
        user = self.request.user
        qs = AgreementAmendment.objects.select_related(
            'agreement', 'proposed_by', 'responded_by',
            'agreement__client', 'agreement__provider',
        )
        if user.is_staff or getattr(user, 'user_type', '') == 'admin':
            return qs
        return qs.filter(
            Q(agreement__client=user) | Q(agreement__provider=user)
        )

    @action(detail=True, methods=['post'], url_path='accept')
    def accept(self, request, pk=None):
        amendment = self.get_object()
        try:
            agreement = respond_amendment(
                amendment=amendment,
                actor=request.user,
                accept=True,
                message=request.data.get('message', ''),
            )
        except OfferError as exc:
            return _err(exc)
        return Response(AgreementSerializer(agreement, context={'request': request}).data)

    @action(detail=True, methods=['post'], url_path='refuse')
    def refuse(self, request, pk=None):
        amendment = self.get_object()
        try:
            respond_amendment(
                amendment=amendment,
                actor=request.user,
                accept=False,
                message=request.data.get('message', ''),
            )
        except OfferError as exc:
            return _err(exc)
        amendment.refresh_from_db()
        return Response(AgreementAmendmentSerializer(amendment, context={'request': request}).data)
