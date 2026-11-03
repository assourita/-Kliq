"""Géocodage Google Maps (Geocoding + Places) — clé serveur GOOGLE_MAPS_API_KEY."""
from __future__ import annotations

import logging
from typing import Any
import requests
from django.conf import settings

logger = logging.getLogger(__name__)

# Pays UEMOA / voisins BlockTask (autocomplete)
WEST_AFRICA_COUNTRY_CODES = ('ml', 'sn', 'ci', 'bf', 'ne', 'tg', 'bj', 'gw', 'mr', 'gn')


def _api_key() -> str:
    return (getattr(settings, 'GOOGLE_MAPS_API_KEY', None) or '').strip()


def geocode_address(address: str, *, region: str = 'ml') -> tuple[float, float] | None:
    """Retourne (lat, lng) pour une adresse texte, ou None si échec / clé absente."""
    key = _api_key()
    text = (address or '').strip()
    if not key or not text:
        return None

    try:
        resp = requests.get(
            'https://maps.googleapis.com/maps/api/geocode/json',
            params={'address': text, 'key': key, 'region': region},
            timeout=8,
        )
        resp.raise_for_status()
        payload = resp.json()
    except requests.RequestException as exc:
        logger.warning('Geocoding HTTP error: %s', exc)
        return None

    if payload.get('status') != 'OK':
        logger.info('Geocoding status=%s for %r', payload.get('status'), text[:80])
        return None

    results = payload.get('results') or []
    if not results:
        return None

    loc = results[0].get('geometry', {}).get('location') or {}
    lat, lng = loc.get('lat'), loc.get('lng')
    if lat is None or lng is None:
        return None
    return float(lat), float(lng)


def enrich_mission_coordinates(data: dict[str, Any]) -> dict[str, Any]:
    """Complète pickup_/delivery_ lat/lng si adresse présente et coords manquantes."""
    if not _api_key():
        return data

    if data.get('pickup_address') and (
        data.get('pickup_latitude') is None or data.get('pickup_longitude') is None
    ):
        coords = geocode_address(str(data['pickup_address']))
        if coords:
            data['pickup_latitude'], data['pickup_longitude'] = coords

    if data.get('delivery_address') and (
        data.get('delivery_latitude') is None or data.get('delivery_longitude') is None
    ):
        coords = geocode_address(str(data['delivery_address']))
        if coords:
            data['delivery_latitude'], data['delivery_longitude'] = coords

    return data


def places_autocomplete(input_text: str, *, session_token: str | None = None) -> list[dict[str, str]]:
    key = _api_key()
    q = (input_text or '').strip()
    if not key or len(q) < 2:
        return []

    components = '|'.join(f'country:{c}' for c in WEST_AFRICA_COUNTRY_CODES)
    params: dict[str, str] = {
        'input': q,
        'key': key,
        'components': components,
        'language': 'fr',
    }
    if session_token:
        params['sessiontoken'] = session_token

    try:
        resp = requests.get(
            'https://maps.googleapis.com/maps/api/place/autocomplete/json',
            params=params,
            timeout=8,
        )
        resp.raise_for_status()
        payload = resp.json()
    except requests.RequestException as exc:
        logger.warning('Places autocomplete HTTP error: %s', exc)
        return []

    if payload.get('status') not in ('OK', 'ZERO_RESULTS'):
        logger.info('Places autocomplete status=%s', payload.get('status'))
        return []

    out: list[dict[str, str]] = []
    for pred in payload.get('predictions') or []:
        pid = pred.get('place_id')
        desc = pred.get('description')
        if pid and desc:
            out.append({'place_id': pid, 'description': desc})
    return out


def place_details(place_id: str, *, session_token: str | None = None) -> dict[str, Any] | None:
    key = _api_key()
    pid = (place_id or '').strip()
    if not key or not pid:
        return None

    params: dict[str, str] = {
        'place_id': pid,
        'key': key,
        'fields': 'formatted_address,geometry',
        'language': 'fr',
    }
    if session_token:
        params['sessiontoken'] = session_token

    try:
        resp = requests.get(
            'https://maps.googleapis.com/maps/api/place/details/json',
            params=params,
            timeout=8,
        )
        resp.raise_for_status()
        payload = resp.json()
    except requests.RequestException as exc:
        logger.warning('Place details HTTP error: %s', exc)
        return None

    if payload.get('status') != 'OK':
        logger.info('Place details status=%s', payload.get('status'))
        return None

    result = payload.get('result') or {}
    loc = (result.get('geometry') or {}).get('location') or {}
    lat, lng = loc.get('lat'), loc.get('lng')
    if lat is None or lng is None:
        return None

    return {
        'address': result.get('formatted_address') or '',
        'latitude': float(lat),
        'longitude': float(lng),
        'place_id': pid,
    }
