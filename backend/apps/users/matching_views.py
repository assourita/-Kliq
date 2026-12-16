from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .matching import suggest_providers


def _float_or_none(raw):
    if raw is None or raw == '':
        return None
    try:
        return float(raw)
    except (TypeError, ValueError):
        return None


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def suggest_providers_view(request):
    """Suggestions de prestataires classées (catégorie, distance, note, disponibilité)."""
    try:
        limit = int(request.query_params.get('limit', 20))
    except (TypeError, ValueError):
        limit = 20
    available_only = str(request.query_params.get('available_only', '')).lower() in (
        '1', 'true', 'yes',
    )
    results = suggest_providers(
        request,
        category=request.query_params.get('category', ''),
        city=request.query_params.get('city', ''),
        lat=_float_or_none(request.query_params.get('lat')),
        lng=_float_or_none(request.query_params.get('lng')),
        mission_id=request.query_params.get('mission_id') or None,
        q=request.query_params.get('q', ''),
        limit=limit,
        available_only=available_only,
    )
    return Response({
        'count': len(results),
        'results': results,
    })
