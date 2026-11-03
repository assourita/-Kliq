"""Helpers for absolute media URLs (local disk or Cloudflare R2)."""
from __future__ import annotations

from typing import Optional
from urllib.parse import quote

from django.conf import settings


def media_absolute_url(file_field, request=None) -> Optional[str]:
    """
    Return a browser-usable absolute URL for an ImageField/FileField.

    Prefer public custom domain (R2.dev / CDN) when configured — signed
    r2.cloudflarestorage.com URLs often return 403 in browsers. Without a
    public domain, fall back to the Django media proxy (streams via boto3).
    """
    if not file_field:
        return None
    try:
        name = file_field.name
    except Exception:
        return None
    if not name:
        return None

    custom = (getattr(settings, 'AWS_S3_CUSTOM_DOMAIN', None) or '').strip().rstrip('/')
    if custom:
        return f'https://{custom}/{name.lstrip("/")}'

    # Proxy avoids broken presigned R2 URLs when the bucket stays private.
    if request is not None and not getattr(settings, 'DEBUG', True):
        base = request.build_absolute_uri('/api/config/media/').rstrip('/')
        return f'{base}/{quote(name.lstrip("/"), safe="/")}'

    try:
        url = file_field.url
    except Exception:
        return None
    if not url:
        return None
    if url.startswith('http://') or url.startswith('https://'):
        return url
    if request is not None:
        return request.build_absolute_uri(url)
    media = (getattr(settings, 'MEDIA_URL', '') or '').rstrip('/')
    if media.startswith('http'):
        return f'{media}/{name.lstrip("/")}'
    return url
