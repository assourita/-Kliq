from django.core.management.base import BaseCommand

from apps.offers.services_expiry import expire_stale_commercials


class Command(BaseCommand):
    help = 'Expire les offres / négociations / propositions dépassées (BlockTask 2.0).'

    def add_arguments(self, parser):
        parser.add_argument(
            '--dry-run',
            action='store_true',
            help='Affiche le volume concerné sans écrire.',
        )

    def handle(self, *args, **options):
        if options['dry_run']:
            from django.utils import timezone
            from apps.offers.models import Offer, Negotiation, PriceProposal

            now = timezone.now()
            offers = Offer.objects.filter(
                status__in=['submitted', 'viewed', 'negotiating'],
                expires_at__isnull=False,
                expires_at__lt=now,
            ).count()
            nego = Negotiation.objects.filter(
                status='open', expires_at__isnull=False, expires_at__lt=now,
            ).count()
            props = PriceProposal.objects.filter(
                status='pending', expires_at__isnull=False, expires_at__lt=now,
            ).count()
            self.stdout.write(
                f'[dry-run] offers={offers} negotiations={nego} proposals={props}'
            )
            return

        result = expire_stale_commercials()
        self.stdout.write(self.style.SUCCESS(
            f"Expired offers={result['offers_expired']} "
            f"negotiations={result['negotiations_expired']} "
            f"proposals={result['proposals_expired']}"
        ))
