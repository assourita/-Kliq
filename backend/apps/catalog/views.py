from django.db.models import Q, Prefetch
from rest_framework import viewsets, status, mixins
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser

from apps.missions.models import Mission
from apps.missions.serializers import MissionDetailSerializer
from apps.users.permissions import HasKycPlatformAccess

from .models import Service, ServiceOption, ServiceMedia
from .order_service import (
    CatalogOrderError,
    create_fixed_price_order,
    confirm_catalog_booking,
)
from .permissions import IsProviderOrReadOnly, CanOrderCatalogService, _is_admin, _is_provider_like
from .serializers import (
    ServiceListSerializer,
    ServiceDetailSerializer,
    ServiceWriteSerializer,
    ServiceOptionSerializer,
    ServiceMediaSerializer,
    CatalogOrderSerializer,
)


class ServiceViewSet(viewsets.ModelViewSet):
    """
    Catalogue permanent de services.
    - GET public : services actifs
    - CRUD : prestataire / entreprise propriétaire
    - POST .../order/ : commande prix fixe (client)
    """

    parser_classes = [JSONParser, MultiPartParser, FormParser]
    lookup_field = 'pk'
    filterset_fields = ['pricing_type', 'city', 'category', 'status']
    search_fields = ['title', 'description', 'service_area', 'city']
    ordering_fields = ['price', 'created_at', 'orders_count', 'views_count']
    ordering = ['-created_at']

    def get_permissions(self):
        if self.action in ('list', 'retrieve', 'explore'):
            return [AllowAny()]
        if self.action == 'order':
            return [IsAuthenticated(), HasKycPlatformAccess(), CanOrderCatalogService()]
        if self.action == 'mine':
            return [IsAuthenticated()]
        return [IsAuthenticated(), IsProviderOrReadOnly()]

    def get_queryset(self):
        qs = Service.objects.select_related(
            'provider', 'provider__provider_profile', 'category', 'enterprise',
        ).prefetch_related(
            Prefetch('options', queryset=ServiceOption.objects.filter(is_active=True)),
            'media',
        )

        user = self.request.user
        if self.action in ('list', 'retrieve', 'explore'):
            if user.is_authenticated and (
                _is_admin(user)
                or self.request.query_params.get('mine') == '1'
            ):
                if _is_admin(user) and self.request.query_params.get('all') == '1':
                    return qs
                if self.request.query_params.get('mine') == '1':
                    return qs.filter(provider=user)
            return qs.filter(status=Service.Status.ACTIVE)

        if self.action == 'mine':
            return qs.filter(provider=user)

        # Écriture / detail propriétaire
        if user.is_authenticated and _is_admin(user):
            return qs
        if user.is_authenticated:
            return qs.filter(Q(provider=user) | Q(status=Service.Status.ACTIVE))
        return qs.filter(status=Service.Status.ACTIVE)

    def get_serializer_class(self):
        if self.action in ('create', 'update', 'partial_update'):
            return ServiceWriteSerializer
        if self.action == 'retrieve':
            return ServiceDetailSerializer
        return ServiceListSerializer

    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()
        # Incrémente les vues pour les visiteurs (pas le propriétaire)
        if not request.user.is_authenticated or request.user.id != instance.provider_id:
            Service.objects.filter(pk=instance.pk).update(views_count=instance.views_count + 1)
            instance.views_count += 1
        serializer = self.get_serializer(instance)
        return Response(serializer.data)

    def perform_create(self, serializer):
        serializer.save(provider=self.request.user)

    @action(detail=False, methods=['get'], url_path='mine')
    def mine(self, request):
        qs = Service.objects.filter(provider=request.user)
        # Catalogue collectif : services rattachés au profil entreprise
        if getattr(request.user, 'user_type', None) == 'enterprise':
            enterprise = getattr(request.user, 'enterprise_profile', None)
            if enterprise:
                qs = Service.objects.filter(
                    Q(provider=request.user) | Q(enterprise=enterprise)
                ).distinct()
        qs = qs.select_related(
            'provider', 'provider__provider_profile', 'category', 'enterprise',
        ).prefetch_related(
            Prefetch('options', queryset=ServiceOption.objects.filter(is_active=True)),
            'media',
        ).order_by('-created_at')
        page = self.paginate_queryset(qs)
        ser = ServiceListSerializer(page or qs, many=True, context={'request': request})
        if page is not None:
            return self.get_paginated_response(ser.data)
        return Response(ser.data)

    @action(detail=False, methods=['get'], url_path='explore')
    def explore(self, request):
        """Exploration publique avec filtres marketplace."""
        qs = Service.objects.filter(status=Service.Status.ACTIVE).select_related(
            'provider', 'provider__provider_profile', 'category',
        )

        pricing = request.query_params.get('pricing_type')
        if pricing:
            qs = qs.filter(pricing_type=pricing)

        category = request.query_params.get('category')
        if category:
            qs = qs.filter(category_id=category)

        city = request.query_params.get('city')
        if city:
            qs = qs.filter(city__icontains=city)

        q = request.query_params.get('q')
        if q:
            qs = qs.filter(
                Q(title__icontains=q)
                | Q(description__icontains=q)
                | Q(service_area__icontains=q)
            )

        featured = request.query_params.get('featured')
        if featured in ('1', 'true', 'True'):
            qs = qs.filter(is_featured=True)

        ordering = request.query_params.get('ordering', '-created_at')
        allowed = {
            'price', '-price', 'created_at', '-created_at',
            'orders_count', '-orders_count', 'views_count', '-views_count',
        }
        if ordering in allowed:
            qs = qs.order_by(ordering)
        else:
            qs = qs.order_by('-created_at')

        page = self.paginate_queryset(qs)
        ser = ServiceListSerializer(page or qs, many=True, context={'request': request})
        if page is not None:
            return self.get_paginated_response(ser.data)
        return Response(ser.data)

    @action(detail=True, methods=['post'], url_path='order')
    def order(self, request, pk=None):
        service = self.get_object()
        if service.status != Service.Status.ACTIVE:
            # get_object peut renvoyer un service non actif pour le propriétaire
            try:
                service = Service.objects.get(pk=pk, status=Service.Status.ACTIVE)
            except Service.DoesNotExist:
                return Response(
                    {'detail': 'Service indisponible.'},
                    status=status.HTTP_404_NOT_FOUND,
                )

        serializer = CatalogOrderSerializer(
            data=request.data,
            context={'service': service, 'request': request},
        )
        serializer.is_valid(raise_exception=True)
        try:
            mission = create_fixed_price_order(
                service=service,
                client=request.user,
                data=serializer.validated_data,
            )
        except CatalogOrderError as exc:
            return Response(
                {'detail': exc.message, 'code': exc.code},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(
            MissionDetailSerializer(mission, context={'request': request}).data,
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=['post'], url_path='publish')
    def publish(self, request, pk=None):
        service = self.get_object()
        if service.provider_id != request.user.id and not _is_admin(request.user):
            return Response({'detail': 'Non autorisé.'}, status=status.HTTP_403_FORBIDDEN)
        if service.pricing_type != Service.PricingType.QUOTE and service.price <= 0:
            return Response(
                {'detail': 'Prix invalide pour publication.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        service.status = Service.Status.ACTIVE
        service.save(update_fields=['status', 'updated_at'])
        return Response(ServiceDetailSerializer(service, context={'request': request}).data)

    @action(detail=True, methods=['post'], url_path='pause')
    def pause(self, request, pk=None):
        service = self.get_object()
        if service.provider_id != request.user.id and not _is_admin(request.user):
            return Response({'detail': 'Non autorisé.'}, status=status.HTTP_403_FORBIDDEN)
        service.status = Service.Status.PAUSED
        service.save(update_fields=['status', 'updated_at'])
        return Response(ServiceDetailSerializer(service, context={'request': request}).data)

    @action(detail=True, methods=['post'], url_path='duplicate')
    def duplicate(self, request, pk=None):
        service = self.get_object()
        if service.provider_id != request.user.id and not _is_admin(request.user):
            return Response({'detail': 'Non autorisé.'}, status=status.HTTP_403_FORBIDDEN)

        options = list(service.options.all())
        media = list(service.media.all())
        service.pk = None
        service.id = None
        service.status = Service.Status.DRAFT
        service.slug = ''
        service.title = f'{service.title} (copie)'
        service.views_count = 0
        service.orders_count = 0
        service.save()

        for opt in options:
            opt.pk = None
            opt.id = None
            opt.service = service
            opt.save()
        for m in media:
            # Ne duplique pas les fichiers binaires : on ignore la galerie (Phase 1)
            pass

        return Response(
            ServiceDetailSerializer(service, context={'request': request}).data,
            status=status.HTTP_201_CREATED,
        )


class CatalogBookingViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    """Commandes catalogue côté prestataire : confirmer la disponibilité."""

    permission_classes = [IsAuthenticated, HasKycPlatformAccess]
    serializer_class = MissionDetailSerializer

    def get_queryset(self):
        return Mission.objects.filter(
            provider=self.request.user,
            pricing_mode=Mission.PricingMode.CATALOG_FIXED,
        ).select_related('client', 'category', 'source_service').order_by('-created_at')

    @action(detail=True, methods=['post'], url_path='confirm')
    def confirm(self, request, pk=None):
        mission = self.get_queryset().filter(pk=pk).first()
        if not mission:
            return Response({'detail': 'Commande introuvable.'}, status=status.HTTP_404_NOT_FOUND)
        try:
            mission = confirm_catalog_booking(mission=mission, provider=request.user)
        except CatalogOrderError as exc:
            return Response(
                {'detail': exc.message, 'code': exc.code},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(MissionDetailSerializer(mission, context={'request': request}).data)


class ServiceOptionViewSet(viewsets.ModelViewSet):
    serializer_class = ServiceOptionSerializer
    permission_classes = [IsAuthenticated, IsProviderOrReadOnly]

    def get_queryset(self):
        qs = ServiceOption.objects.select_related('service')
        service_id = self.request.query_params.get('service')
        if service_id:
            qs = qs.filter(service_id=service_id)
        if not _is_admin(self.request.user):
            qs = qs.filter(service__provider=self.request.user)
        return qs

    def perform_create(self, serializer):
        service_id = self.request.data.get('service')
        service = Service.objects.get(pk=service_id, provider=self.request.user)
        serializer.save(service=service)


class ServiceMediaViewSet(viewsets.ModelViewSet):
    serializer_class = ServiceMediaSerializer
    permission_classes = [IsAuthenticated, IsProviderOrReadOnly]
    parser_classes = [MultiPartParser, FormParser]

    def get_queryset(self):
        qs = ServiceMedia.objects.select_related('service')
        service_id = self.request.query_params.get('service')
        if service_id:
            qs = qs.filter(service_id=service_id)
        if not _is_admin(self.request.user):
            qs = qs.filter(service__provider=self.request.user)
        return qs

    def perform_create(self, serializer):
        service_id = self.request.data.get('service')
        service = Service.objects.get(pk=service_id, provider=self.request.user)
        serializer.save(service=service)
