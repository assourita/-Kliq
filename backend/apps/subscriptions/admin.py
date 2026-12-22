from django.contrib import admin

from .models import Purchase


@admin.register(Purchase)
class PurchaseAdmin(admin.ModelAdmin):
    list_display = ['kind', 'user', 'amount', 'status', 'starts_at', 'ends_at', 'created_at']
    list_filter = ['kind', 'status']
    search_fields = ['user__username', 'external_reference']
