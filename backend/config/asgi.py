"""
ASGI config for BlockTask project.
"""

import os
import re

from django.core.asgi import get_asgi_application
from channels.routing import ProtocolTypeRouter, URLRouter
from channels.security.websocket import OriginValidator

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')

django_asgi_app = get_asgi_application()

from django.conf import settings  # noqa: E402
from apps.tracking.routing import websocket_urlpatterns  # noqa: E402
from apps.common.websocket_auth import JwtAuthMiddlewareStack  # noqa: E402

websocket_app = JwtAuthMiddlewareStack(URLRouter(websocket_urlpatterns))


class CorsOriginValidator(OriginValidator):
    """Origines WebSocket autorisées = celles de l'API (CORS) ; les applis natives n'envoient pas d'Origin."""

    def valid_origin(self, parsed_origin):
        if parsed_origin is None:
            return True
        origin = f'{parsed_origin.scheme}://{parsed_origin.netloc}'
        if origin in settings.CORS_ALLOWED_ORIGINS:
            return True
        if any(re.match(pattern, origin) for pattern in settings.CORS_ALLOWED_ORIGIN_REGEXES):
            return True
        return self.validate_origin(parsed_origin)


# En DEBUG, ne pas bloquer les origines locales (Angular :4200 → API :8000)
if not settings.DEBUG:
    websocket_app = CorsOriginValidator(websocket_app, settings.ALLOWED_HOSTS)

application = ProtocolTypeRouter({
    "http": django_asgi_app,
    "websocket": websocket_app,
})
