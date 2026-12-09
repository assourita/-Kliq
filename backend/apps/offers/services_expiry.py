"""Expiration automatique des offres, négociations et propositions — Phase 7."""

from __future__ import annotations

from django.db.models import Q
from django.utils import timezone

from .models import Offer, Negotiation, PriceProposal


def expire_stale_commercials(*, now=None) -> dict:
    """
    Marque comme expirés :
    - offres ouvertes dont expires_at est passé
    - négociations ouvertes dont expires_at est passé
    - propositions pending dont expires_at est passé
    """
    now = now or timezone.now()

    offers = Offer.objects.filter(
        status__in=[
            Offer.Status.SUBMITTED,
            Offer.Status.VIEWED,
            Offer.Status.NEGOTIATING,
        ],
        expires_at__isnull=False,
        expires_at__lt=now,
    )
    offers_count = offers.update(status=Offer.Status.EXPIRED)

    negotations = Negotiation.objects.filter(
        status=Negotiation.Status.OPEN,
        expires_at__isnull=False,
        expires_at__lt=now,
    )
    negotiations_count = negotations.update(status=Negotiation.Status.EXPIRED)

    proposals = PriceProposal.objects.filter(
        status=PriceProposal.Status.PENDING,
    ).filter(
        Q(expires_at__isnull=False, expires_at__lt=now)
        | Q(
            expires_at__isnull=True,
            negotiation__status=Negotiation.Status.EXPIRED,
        )
    )
    proposals_count = proposals.update(status=PriceProposal.Status.EXPIRED)

    return {
        'offers_expired': offers_count,
        'negotiations_expired': negotiations_count,
        'proposals_expired': proposals_count,
        'at': now.isoformat(),
    }
