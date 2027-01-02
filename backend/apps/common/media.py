"""Adresses des fichiers envoyés (disque local ou Cloudflare R2).

Les pièces d'identité, preuves, contrats, etc. ne sont jamais publics : leur adresse porte
une signature qui expire. Seuls les préfixes de PUBLIC_MEDIA_PREFIXES s'ouvrent sans signature.
Le bucket R2 doit rester privé : tous les fichiers passent par /api/config/media/.
"""
from __future__ import annotations

import time
from typing import Optional
from urllib.parse import quote, urlencode

from django.conf import settings
from django.core.files.storage import FileSystemStorage
from django.utils.crypto import constant_time_compare, salted_hmac

MEDIA_PROXY_PATH = '/api/config/media/'
PUBLIC_MEDIA_PREFIXES = ('profiles/', 'catalog/', 'landing/')
SIGNED_URL_HOURS = 6
_SALT = 'apps.common.media'


def is_public_media(name: str) -> bool:
    return name.startswith(PUBLIC_MEDIA_PREFIXES)


def _signature(name: str, expires: int) -> str:
    return salted_hmac(_SALT, f'{name}:{expires}', algorithm='sha256').hexdigest()


def media_path(name: str) -> str:
    """Chemin (relatif au domaine de l'API) qui permet d'ouvrir le fichier."""
    name = name.replace('\\', '/').lstrip('/')
    path = f'{MEDIA_PROXY_PATH}{quote(name, safe="/")}'
    if is_public_media(name):
        return path
    # Arrondi à l'heure : l'adresse reste stable, le navigateur peut la garder en cache.
    expires = (int(time.time()) // 3600 + 1 + SIGNED_URL_HOURS) * 3600
    return f'{path}?{urlencode({"e": expires, "s": _signature(name, expires)})}'


def check_media_signature(name: str, expires, signature) -> bool:
    try:
        expires = int(expires)
    except (TypeError, ValueError):
        return False
    if expires < time.time():
        return False
    return constant_time_compare(_signature(name, expires), signature or '')


class SignedFileSystemStorage(FileSystemStorage):
    def url(self, name):
        return media_path(name)


def media_absolute_url(file_field, request=None) -> Optional[str]:
    """Adresse utilisable telle quelle par le navigateur ou l'appli mobile."""
    name = getattr(file_field, 'name', None) if file_field else None
    if not name:
        return None
    path = media_path(name)
    if request is not None:
        return request.build_absolute_uri(path)
    host = getattr(settings, 'BACKEND_PUBLIC_URL', '')
    return f'{host}{path}' if host else path
