from django.core.management.base import BaseCommand

from apps.escrow.models import EscrowTransaction
from apps.finance.ledger_sync import sync_escrow_transaction


class Command(BaseCommand):
    help = "Crée les écritures du registre manquantes pour les transactions escrow existantes (sans doublon)."

    def handle(self, *args, **options):
        total = 0
        qs = EscrowTransaction.objects.select_related('mission', 'client', 'provider').order_by('created_at')
        for tx in qs.iterator():
            total += sync_escrow_transaction(tx)
        self.stdout.write(self.style.SUCCESS(f'{total} écriture(s) ajoutée(s) au registre.'))
