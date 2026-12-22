"""Logique métier offres / négociation / accords BlockTask 2.0."""

from decimal import Decimal
from datetime import timedelta

from django.db import transaction
from django.utils import timezone

from apps.missions.models import Mission, MissionApplication, MissionStatusHistory
from apps.catalog.models import Service
from .models import Offer, Negotiation, PriceProposal, Agreement, AgreementAmendment


class OfferError(Exception):
    def __init__(self, message, code='offer_error'):
        self.message = message
        self.code = code
        super().__init__(message)


def _default_expiry(hours: int = 48):
    return timezone.now() + timedelta(hours=hours)


@transaction.atomic
def submit_mission_offer(*, mission: Mission, provider, data: dict) -> Offer:
    if mission.client_id == provider.id:
        raise OfferError('Vous ne pouvez pas répondre à votre propre mission.', code='self_offer')
    if mission.provider_id and mission.provider_id != provider.id:
        raise OfferError('Un prestataire est déjà sélectionné.', code='provider_selected')
    if mission.status not in (Mission.Status.PENDING, Mission.Status.FUNDED):
        raise OfferError('Cette mission n\'accepte plus d\'offres.', code='bad_status')
    if mission.pricing_mode == Mission.PricingMode.CATALOG_FIXED:
        raise OfferError('Les commandes catalogue à prix fixe n\'acceptent pas d\'offres.', code='catalog_fixed')

    price = Decimal(str(data['price']))
    if price <= 0:
        raise OfferError('Prix invalide.', code='invalid_price')

    existing = Offer.objects.filter(mission=mission, provider=provider).first()
    if existing and existing.status in (
        Offer.Status.ACCEPTED,
    ):
        raise OfferError('Offre déjà acceptée.', code='already_accepted')
    if existing and existing.status in (
        Offer.Status.SUBMITTED, Offer.Status.VIEWED, Offer.Status.NEGOTIATING, Offer.Status.DRAFT,
    ):
        # Mise à jour de l'offre ouverte
        existing.price = price
        existing.solution_description = data.get('solution_description', '') or existing.solution_description
        existing.conditions = data.get('conditions', '') or existing.conditions
        existing.estimated_duration_minutes = data.get('estimated_duration_minutes') or existing.estimated_duration_minutes
        existing.availability_note = data.get('availability_note', '') or existing.availability_note
        existing.currency = data.get('currency') or mission.currency or 'XOF'
        existing.status = Offer.Status.SUBMITTED
        existing.expires_at = data.get('expires_at') or _default_expiry()
        existing.save()
        offer = existing
    else:
        if existing:
            existing.status = Offer.Status.WITHDRAWN
            existing.save(update_fields=['status', 'updated_at'])

        # Paiement direct : quota de candidatures gratuites par mois
        if not MissionApplication.objects.filter(mission=mission, provider=provider).exists():
            from apps.subscriptions.services import check_application_quota
            quota_error = check_application_quota(provider)
            if quota_error:
                raise OfferError(quota_error, code='quota_reached')

        # Compat : créer / maj MissionApplication
        application, _ = MissionApplication.objects.update_or_create(
            mission=mission,
            provider=provider,
            defaults={
                'proposed_price': price,
                'message': data.get('solution_description', '') or data.get('message', ''),
                'estimated_duration': data.get('estimated_duration_minutes'),
                'status': MissionApplication.Status.PENDING,
                'responded_at': None,
            },
        )

        offer = Offer.objects.create(
            mission=mission,
            provider=provider,
            application=application,
            price=price,
            currency=data.get('currency') or mission.currency or 'XOF',
            solution_description=data.get('solution_description', '') or data.get('message', ''),
            conditions=data.get('conditions', ''),
            estimated_duration_minutes=data.get('estimated_duration_minutes'),
            availability_note=data.get('availability_note', ''),
            expires_at=data.get('expires_at') or _default_expiry(),
            status=Offer.Status.SUBMITTED,
        )

    mission.applications_count = mission.applications.filter(
        status=MissionApplication.Status.PENDING
    ).count()
    mission.save(update_fields=['applications_count', 'updated_at'])
    return offer


@transaction.atomic
def withdraw_offer(*, offer: Offer, provider) -> Offer:
    if offer.provider_id != provider.id:
        raise OfferError('Non autorisé.', code='forbidden')
    if not offer.is_open and offer.status != Offer.Status.DRAFT:
        raise OfferError('Cette offre ne peut plus être retirée.', code='not_open')
    offer.status = Offer.Status.WITHDRAWN
    offer.responded_at = timezone.now()
    offer.save(update_fields=['status', 'responded_at', 'updated_at'])
    if offer.application_id:
        offer.application.status = MissionApplication.Status.WITHDRAWN
        offer.application.responded_at = timezone.now()
        offer.application.save(update_fields=['status', 'responded_at', 'updated_at'])
    return offer


@transaction.atomic
def select_offer(*, offer: Offer, client) -> Agreement:
    """Le client choisit une offre → accord + assignation prestataire."""
    mission = offer.mission
    if mission.client_id != client.id:
        raise OfferError('Seul le client peut sélectionner une offre.', code='forbidden')
    if not offer.is_open:
        raise OfferError('Offre indisponible ou expirée.', code='offer_closed')
    if mission.provider_id and mission.provider_id != offer.provider_id:
        raise OfferError('Un autre prestataire est déjà sélectionné.', code='provider_selected')

    # Refuser les autres offres ouvertes
    Offer.objects.filter(
        mission=mission,
        status__in=[Offer.Status.SUBMITTED, Offer.Status.VIEWED, Offer.Status.NEGOTIATING],
    ).exclude(pk=offer.pk).update(
        status=Offer.Status.REFUSED,
        responded_at=timezone.now(),
    )
    MissionApplication.objects.filter(
        mission=mission,
        status=MissionApplication.Status.PENDING,
    ).exclude(provider=offer.provider).update(
        status=MissionApplication.Status.REJECTED,
        responded_at=timezone.now(),
    )

    offer.status = Offer.Status.ACCEPTED
    offer.responded_at = timezone.now()
    offer.save(update_fields=['status', 'responded_at', 'updated_at'])

    if offer.application_id:
        offer.application.status = MissionApplication.Status.ACCEPTED
        offer.application.responded_at = timezone.now()
        offer.application.proposed_price = offer.price
        offer.application.save(update_fields=['status', 'responded_at', 'proposed_price', 'updated_at'])

    old_status = mission.status
    mission.provider = offer.provider
    mission.final_price = offer.price
    mission.budget = offer.price
    # Si déjà financée, passer en accepted ; sinon rester pending/funded selon cas
    if mission.status == Mission.Status.FUNDED:
        mission.status = Mission.Status.ACCEPTED
    elif mission.status == Mission.Status.PENDING:
        # Prestataire sélectionné, en attente de financement
        pass
    mission.save()

    if old_status != mission.status:
        MissionStatusHistory.objects.create(
            mission=mission,
            old_status=old_status,
            new_status=mission.status,
            changed_by=client,
            reason=f'Offre acceptée : {offer.provider.get_full_name()} — {offer.price} {offer.currency}',
        )
    else:
        MissionStatusHistory.objects.create(
            mission=mission,
            old_status=old_status,
            new_status=mission.status,
            changed_by=client,
            reason=f'Prestataire sélectionné via offre : {offer.price} {offer.currency}',
        )

    # Clôturer négociations ouvertes liées
    Negotiation.objects.filter(
        offer=offer, status=Negotiation.Status.OPEN,
    ).update(status=Negotiation.Status.AGREED, final_price=offer.price, locked_at=timezone.now())

    agreement = Agreement.objects.create(
        mission=mission,
        offer=offer,
        client=client,
        provider=offer.provider,
        final_price=offer.price,
        currency=offer.currency,
        includes_snapshot=offer.solution_description,
        conditions_snapshot=offer.conditions,
        version=1,
        status=Agreement.Status.ACTIVE,
    )
    from apps.finance.services import record_agreement_finance
    record_agreement_finance(mission=mission, provider=offer.provider)
    return agreement


@transaction.atomic
def start_offer_negotiation(*, offer: Offer, initiator, amount: Decimal, message: str = '') -> Negotiation:
    mission = offer.mission
    if initiator.id not in (mission.client_id, offer.provider_id):
        raise OfferError('Non autorisé.', code='forbidden')
    if not offer.is_open:
        raise OfferError('Offre non négociable dans cet état.', code='offer_closed')

    nego = Negotiation.objects.filter(
        offer=offer,
        status=Negotiation.Status.OPEN,
    ).first()
    if not nego:
        nego = Negotiation.objects.create(
            subject_type=Negotiation.SubjectType.MISSION_OFFER,
            client=mission.client,
            provider=offer.provider,
            mission=mission,
            offer=offer,
            currency=offer.currency,
            expires_at=_default_expiry(72),
        )
    offer.status = Offer.Status.NEGOTIATING
    offer.save(update_fields=['status', 'updated_at'])

    return add_proposal(nego, author=initiator, amount=amount, message=message)


@transaction.atomic
def start_catalog_negotiation(*, service: Service, client, amount: Decimal, message: str = '') -> Negotiation:
    if service.pricing_type != Service.PricingType.NEGOTIABLE:
        raise OfferError('Ce service n\'est pas négociable.', code='not_negotiable')
    if service.status != Service.Status.ACTIVE:
        raise OfferError('Service indisponible.', code='service_inactive')
    if client.id == service.provider_id:
        raise OfferError('Vous ne pouvez pas négocier votre propre service.', code='self_nego')

    amount = Decimal(str(amount))
    if amount <= 0:
        raise OfferError('Montant invalide.', code='invalid_price')

    # Respecter le min_price privé côté prestataire (rejet silencieux côté API avec message générique si sous le min — on valide à l'acceptation prestataire)
    nego = Negotiation.objects.filter(
        service=service,
        client=client,
        provider=service.provider,
        status=Negotiation.Status.OPEN,
    ).first()
    if not nego:
        hours = service.offer_validity_hours or 48
        nego = Negotiation.objects.create(
            subject_type=Negotiation.SubjectType.CATALOG_SERVICE,
            client=client,
            provider=service.provider,
            service=service,
            currency=service.currency or 'XOF',
            expires_at=_default_expiry(hours),
        )

    return add_proposal(nego, author=client, amount=amount, message=message)


def add_proposal(nego: Negotiation, *, author, amount: Decimal, message: str = '', parent=None) -> Negotiation:
    if nego.status != Negotiation.Status.OPEN:
        raise OfferError('Négociation verrouillée.', code='nego_locked')
    if author.id not in (nego.client_id, nego.provider_id):
        raise OfferError('Non autorisé.', code='forbidden')

    amount = Decimal(str(amount))
    if amount <= 0:
        raise OfferError('Montant invalide.', code='invalid_price')

    # Remplacer les propositions pending de l'auteur (nouvelle version)
    PriceProposal.objects.filter(
        negotiation=nego,
        author=author,
        status=PriceProposal.Status.PENDING,
    ).update(status=PriceProposal.Status.SUPERSEDED, responded_at=timezone.now())

    # Contre-proposition : les pending de l'autre partie restent jusqu'à accept/refus explicite
    hours = 48
    if nego.service_id and nego.service:
        hours = nego.service.offer_validity_hours or 48

    PriceProposal.objects.create(
        negotiation=nego,
        author=author,
        amount=amount,
        currency=nego.currency,
        message=message or '',
        parent=parent,
        expires_at=_default_expiry(hours),
        status=PriceProposal.Status.PENDING,
    )
    nego.save(update_fields=['updated_at'])
    return nego


@transaction.atomic
def counter_proposal(*, proposal: PriceProposal, author, amount: Decimal, message: str = '') -> Negotiation:
    if not proposal.is_actionable:
        raise OfferError('Proposition non actionnable.', code='proposal_closed')
    nego = proposal.negotiation
    # Seul le destinataire peut contre-proposer
    if author.id == proposal.author_id:
        raise OfferError('Vous ne pouvez pas contre-proposer votre propre offre. Attendez la réponse.', code='same_author')
    if author.id not in (nego.client_id, nego.provider_id):
        raise OfferError('Non autorisé.', code='forbidden')

    proposal.status = PriceProposal.Status.REFUSED
    proposal.responded_at = timezone.now()
    proposal.save(update_fields=['status', 'responded_at'])

    return add_proposal(nego, author=author, amount=amount, message=message, parent=proposal)


@transaction.atomic
def refuse_proposal(*, proposal: PriceProposal, actor) -> Negotiation:
    if not proposal.is_actionable:
        raise OfferError('Proposition non actionnable.', code='proposal_closed')
    nego = proposal.negotiation
    if actor.id == proposal.author_id:
        raise OfferError('Seul le destinataire peut refuser.', code='same_author')
    if actor.id not in (nego.client_id, nego.provider_id):
        raise OfferError('Non autorisé.', code='forbidden')

    proposal.status = PriceProposal.Status.REFUSED
    proposal.responded_at = timezone.now()
    proposal.save(update_fields=['status', 'responded_at'])
    return nego


@transaction.atomic
def accept_proposal(*, proposal: PriceProposal, actor) -> Agreement:
    """Accepte une proposition → verrouille l'accord (+ crée mission si catalogue)."""
    if not proposal.is_actionable:
        raise OfferError('Proposition expirée ou déjà traitée.', code='proposal_closed')
    nego = proposal.negotiation
    if nego.status != Negotiation.Status.OPEN:
        raise OfferError('Négociation déjà clôturée.', code='nego_locked')
    if actor.id == proposal.author_id:
        raise OfferError('Une proposition ne peut être acceptée que par son destinataire.', code='same_author')
    if actor.id not in (nego.client_id, nego.provider_id):
        raise OfferError('Non autorisé.', code='forbidden')

    # Contrôle min_price côté prestataire pour catalogue
    if nego.subject_type == Negotiation.SubjectType.CATALOG_SERVICE and nego.service_id:
        service = nego.service
        if service.min_price is not None and proposal.amount < service.min_price:
            if actor.id == nego.provider_id:
                raise OfferError(
                    'Ce montant est inférieur à votre prix minimum configuré.',
                    code='below_min_price',
                )
            # Le client accepte une prop prestataire déjà >= min en principe

    proposal.status = PriceProposal.Status.ACCEPTED
    proposal.responded_at = timezone.now()
    proposal.save(update_fields=['status', 'responded_at'])

    PriceProposal.objects.filter(
        negotiation=nego,
        status=PriceProposal.Status.PENDING,
    ).exclude(pk=proposal.pk).update(
        status=PriceProposal.Status.SUPERSEDED,
        responded_at=timezone.now(),
    )

    nego.status = Negotiation.Status.AGREED
    nego.final_price = proposal.amount
    nego.locked_at = timezone.now()
    nego.save(update_fields=['status', 'final_price', 'locked_at', 'updated_at'])

    if nego.subject_type == Negotiation.SubjectType.MISSION_OFFER and nego.offer_id:
        offer = nego.offer
        offer.price = proposal.amount
        offer.status = Offer.Status.NEGOTIATING  # reste sélectionnable au prix négocié
        offer.save(update_fields=['price', 'status', 'updated_at'])
        if offer.application_id:
            offer.application.proposed_price = proposal.amount
            offer.application.save(update_fields=['proposed_price', 'updated_at'])
        # Auto-sélection si le client accepte
        if actor.id == nego.client_id:
            return select_offer(offer=offer, client=actor)
        # Prestataire a accepté la prop client → le client doit encore « choisir »
        agreement = Agreement.objects.create(
            negotiation=nego,
            mission=offer.mission,
            offer=offer,
            client=nego.client,
            provider=nego.provider,
            final_price=proposal.amount,
            currency=proposal.currency,
            includes_snapshot=offer.solution_description,
            conditions_snapshot=offer.conditions,
        )
        from apps.finance.services import record_agreement_finance
        record_agreement_finance(mission=offer.mission, provider=nego.provider)
        return agreement

    # Catalogue négociable → créer la mission
    service = nego.service
    mission = _create_negotiated_catalog_mission(
        service=service,
        client=nego.client,
        final_price=proposal.amount,
    )
    nego.mission = mission
    nego.save(update_fields=['mission', 'updated_at'])

    agreement = Agreement.objects.create(
        negotiation=nego,
        mission=mission,
        client=nego.client,
        provider=nego.provider,
        final_price=proposal.amount,
        currency=proposal.currency,
        includes_snapshot=service.includes,
        conditions_snapshot=service.conditions,
    )
    from apps.finance.services import record_agreement_finance
    record_agreement_finance(mission=mission, provider=nego.provider)
    return agreement


def _create_negotiated_catalog_mission(*, service: Service, client, final_price: Decimal) -> Mission:
    delay_hours = service.execution_delay_hours or 24
    deadline = timezone.now() + timedelta(hours=delay_hours)
    auto_accept = bool(service.auto_accept_orders)
    status = Mission.Status.ACCEPTED if auto_accept else Mission.Status.PENDING

    mission = Mission.objects.create(
        client=client,
        provider=service.provider,
        assigned_enterprise=service.enterprise,
        category=service.category,
        title=service.title,
        description=service.description,
        pickup_address=service.service_area or client.address or '',
        pickup_latitude=service.latitude,
        pickup_longitude=service.longitude,
        delivery_address=service.service_area or client.address or '',
        budget=final_price,
        final_price=final_price,
        currency=service.currency or 'XOF',
        deadline=deadline,
        expected_duration=service.estimated_duration_minutes or 60,
        status=status,
        listing_mode=Mission.ListingMode.INVITE_ONLY,
        source_service=service,
        pricing_mode=Mission.PricingMode.CATALOG_NEGOTIABLE,
        provider_booking_confirmed=auto_accept,
        provider_booking_confirmed_at=timezone.now() if auto_accept else None,
    )
    MissionStatusHistory.objects.create(
        mission=mission,
        old_status='',
        new_status=status,
        changed_by=client,
        reason=f'Accord négocié catalogue — {final_price} {mission.currency}',
    )
    Service.objects.filter(pk=service.pk).update(orders_count=service.orders_count + 1)
    return mission


@transaction.atomic
def cancel_negotiation(*, negotiation: Negotiation, actor) -> Negotiation:
    if actor.id not in (negotiation.client_id, negotiation.provider_id):
        raise OfferError('Non autorisé.', code='forbidden')
    if negotiation.status != Negotiation.Status.OPEN:
        raise OfferError('Négociation déjà clôturée.', code='nego_locked')
    negotiation.status = Negotiation.Status.CANCELLED
    negotiation.save(update_fields=['status', 'updated_at'])
    PriceProposal.objects.filter(
        negotiation=negotiation,
        status=PriceProposal.Status.PENDING,
    ).update(status=PriceProposal.Status.SUPERSEDED, responded_at=timezone.now())
    return negotiation


@transaction.atomic
def propose_amendment(*, agreement: Agreement, proposer, data: dict) -> AgreementAmendment:
    if agreement.status != Agreement.Status.ACTIVE:
        raise OfferError('Seul un accord actif peut être amendé.', code='agreement_inactive')
    if proposer.id not in (agreement.client_id, agreement.provider_id):
        raise OfferError('Non autorisé.', code='forbidden')
    mission = agreement.mission
    if mission.status in (
        Mission.Status.COMPLETED, Mission.Status.CANCELLED,
        Mission.Status.DISPUTED, Mission.Status.EXPIRED,
    ):
        raise OfferError('Mission non amendable dans cet état.', code='bad_status')

    pending = AgreementAmendment.objects.filter(
        agreement=agreement, status=AgreementAmendment.Status.PENDING,
    ).exists()
    if pending:
        raise OfferError('Un avenant est déjà en attente.', code='amendment_pending')

    reason = (data.get('reason') or '').strip()
    if not reason:
        raise OfferError('Motif d\'avenant requis.', code='reason_required')

    return AgreementAmendment.objects.create(
        agreement=agreement,
        proposed_by=proposer,
        new_price=data.get('new_price'),
        new_includes=data.get('new_includes') or '',
        new_conditions=data.get('new_conditions') or '',
        reason=reason,
        status=AgreementAmendment.Status.PENDING,
    )


@transaction.atomic
def respond_amendment(*, amendment: AgreementAmendment, actor, accept: bool, message: str = '') -> Agreement:
    if amendment.status != AgreementAmendment.Status.PENDING:
        raise OfferError('Avenant déjà traité.', code='amendment_closed')
    agreement = amendment.agreement
    if actor.id not in (agreement.client_id, agreement.provider_id):
        raise OfferError('Non autorisé.', code='forbidden')
    if actor.id == amendment.proposed_by_id:
        raise OfferError('Le destinataire seul peut accepter ou refuser.', code='same_author')

    amendment.responded_by = actor
    amendment.responded_at = timezone.now()
    amendment.response_message = message or ''

    if not accept:
        amendment.status = AgreementAmendment.Status.REFUSED
        amendment.save()
        return agreement

    amendment.status = AgreementAmendment.Status.ACCEPTED
    amendment.save()

    # Supercede old agreement, create new version
    agreement.status = Agreement.Status.SUPERSEDED
    agreement.save(update_fields=['status'])

    new_price = amendment.new_price if amendment.new_price is not None else agreement.final_price
    new_agreement = Agreement.objects.create(
        negotiation=agreement.negotiation,
        mission=agreement.mission,
        offer=agreement.offer,
        client=agreement.client,
        provider=agreement.provider,
        final_price=new_price,
        currency=agreement.currency,
        includes_snapshot=amendment.new_includes or agreement.includes_snapshot,
        conditions_snapshot=amendment.new_conditions or agreement.conditions_snapshot,
        version=agreement.version + 1,
        status=Agreement.Status.ACTIVE,
    )

    mission = agreement.mission
    old_status = mission.status
    mission.final_price = new_price
    mission.budget = new_price
    mission.save(update_fields=['final_price', 'budget', 'updated_at'])
    MissionStatusHistory.objects.create(
        mission=mission,
        old_status=old_status,
        new_status=mission.status,
        changed_by=actor,
        reason=f'Avenant v{new_agreement.version} accepté — {new_price} {mission.currency}. {amendment.reason}',
    )

    from apps.finance.services import record_agreement_finance
    record_agreement_finance(mission=mission, provider=agreement.provider)
    return new_agreement
