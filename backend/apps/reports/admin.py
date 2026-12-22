from django.contrib import admin

from .models import Report


@admin.register(Report)
class ReportAdmin(admin.ModelAdmin):
    list_display = ['reason', 'reporter', 'reported_user', 'status', 'sanction', 'created_at']
    list_filter = ['status', 'reason', 'sanction']
    search_fields = ['reporter__username', 'reported_user__username', 'description']
