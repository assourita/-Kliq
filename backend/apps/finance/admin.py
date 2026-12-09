from django.contrib import admin

from .models import Guarantee, LedgerEntry


@admin.register(Guarantee)
class GuaranteeAdmin(admin.ModelAdmin):
    list_display = (
        'mission', 'provider', 'required', 'amount', 'status',
        'deposit_mode', 'created_at',
    )
    list_filter = ('status', 'required', 'deposit_mode')
    search_fields = ('mission__title', 'provider__email', 'reason')
    raw_id_fields = ('mission', 'provider')


@admin.register(LedgerEntry)
class LedgerEntryAdmin(admin.ModelAdmin):
    list_display = (
        'created_at', 'entry_type', 'direction', 'amount', 'currency',
        'mission', 'user', 'label',
    )
    list_filter = ('entry_type', 'direction')
    search_fields = ('label', 'reference', 'mission__title')
    raw_id_fields = ('mission', 'user')
