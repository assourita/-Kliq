"""Création d'une mission à partir d'un service catalogue (Mode A — prix fixe)."""

from decimal import Decimal
from datetime import timedelta

from django.db import transaction
from django.utils import timezone

from apps.missions.models import Mission, MissionStatusHistory
from .models import Service, ServiceOption


class CatalogOrderError(Exception):
    def __init__(self, message, code='order_error'):
        self.message = message
        self.code = code
        super().__init__(message)


@transaction.atomic
def create_fixed_price_order(*, service: Service, client, data: dict) -> Mission:
    if service.pricing_type != Service.PricingType.FIXED:
        raise CatalogOrderError(
            'Seuls les services à prix fixe peuvent être commandés directement '
            '(négociation / devis : phases suivantes).',
            code='pricing_type_not_supported',
        )
    if service.status != Service.Status.ACTIVE:
        raise CatalogOrderError('Ce service n\'est pas disponible.', code='service_inactive')
    if client.id == service.provider_id:
        raise CatalogOrderError('Vous ne pouvez pas commander votre propre service.', code='self_order')

    option_ids = data.get('option_ids') or []
    options = list(
        ServiceOption.objects.filter(service=service, is_active=True, id__in=option_ids)
    )
    required = list(service.options.filter(is_active=True, is_required=True))
    selected_ids = {o.id for o in options}
    missing_required = [o for o in required if o.id not in selected_ids]
    if missing_required:
        names = ', '.join(o.name for o in missing_required)
        raise CatalogOrderError(
            f'Options obligatoires manquantes : {names}',
            code='required_options',
        )

    options_total = sum((o.price for o in options), Decimal('0'))
    total = Decimal(service.price) + options_total
    if total <= 0:
        raise CatalogOrderError('Montant de commande invalide.', code='invalid_amount')

    scheduled_at = data.get('scheduled_at')
    delay_hours = service.execution_delay_hours or 24
    if scheduled_at:
        deadline = scheduled_at + timedelta(hours=delay_hours)
    else:
        deadline = timezone.now() + timedelta(hours=delay_hours)

    address = (data.get('address') or '').strip() or service.service_area or client.address or ''
    city = (data.get('city') or '').strip() or service.city or client.city or 'Bamako'
    notes = (data.get('notes') or '').strip()

    description_parts = [service.description]
    if notes:
        description_parts.append(f'\n\nNotes client :\n{notes}')
    if options:
        opt_lines = '\n'.join(f'- {o.name} (+{o.price} {service.currency})' for o in options)
        description_parts.append(f'\n\nOptions sélectionnées :\n{opt_lines}')

    auto_accept = bool(service.auto_accept_orders)
    status = Mission.Status.ACCEPTED if auto_accept else Mission.Status.PENDING

    mission = Mission.objects.create(
        client=client,
        provider=service.provider,
        assigned_enterprise=service.enterprise,
        category=service.category,
        title=service.title,
        description=''.join(description_parts).strip(),
        pickup_address=address,
        pickup_latitude=data.get('latitude') if data.get('latitude') is not None else service.latitude,
        pickup_longitude=data.get('longitude') if data.get('longitude') is not None else service.longitude,
        delivery_address=address,
        budget=total,
        final_price=total,
        currency=service.currency or 'XOF',
        deadline=deadline,
        expected_duration=service.estimated_duration_minutes or 60,
        status=status,
        listing_mode=Mission.ListingMode.INVITE_ONLY,
        source_service=service,
        pricing_mode=Mission.PricingMode.CATALOG_FIXED,
        catalog_options={
            'items': [
                {'id': str(o.id), 'name': o.name, 'price': str(o.price)}
                for o in options
            ],
            'options_total': str(options_total),
            'base_price': str(service.price),
        },
        booking_notes=notes,
        provider_booking_confirmed=auto_accept,
        provider_booking_confirmed_at=timezone.now() if auto_accept else None,
    )

    MissionStatusHistory.objects.create(
        mission=mission,
        old_status='',
        new_status=status,
        changed_by=client,
        reason='Commande catalogue prix fixe',
    )

    Service.objects.filter(pk=service.pk).update(orders_count=service.orders_count + 1)

    from apps.common.africa_config import is_direct_payment
    if not is_direct_payment():
        # Paiement direct : ni caution ni commission sur la mission (client et
        # prestataire se paient entre eux à la fin).
        from apps.finance.services import record_agreement_finance
        record_agreement_finance(mission=mission, provider=service.provider)

    return mission


@transaction.atomic
def confirm_catalog_booking(*, mission: Mission, provider) -> Mission:
    """Le prestataire confirme sa disponibilité pour une commande catalogue."""
    if mission.pricing_mode != Mission.PricingMode.CATALOG_FIXED:
        raise CatalogOrderError('Cette mission n\'est pas une commande catalogue.', code='not_catalog')
    if mission.provider_id != provider.id:
        raise CatalogOrderError('Seul le prestataire assigné peut confirmer.', code='forbidden')
    if mission.status not in (Mission.Status.PENDING, Mission.Status.ACCEPTED):
        raise CatalogOrderError('Statut incompatible avec une confirmation.', code='bad_status')
    if mission.provider_booking_confirmed:
        return mission

    old = mission.status
    mission.provider_booking_confirmed = True
    mission.provider_booking_confirmed_at = timezone.now()
    if mission.status == Mission.Status.PENDING:
        mission.status = Mission.Status.ACCEPTED
    mission.save(update_fields=[
        'provider_booking_confirmed',
        'provider_booking_confirmed_at',
        'status',
        'updated_at',
    ])
    if old != mission.status:
        MissionStatusHistory.objects.create(
            mission=mission,
            old_status=old,
            new_status=mission.status,
            changed_by=provider,
            reason='Confirmation de disponibilité (commande catalogue)',
        )
    return mission
