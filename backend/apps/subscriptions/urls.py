from django.urls import path

from . import views

urlpatterns = [
    path('offers/', views.offers, name='subscription-offers'),
    path('purchases/', views.purchases, name='subscription-purchases'),
    path('purchases/<uuid:pk>/sync/', views.sync_purchase, name='subscription-purchase-sync'),
]
