from django.urls import path
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET
from .views import (
    landing_data, market_config, platform_settings,
    map_presence, map_update_location, map_user_detail,
    health_check, readiness_check, media_proxy,
    places_autocomplete, place_details,
)

urlpatterns = [
    path('health/', health_check, name='health-check'),
    path('ready/', readiness_check, name='readiness-check'),
    path('market-config/', market_config, name='market-config'),
    path('landing/', landing_data, name='landing'),
    path('platform-settings/', platform_settings, name='platform-settings'),
    path('media/<path:path>', csrf_exempt(require_GET(media_proxy)), name='media-proxy'),
    path('map/presence/', map_presence, name='map-presence'),
    path('map/location/', map_update_location, name='map-update-location'),
    path('map/users/<uuid:user_id>/', map_user_detail, name='map-user-detail'),
    path('places/autocomplete/', places_autocomplete, name='places-autocomplete'),
    path('places/details/', place_details, name='place-details'),
]
