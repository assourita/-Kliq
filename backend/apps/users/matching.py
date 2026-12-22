"""Matching prestataires — règles déterministes (pas d’IA externe)."""
from __future__ import annotations

import math
from typing import Any

from django.db.models import Q

from apps.common.views import _annotate_providers, _provider_queryset, _serialize_provider
from apps.missions.models import Mission


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlmb = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dlmb / 2) ** 2
    return 2 * r * math.asin(min(1.0, math.sqrt(a)))


def _norm(value: str | None) -> str:
    return (value or '').strip().lower()


def _category_tokens(category_slug: str, category_name: str) -> set[str]:
    tokens: set[str] = set()
    for raw in (category_slug, category_name):
        text = _norm(raw).replace('_', '-').replace(' ', '-')
        if not text:
            continue
        tokens.add(text)
        tokens.update(part for part in text.split('-') if part)
    return tokens


def score_provider(
    user,
    *,
    category_slug: str = '',
    category_name: str = '',
    city: str = '',
    lat: float | None = None,
    lng: float | None = None,
) -> tuple[float, list[str], float | None]:
    """Retourne (score 0-100, raisons FR, distance_km ou None)."""
    profile = user.provider_profile
    reasons: list[str] = []
    score = 0.0
    distance_km: float | None = None

    if profile.is_available:
        score += 20
        reasons.append('Disponible')
    else:
        reasons.append('Indisponible pour le moment')

    if user.kyc_status == user.KYCStatus.VERIFIED:
        score += 12
        reasons.append('Identité vérifiée')
    if getattr(user, 'verified_badge', False) and user.kyc_status == user.KYCStatus.VERIFIED and user.phone_verified:
        score += 8
        reasons.insert(0, 'Badge Vérifié')
    from apps.common.africa_config import is_direct_payment
    if is_direct_payment():
        from apps.subscriptions.services import has_profile_boost
        if has_profile_boost(user):
            score += 10
            reasons.insert(0, 'Mis en avant')

    tokens = _category_tokens(category_slug, category_name)
    cats = [_norm(str(c)) for c in (profile.categories or [])]
    skills = [_norm(str(s)) for s in (profile.skills or [])]
    haystack = set(cats + skills)
    if category_slug and _norm(category_slug) in cats:
        # Le prestataire a choisi exactement cette catégorie dans son dossier
        score += 35
        reasons.insert(0, f'Spécialiste {category_name or category_slug}')
    elif tokens and haystack.intersection(tokens):
        score += 15
        reasons.append('Compétence proche')
    elif tokens and not cats and not skills:
        score += 3
        reasons.append('Compétences non renseignées')

    if city and _norm(user.city) == _norm(city):
        score += 10
        reasons.append('Même ville')

    plat = profile.current_latitude
    plng = profile.current_longitude
    if lat is not None and lng is not None and plat is not None and plng is not None:
        distance_km = round(haversine_km(lat, lng, float(plat), float(plng)), 1)
        proximity = max(0.0, 1.0 - (distance_km / 30.0))
        score += 25 * proximity
        if distance_km <= 5:
            reasons.append(f'À {distance_km} km')
        elif distance_km <= 15:
            reasons.append(f'Environ {distance_km} km')
        else:
            reasons.append(f'{distance_km} km')

    rep = float(profile.reputation_score or 0)
    score += min(15.0, max(0.0, rep / 100.0 * 15.0))
    if rep >= 70:
        reasons.append(f'Réputation {int(rep)}')

    avg = getattr(user, 'avg_rating', None)
    if avg:
        score += min(10.0, float(avg) / 5.0 * 10.0)
        reasons.append(f'Note {round(float(avg), 1)}/5')

    completed = int(profile.total_missions_completed or 0)
    score += min(8.0, completed / 50.0 * 8.0)
    if completed >= 5:
        reasons.append(f'{completed} missions terminées')

    return round(min(100.0, score), 1), reasons[:5], distance_km


def resolve_mission_context(mission_id: str | None, user) -> dict[str, Any]:
    ctx: dict[str, Any] = {
        'category_slug': '',
        'category_name': '',
        'city': '',
        'lat': None,
        'lng': None,
        'mission_id': None,
    }
    if not mission_id:
        return ctx
    try:
        mission = Mission.objects.select_related('category', 'client').get(id=mission_id)
    except (Mission.DoesNotExist, ValueError):
        return ctx
    if mission.client_id != user.id and getattr(user, 'user_type', '') != 'admin':
        # entreprise : client de la mission peut être l'entreprise
        if getattr(user, 'user_type', '') != 'enterprise':
            return ctx
        if mission.client_id != user.id:
            return ctx
    ctx['mission_id'] = str(mission.id)
    if mission.category:
        ctx['category_slug'] = mission.category.slug or ''
        ctx['category_name'] = mission.category.name or ''
    ctx['city'] = (mission.client.city if mission.client_id else '') or ''
    lat = mission.pickup_latitude if mission.pickup_latitude is not None else mission.delivery_latitude
    lng = mission.pickup_longitude if mission.pickup_longitude is not None else mission.delivery_longitude
    if lat is not None and lng is not None:
        ctx['lat'] = float(lat)
        ctx['lng'] = float(lng)
    return ctx


def suggest_providers(
    request,
    *,
    category: str = '',
    city: str = '',
    lat: float | None = None,
    lng: float | None = None,
    mission_id: str | None = None,
    q: str = '',
    limit: int = 20,
    available_only: bool = False,
) -> list[dict]:
    ctx = resolve_mission_context(mission_id, request.user)
    category_slug = (category or ctx['category_slug'] or '').strip()
    category_name = ctx['category_name']
    city = (city or ctx['city'] or '').strip()
    if lat is None:
        lat = ctx['lat']
    if lng is None:
        lng = ctx['lng']

    qs = _annotate_providers(_provider_queryset()).exclude(id=request.user.id)
    if available_only:
        qs = qs.filter(provider_profile__is_available=True)
    q = (q or '').strip()
    if q:
        qs = qs.filter(
            Q(first_name__icontains=q)
            | Q(last_name__icontains=q)
            | Q(city__icontains=q)
            | Q(email__icontains=q)
        )

    ranked: list[tuple[float, dict]] = []
    for user in qs[:200]:
        score, reasons, distance_km = score_provider(
            user,
            category_slug=category_slug,
            category_name=category_name,
            city=city,
            lat=lat,
            lng=lng,
        )
        payload = _serialize_provider(user, request)
        payload['match_score'] = score
        payload['match_reasons'] = reasons
        payload['distance_km'] = distance_km
        payload['categories'] = user.provider_profile.categories or []
        ranked.append((score, payload))

    # Les prestataires qui ont choisi cette catégorie passent toujours devant les autres.
    wanted = _norm(category_slug)

    def specialist(payload: dict) -> bool:
        return bool(wanted) and wanted in [_norm(str(c)) for c in payload.get('categories') or []]

    for _, payload in ranked:
        payload['is_category_specialist'] = specialist(payload)
    ranked.sort(key=lambda item: (
        not item[1]['is_category_specialist'], -item[0], item[1].get('first_name') or '',
    ))
    return [item[1] for item in ranked[: max(1, min(limit, 50))]]
