import os

from django.contrib.auth import get_user_model
from django.db.models import Avg, Count, Q, Case, When, Value, IntegerField
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework import status

from apps.missions.models import Category, Mission
from apps.missions.category_rules import display_category_name, display_category_description
from apps.users.models import EnterpriseProfile
from apps.users.enterprise_helpers import enterprise_profile_defaults
from .africa_config import get_market_config, get_operators_for_country
from .models import PlatformSettings, LandingSlide
from .serializers import PlatformSettingsSerializer
from .media import check_media_signature, is_public_media, media_absolute_url
from .mojibake import clean_text

User = get_user_model()


def _category_display_name(category) -> str:
    return display_category_name(category)


@api_view(['GET'])
@permission_classes([AllowAny])
def health_check(request):
    """Liveness — DB joignable (Render / load balancers)."""
    from django.db import connection
    try:
        with connection.cursor() as cursor:
            cursor.execute('SELECT 1')
        return Response({
            'status': 'ok',
            'service': 'blocktask-backend',
            'version': '2.0.0',
        })
    except Exception as exc:
        return Response(
            {'status': 'error', 'detail': str(exc)},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )


@api_view(['GET'])
@permission_classes([AllowAny])
def readiness_check(request):
    """
    Readiness — DB + Redis (si configuré) + contrat escrow optionnel.
    Utilisé avant d'envoyer du trafic (K8s / Render).
    """
    from django.conf import settings
    from django.db import connection

    checks = {}
    ready = True

    try:
        with connection.cursor() as cursor:
            cursor.execute('SELECT 1')
        checks['database'] = 'ok'
    except Exception as exc:
        checks['database'] = f'error: {exc}'
        ready = False

    redis_url = (
        os.getenv('REDIS_URL')
        or getattr(settings, 'CELERY_BROKER_URL', '')
        or ''
    )
    if redis_url and 'redis' in redis_url:
        try:
            import redis
            client = redis.from_url(redis_url, socket_connect_timeout=2)
            client.ping()
            checks['redis'] = 'ok'
        except Exception as exc:
            checks['redis'] = f'error: {exc}'
            # Redis optionnel en démo : ne bloque que si USE_REDIS_CHANNELS
            if os.getenv('USE_REDIS_CHANNELS', '').lower() in ('1', 'true', 'yes'):
                ready = False
    else:
        checks['redis'] = 'skipped'

    escrow = getattr(settings, 'BLOCKCHAIN_CONFIG', {}).get('ESCROW_CONTRACT_ADDRESS') or ''
    checks['blockchain_escrow'] = 'configured' if escrow else 'not_configured'

    payload = {
        'status': 'ready' if ready else 'not_ready',
        'service': 'blocktask-backend',
        'version': '2.0.0',
        'checks': checks,
    }
    return Response(
        payload,
        status=status.HTTP_200_OK if ready else status.HTTP_503_SERVICE_UNAVAILABLE,
    )


def media_proxy(request, path: str):
    """
    Sert un fichier envoyé (R2 ou disque local). Hors préfixes publics (photos de profil,
    catalogue, accueil), l'adresse doit porter une signature valide : voir apps.common.media.
    """
    from mimetypes import guess_type

    from django.core.files.storage import default_storage
    from django.http import FileResponse, Http404, HttpResponseForbidden

    clean = (path or '').lstrip('/').replace('\\', '/')
    if not clean or '..' in clean.split('/'):
        raise Http404()
    public = is_public_media(clean)
    if not public and not check_media_signature(clean, request.GET.get('e'), request.GET.get('s')):
        return HttpResponseForbidden('Lien expiré ou non autorisé.')
    try:
        if not default_storage.exists(clean):
            raise Http404()
        handle = default_storage.open(clean, 'rb')
    except Http404:
        raise
    except Exception as exc:
        raise Http404() from exc
    content_type = guess_type(clean)[0] or 'application/octet-stream'
    # Un HTML ou un SVG envoyé par un utilisateur ne doit pas s'exécuter sur notre domaine.
    inline = content_type == 'application/pdf' or (
        content_type.startswith(('image/', 'video/', 'audio/')) and 'svg' not in content_type
    )
    response = FileResponse(handle, content_type=content_type, as_attachment=not inline)
    response['X-Content-Type-Options'] = 'nosniff'
    response['Cache-Control'] = 'public, max-age=86400' if public else 'private, max-age=3600'
    response['Access-Control-Allow-Origin'] = '*'
    return response


@api_view(['GET'])
@permission_classes([AllowAny])
def market_config(request):
    """Configuration marché Afrique de l'Ouest (pays, Mobile Money, XOF)."""
    config = get_market_config()
    country_code = request.query_params.get('country')
    if country_code:
        config['operators'] = get_operators_for_country(country_code)
    return Response(config)


@api_view(['GET', 'PATCH'])
@permission_classes([IsAuthenticated])
def platform_settings(request):
    """Lecture / mise à jour des paramètres plateforme (admin)."""
    if not request.user.is_staff:
        return Response({'error': 'Accès réservé aux administrateurs.'}, status=status.HTTP_403_FORBIDDEN)

    settings_obj = PlatformSettings.get_solo()

    if request.method == 'GET':
        return Response(PlatformSettingsSerializer(settings_obj).data)

    serializer = PlatformSettingsSerializer(settings_obj, data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data)


from apps.users.trust import has_verified_badge  # noqa: E402


def _provider_queryset():
    """Tous les prestataires actifs, triés par réputation."""
    return User.objects.filter(
        provider_profile__isnull=False,
        is_active=True,
    ).select_related('provider_profile')


def _annotate_providers(qs):
    return qs.annotate(
        review_count=Count(
            'provider_missions__review',
            filter=Q(provider_missions__review__client_rating__isnull=False),
        ),
        avg_rating=Avg(
            'provider_missions__review__client_rating',
            filter=Q(provider_missions__review__client_rating__isnull=False),
        ),
    )


def _serialize_provider(user, request):
    return {
        'id': str(user.id),
        'first_name': clean_text(user.first_name),
        'last_name': clean_text(user.last_name),
        'city': clean_text(user.city),
        'profile_picture': media_absolute_url(user.profile_picture, request),
        'skills': user.provider_profile.skills or [],
        'level': user.provider_profile.level,
        'reputation_score': user.provider_profile.reputation_score,
        'completed_missions': user.provider_profile.total_missions_completed,
        'review_count': user.review_count or 0,
        'avg_rating': round(float(user.avg_rating), 1) if user.avg_rating else None,
        'identity_verified': user.kyc_status == User.KYCStatus.VERIFIED,
        'verified_badge': has_verified_badge(user),
        'is_available': user.provider_profile.is_available,
    }


def _serialize_enterprise(profile, request):
    defaults = enterprise_profile_defaults(profile.user)
    company_name = (profile.company_name or defaults['company_name'] or '').strip()
    if not company_name:
        company_name = profile.user.get_full_name() or profile.user.username
    city = (profile.city or defaults['city'] or profile.user.city or '').strip()
    return {
        'id': str(profile.user_id),
        'company_name': clean_text(company_name) if company_name else company_name,
        'city': clean_text(city) if city else city,
        'website': profile.website or '',
        'total_employees': profile.total_employees or 0,
        'total_missions_posted': profile.total_missions_posted or 0,
        'reputation_score': profile.reputation_score,
        'is_verified': profile.is_verified,
        'logo': media_absolute_url(profile.user.profile_picture, request),
    }


@api_view(['GET'])
@permission_classes([AllowAny])
def landing_data(request):
    """Données publiques pour la page d'accueil (sans authentification)."""
    providers_qs = _provider_queryset()
    open_missions_qs = Mission.objects.filter(
        status=Mission.Status.FUNDED,
        provider__isnull=True,
    )

    stats = {
        'total_providers': providers_qs.count(),
        'total_enterprises': EnterpriseProfile.objects.filter(user__is_active=True).count(),
        'total_missions': Mission.objects.exclude(status=Mission.Status.DRAFT).count(),
        'open_missions': open_missions_qs.count(),
        'completed_missions': Mission.objects.filter(status=Mission.Status.COMPLETED).count(),
    }

    try:
        providers_limit = min(int(request.query_params.get('providers_limit', 8)), 100)
    except (TypeError, ValueError):
        providers_limit = 8

    featured_providers = (
        _annotate_providers(providers_qs)
        .order_by(
            '-provider_profile__reputation_score',
            '-provider_profile__total_missions_completed',
            'first_name',
        )[:providers_limit]
    )

    featured_enterprises = (
        EnterpriseProfile.objects.filter(user__is_active=True)
        .select_related('user')
        .annotate(
            profile_complete=Case(
                When(company_name__gt='', then=Value(1)),
                default=Value(0),
                output_field=IntegerField(),
            )
        )
        .order_by(
            '-profile_complete',
            '-is_verified',
            '-total_missions_posted',
            '-reputation_score',
            'company_name',
        )
    )
    try:
        enterprises_limit = min(int(request.query_params.get('enterprises_limit', 6)), 100)
    except (TypeError, ValueError):
        enterprises_limit = 6
    featured_enterprises = featured_enterprises[:enterprises_limit]

    categories = (
        Category.objects.filter(is_active=True)
        .annotate(
            open_mission_count=Count(
                'missions',
                filter=Q(
                    missions__status=Mission.Status.FUNDED,
                    missions__provider__isnull=True,
                ),
            ),
            provider_count=Count(
                'missions__provider',
                distinct=True,
                filter=Q(missions__provider__isnull=False),
            ),
        )
        .order_by('order', 'name')[:8]
    )

    missions_qs = (
        open_missions_qs.select_related('category')
        .prefetch_related('applications')
        .order_by('-created_at')
    )
    search_q = request.query_params.get('q', '').strip()
    if search_q:
        missions_qs = missions_qs.filter(
            Q(title__icontains=search_q)
            | Q(description__icontains=search_q)
            | Q(category__name__icontains=search_q)
        )
    featured_missions = missions_qs[:6]

    return Response({
        'stats': stats,
        'categories': [
            {
                'id': str(cat.id),
                'name': _category_display_name(cat),
                'slug': cat.slug,
                'description': display_category_description(cat),
                'icon': cat.icon or 'category',
                'open_mission_count': cat.open_mission_count,
                'provider_count': cat.provider_count,
            }
            for cat in categories
        ],
        'featured_providers': [
            _serialize_provider(user, request) for user in featured_providers
        ],
        'featured_enterprises': [
            _serialize_enterprise(ep, request) for ep in featured_enterprises
        ],
        'featured_missions': [
            {
                'id': str(mission.id),
                'title': mission.title,
                'category_name': _category_display_name(mission.category),
                'category_icon': mission.category.icon if mission.category else 'assignment',
                'budget': float(mission.budget),
                'currency': mission.currency,
                'pickup_address': mission.pickup_address,
                'deadline': mission.deadline.isoformat() if mission.deadline else None,
                'application_count': mission.applications.count(),
                'created_at': mission.created_at.isoformat(),
            }
            for mission in featured_missions
        ],
        'slides': [
            {
                'id': slide.id,
                'title': slide.title,
                'query': slide.search_query or slide.title,
                'image_url': media_absolute_url(slide.image, request),
                'order': slide.order,
            }
            for slide in LandingSlide.objects.filter(is_active=True).order_by('order', 'title')
            if slide.image
        ],
        'popular_categories': [
            _category_display_name(cat)
            for cat in Category.objects.filter(is_active=True)
            .annotate(
                cnt=Count(
                    'missions',
                    filter=~Q(missions__status=Mission.Status.DRAFT),
                ),
            )
            .order_by('-cnt', 'order')[:4]
            if cat.cnt > 0
        ],
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def map_presence(request):
    """Utilisateurs Kliq visibles sur la carte (hors admin)."""
    from apps.common.africa_config import DEFAULT_MAP_CENTER
    from apps.common.map import build_map_presence

    search = request.query_params.get('search', '')
    users = build_map_presence(request, search=search)
    return Response({
        'center': DEFAULT_MAP_CENTER,
        'users': users,
        'count': len(users),
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def map_user_detail(request, user_id):
    """Détail d'un utilisateur sur la carte (position exacte si mission en cours)."""
    from apps.common.map import get_map_user_detail

    detail = get_map_user_detail(request, user_id)
    if not detail:
        return Response({'detail': 'Utilisateur introuvable.'}, status=status.HTTP_404_NOT_FOUND)
    return Response(detail)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def map_update_location(request):
    """Met à jour la position de l'utilisateur courant sur la carte."""
    from apps.common.map import update_user_map_location

    try:
        latitude = float(request.data.get('latitude'))
        longitude = float(request.data.get('longitude'))
    except (TypeError, ValueError):
        return Response({'detail': 'latitude et longitude requises.'}, status=status.HTTP_400_BAD_REQUEST)

    if not (-90 <= latitude <= 90 and -180 <= longitude <= 180):
        return Response({'detail': 'Coordonnées invalides.'}, status=status.HTTP_400_BAD_REQUEST)

    update_user_map_location(request.user, latitude, longitude)
    return Response({
        'detail': 'Position mise à jour.',
        'latitude': latitude,
        'longitude': longitude,
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def places_autocomplete(request):
    """Suggestions d'adresses (Google Places) — mobile / fallback sans clé JS."""
    from apps.common.geocoding import places_autocomplete as google_autocomplete

    q = (request.query_params.get('q') or request.query_params.get('input') or '').strip()
    if len(q) < 2:
        return Response({'predictions': []})
    session = (request.query_params.get('session_token') or '').strip() or None
    predictions = google_autocomplete(q, session_token=session)
    return Response({'predictions': predictions})


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def place_details(request):
    """Détails d'un lieu (coords + adresse formatée)."""
    from apps.common.geocoding import place_details as google_place_details

    place_id = (request.query_params.get('place_id') or '').strip()
    if not place_id:
        return Response({'detail': 'place_id requis.'}, status=status.HTTP_400_BAD_REQUEST)
    session = (request.query_params.get('session_token') or '').strip() or None
    details = google_place_details(place_id, session_token=session)
    if not details:
        return Response({'detail': 'Lieu introuvable.'}, status=status.HTTP_404_NOT_FOUND)
    return Response(details)
