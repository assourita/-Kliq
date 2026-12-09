from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    GuaranteeViewSet,
    LedgerViewSet,
    mission_finance_summary,
    preview_finance,
    sync_guarantee,
)

router = DefaultRouter()
router.register(r'guarantees', GuaranteeViewSet, basename='guarantee')
router.register(r'ledger', LedgerViewSet, basename='ledger')

urlpatterns = [
    path('preview/', preview_finance, name='finance-preview'),
    path('missions/<uuid:mission_id>/summary/', mission_finance_summary, name='mission-finance-summary'),
    path('missions/<uuid:mission_id>/sync-guarantee/', sync_guarantee, name='sync-guarantee'),
    path('', include(router.urls)),
]
