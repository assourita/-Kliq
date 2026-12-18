"""
Enregistre l'URL du webhook BlockTask chez Jemenipay et affiche le secret (montré une seule fois).

    python manage.py jemenipay_webhook https://blocktask-backend-8v8r.onrender.com/api/payments/webhooks/jemenipay/

Copiez ensuite le secret dans la variable JEMENIPAY_WEBHOOK_SECRET du service backend.
"""
from django.core.management.base import BaseCommand, CommandError

from apps.payments import jemenipay


class Command(BaseCommand):
    help = "Enregistre le webhook Jemenipay (payment.success, payment.failed)"

    def add_arguments(self, parser):
        parser.add_argument('url', help="URL HTTPS publique de /api/payments/webhooks/jemenipay/")

    def handle(self, *args, url, **options):
        if not url.startswith('https://'):
            raise CommandError("Jemenipay exige une URL HTTPS.")
        cfg = jemenipay.get_config()
        if not (cfg.get('API_KEY') and cfg.get('SECRET_KEY') and cfg.get('TOKEN')):
            raise CommandError("Renseignez JEMENIPAY_API_KEY, JEMENIPAY_SECRET_KEY et JEMENIPAY_TOKEN.")
        try:
            data = jemenipay.JemenipayClient().register_webhook(url, description='BlockTask')
        except jemenipay.JemenipayError as exc:
            raise CommandError(f"Jemenipay a refusé l'enregistrement : {exc}") from exc
        self.stdout.write(self.style.SUCCESS(f"Webhook enregistré ({cfg.get('MODE', 'sandbox')}) : {data.get('id', '')}"))
        self.stdout.write("Secret (affiché une seule fois, à mettre dans JEMENIPAY_WEBHOOK_SECRET) :")
        self.stdout.write(data.get('secret', '(absent de la réponse)'))
