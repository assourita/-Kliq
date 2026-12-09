from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    OfferViewSet, NegotiationViewSet, ProposalViewSet,
    AgreementViewSet, AmendmentViewSet,
)

router = DefaultRouter()
router.register(r'offers', OfferViewSet, basename='commercial-offer')
router.register(r'negotiations', NegotiationViewSet, basename='negotiation')
router.register(r'proposals', ProposalViewSet, basename='price-proposal')
router.register(r'agreements', AgreementViewSet, basename='agreement')
router.register(r'amendments', AmendmentViewSet, basename='amendment')

urlpatterns = [
    path('', include(router.urls)),
]
