from django.contrib import admin

from .models import Service, ServiceOption, ServiceMedia


class ServiceOptionInline(admin.TabularInline):
    model = ServiceOption
    extra = 0


class ServiceMediaInline(admin.TabularInline):
    model = ServiceMedia
    extra = 0


@admin.register(Service)
class ServiceAdmin(admin.ModelAdmin):
    list_display = (
        'title', 'provider', 'pricing_type', 'price', 'currency',
        'status', 'city', 'orders_count', 'created_at',
    )
    list_filter = ('status', 'pricing_type', 'city')
    search_fields = ('title', 'description', 'provider__email', 'provider__username')
    raw_id_fields = ('provider', 'enterprise', 'category')
    inlines = [ServiceOptionInline, ServiceMediaInline]
    readonly_fields = ('views_count', 'orders_count', 'created_at', 'updated_at', 'slug')


@admin.register(ServiceOption)
class ServiceOptionAdmin(admin.ModelAdmin):
    list_display = ('name', 'service', 'price', 'is_active', 'is_required')
    list_filter = ('is_active', 'is_required')
    search_fields = ('name', 'service__title')


@admin.register(ServiceMedia)
class ServiceMediaAdmin(admin.ModelAdmin):
    list_display = ('service', 'caption', 'sort_order', 'created_at')
