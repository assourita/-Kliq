from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    ServiceViewSet,
    ServiceOptionViewSet,
    ServiceMediaViewSet,
    CatalogBookingViewSet,
)

router = DefaultRouter()
router.register(r'services', ServiceViewSet, basename='catalog-service')
router.register(r'options', ServiceOptionViewSet, basename='catalog-option')
router.register(r'media', ServiceMediaViewSet, basename='catalog-media')
router.register(r'bookings', CatalogBookingViewSet, basename='catalog-booking')

urlpatterns = [
    path('', include(router.urls)),
]
