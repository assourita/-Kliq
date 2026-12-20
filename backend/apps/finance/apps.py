from django.apps import AppConfig


class FinanceConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'apps.finance'
    verbose_name = 'Finance & cautions'

    def ready(self):
        from django.db.models.signals import post_save

        from apps.escrow.models import EscrowTransaction

        from .ledger_sync import on_escrow_saved

        post_save.connect(on_escrow_saved, sender=EscrowTransaction, dispatch_uid='finance_ledger_from_escrow')
