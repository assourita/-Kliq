from django.contrib import admin

from .models import Offer, Negotiation, PriceProposal, Agreement


class PriceProposalInline(admin.TabularInline):
    model = PriceProposal
    extra = 0
    readonly_fields = ('author', 'amount', 'status', 'created_at')


@admin.register(Offer)
class OfferAdmin(admin.ModelAdmin):
    list_display = ('mission', 'provider', 'price', 'currency', 'status', 'created_at')
    list_filter = ('status',)
    search_fields = ('mission__title', 'provider__email')
    raw_id_fields = ('mission', 'provider', 'application')


@admin.register(Negotiation)
class NegotiationAdmin(admin.ModelAdmin):
    list_display = ('subject_type', 'client', 'provider', 'status', 'final_price', 'updated_at')
    list_filter = ('subject_type', 'status')
    inlines = [PriceProposalInline]
    raw_id_fields = ('client', 'provider', 'mission', 'service', 'offer')


@admin.register(PriceProposal)
class PriceProposalAdmin(admin.ModelAdmin):
    list_display = ('negotiation', 'author', 'amount', 'status', 'created_at')
    list_filter = ('status',)


@admin.register(Agreement)
class AgreementAdmin(admin.ModelAdmin):
    list_display = ('mission', 'provider', 'final_price', 'version', 'status', 'created_at')
    list_filter = ('status',)
