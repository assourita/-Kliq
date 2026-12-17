"""Routes de l'API d'administration générique (miroir de l'admin Django)."""

from django.urls import path

from . import admin_api

urlpatterns = [
    path('models/', admin_api.AdminModelsView.as_view(), name='admin-data-models'),
    path('lookup/<str:app_label>/<str:model_name>/', admin_api.AdminLookupView.as_view(), name='admin-data-lookup'),
    path('<str:app_label>/<str:model_name>/', admin_api.AdminChangeListView.as_view(), name='admin-data-list'),
    path('<str:app_label>/<str:model_name>/action/', admin_api.AdminActionView.as_view(), name='admin-data-action'),
    path('<str:app_label>/<str:model_name>/<str:pk>/', admin_api.AdminObjectView.as_view(), name='admin-data-object'),
    path('<str:app_label>/<str:model_name>/<str:pk>/delete-preview/', admin_api.AdminDeletePreviewView.as_view(), name='admin-data-delete-preview'),
    path('<str:app_label>/<str:model_name>/<str:pk>/history/', admin_api.AdminHistoryView.as_view(), name='admin-data-history'),
    path('<str:app_label>/<str:model_name>/<str:pk>/password/', admin_api.AdminPasswordView.as_view(), name='admin-data-password'),
]
