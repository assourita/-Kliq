"""
Kliq : tarifs indicatifs par catégorie et reçu de paiement direct.

- ``GET /api/missions/price-guide/`` : pour chaque catégorie active, prix bas / médian / haut
  observés sur les missions (terminées en priorité), pour aider client et prestataire
  à s'accorder sur un prix juste avant de se payer directement.
- ``GET /api/missions/<id>/receipt/`` : reçu d'une mission payée en direct, visible
  par le client et par le prestataire (ou l'entreprise) de la mission.
"""
from statistics import median

from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import Category, Mission
from .services import provider_side_recipients

# En dessous, l'échantillon n'est pas assez représentatif pour afficher un prix.
MIN_SAMPLES = 3


def _price(m: Mission) -> float | None:
    value = m.final_price if m.final_price is not None else m.budget
    try:
        value = float(value)
    except (TypeError, ValueError):
        return None
    return value if value > 0 else None


def _quantile(sorted_values: list[float], q: float) -> float:
    if len(sorted_values) == 1:
        return sorted_values[0]
    pos = (len(sorted_values) - 1) * q
    low = int(pos)
    high = min(low + 1, len(sorted_values) - 1)
    return sorted_values[low] + (sorted_values[high] - sorted_values[low]) * (pos - low)


def _round_fcfa(value: float) -> int:
    """Arrondi lisible : à 500 F près."""
    return int(round(value / 500.0) * 500) or 500


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def price_guide(request):
    done = {}
    other = {}
    rows = Mission.objects.filter(category__isnull=False).exclude(
        status__in=[Mission.Status.DRAFT, Mission.Status.CANCELLED],
    ).values_list('category_id', 'status', 'final_price', 'budget')
    for cat_id, status, final_price, budget in rows:
        value = final_price if final_price is not None else budget
        try:
            value = float(value)
        except (TypeError, ValueError):
            continue
        if value <= 0:
            continue
        bucket = done if status == Mission.Status.COMPLETED else other
        bucket.setdefault(cat_id, []).append(value)

    results = []
    for cat in Category.objects.filter(is_active=True).order_by('order', 'name'):
        values = done.get(cat.id, [])
        source = 'completed'
        if len(values) < MIN_SAMPLES:
            values = values + other.get(cat.id, [])
            source = 'published'
        values.sort()
        entry = {
            'category_id': str(cat.id),
            'name': cat.name,
            'slug': cat.slug,
            'icon': cat.icon,
            'sample_size': len(values),
            'source': source,
            'low': None,
            'median': None,
            'high': None,
        }
        if len(values) >= MIN_SAMPLES:
            entry['low'] = _round_fcfa(_quantile(values, 0.25))
            entry['median'] = _round_fcfa(median(values))
            entry['high'] = _round_fcfa(_quantile(values, 0.75))
        results.append(entry)
    return Response({'min_samples': MIN_SAMPLES, 'currency': 'XOF', 'categories': results})


def _person(user):
    if not user:
        return None
    name = f'{user.first_name or ""} {user.last_name or ""}'.strip() or user.email
    return {'id': str(user.id), 'name': name, 'phone': user.phone_number or '', 'city': user.city or ''}


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def receipt(request, pk):
    mission = Mission.objects.filter(pk=pk).select_related(
        'client', 'provider', 'category', 'assigned_enterprise',
    ).first()
    if mission is None:
        return Response({'error': 'Mission introuvable.'}, status=404)
    allowed = mission.client_id == request.user.id or any(
        u.id == request.user.id for u in provider_side_recipients(mission)
    ) or request.user.is_staff
    if not allowed:
        return Response({'error': 'Ce reçu est réservé au client et au prestataire de la mission.'}, status=403)
    if not mission.direct_payment_declared_at and not mission.direct_payment_confirmed_at:
        return Response({'error': 'Aucun paiement n’a encore été déclaré pour cette mission.'}, status=400)

    method_label = dict(Mission.DirectPaymentMethod.choices).get(mission.direct_payment_method, '')
    amount = _price(mission)
    return Response({
        'number': f'KLQ-{str(mission.id).split("-")[0].upper()}',
        'mission': {
            'id': str(mission.id),
            'title': mission.title,
            'category': mission.category.name if mission.category_id else '',
            'address': mission.delivery_address or mission.pickup_address or '',
            'completed_at': mission.completed_at,
        },
        'client': _person(mission.client),
        'provider': _person(mission.provider),
        'amount': amount,
        'currency': 'XOF',
        'method': mission.direct_payment_method,
        'method_label': method_label,
        'declared_at': mission.direct_payment_declared_at,
        'confirmed_at': mission.direct_payment_confirmed_at,
        'status': mission.direct_payment_status,
        'note': 'Paiement fait directement entre le client et le prestataire. '
                'Kliq n’a ni reçu ni conservé cet argent.',
    })
