"""BlockTask 2.0 Phase 5 — avenants, contestation caution, demande de correction."""

from decimal import Decimal
from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.finance.models import Guarantee
from apps.finance.services import record_agreement_finance, mark_guarantee_held
from apps.missions.models import Mission
from apps.offers.models import Agreement, Offer
from apps.payments.models import UserPaymentMethod
from apps.users.models import User


@pytest.fixture
def api():
    return APIClient()


@pytest.fixture
def ready_provider(provider_user):
    profile = provider_user.provider_profile
    profile.skills = ['réparation']
    profile.categories = ['repair']
    profile.save(update_fields=['skills', 'categories'])
    UserPaymentMethod.objects.get_or_create(
        user=provider_user,
        defaults={
            'type': UserPaymentMethod.Type.MOBILE_MONEY,
            'operator': 'orange',
            'phone_number': '+22370005678',
            'is_active': True,
            'is_default': True,
        },
    )
    return provider_user


@pytest.fixture
def admin_user(db):
    return User.objects.create_user(
        username='admin_phase5',
        email='admin_phase5@test.ml',
        password='testpass123',
        user_type='admin',
        is_staff=True,
        email_verified=True,
    )


@pytest.fixture
def submitted_mission(db, client_user, ready_provider, category):
    return Mission.objects.create(
        client=client_user,
        provider=ready_provider,
        category=category,
        title='Mission soumise',
        description='Preuves envoyées',
        budget=Decimal('15000'),
        final_price=Decimal('15000'),
        currency='XOF',
        deadline=timezone.now() + timedelta(days=1),
        status=Mission.Status.SUBMITTED,
        pickup_address='Bamako',
    )


@pytest.mark.django_db
def test_request_revision(api, client_user, ready_provider, submitted_mission):
    api.force_authenticate(client_user)
    res = api.post(
        f'/api/missions/{submitted_mission.id}/request-revision/',
        {'reason': 'Photo floue, merci de recommencer'},
        format='json',
    )
    assert res.status_code == 200, res.data
    submitted_mission.refresh_from_db()
    assert submitted_mission.status == Mission.Status.IN_PROGRESS
    assert submitted_mission.revision_requested is True
    assert submitted_mission.revision_count == 1


@pytest.mark.django_db
def test_amendment_flow(api, client_user, ready_provider, category):
    mission = Mission.objects.create(
        client=client_user,
        provider=ready_provider,
        category=category,
        title='Mission accord',
        description='Test avenant',
        budget=Decimal('10000'),
        final_price=Decimal('10000'),
        currency='XOF',
        deadline=timezone.now() + timedelta(days=2),
        status=Mission.Status.ACCEPTED,
        pickup_address='Bamako',
    )
    agreement = Agreement.objects.create(
        mission=mission,
        client=client_user,
        provider=ready_provider,
        final_price=Decimal('10000'),
        currency='XOF',
        status=Agreement.Status.ACTIVE,
        version=1,
    )

    api.force_authenticate(client_user)
    amend = api.post(f'/api/offers/agreements/{agreement.id}/amend/', {
        'new_price': '12000',
        'reason': 'Travaux supplémentaires convenus',
        'new_includes': 'Pièce de rechange',
    }, format='json')
    assert amend.status_code == 201, amend.data
    amendment_id = amend.data['id']

    api.force_authenticate(ready_provider)
    accept = api.post(f'/api/offers/amendments/{amendment_id}/accept/', {
        'message': 'OK pour moi',
    }, format='json')
    assert accept.status_code == 200, accept.data
    assert accept.data['version'] == 2
    assert Decimal(accept.data['final_price']) == Decimal('12000')
    assert accept.data['status'] == 'active'

    agreement.refresh_from_db()
    assert agreement.status == Agreement.Status.SUPERSEDED
    mission.refresh_from_db()
    assert Decimal(mission.final_price) == Decimal('12000')


@pytest.mark.django_db
def test_guarantee_contest_and_admin_resolve(api, client_user, ready_provider, admin_user, category):
    mission = Mission.objects.create(
        client=client_user,
        provider=ready_provider,
        category=category,
        title='Mission caution',
        description='Test contest',
        budget=Decimal('20000'),
        final_price=Decimal('20000'),
        currency='XOF',
        deadline=timezone.now() + timedelta(days=1),
        status=Mission.Status.COMPLETED,
        pickup_address='Bamako',
        required_deposit=Decimal('2000'),
        deposit_paid=True,
    )
    record_agreement_finance(mission=mission, provider=ready_provider)
    mark_guarantee_held(mission, amount=Decimal('2000'))
    from apps.finance.services import mark_guarantee_released
    mark_guarantee_released(mission, forfeited=Decimal('2000'), reason='Retard')

    g = Guarantee.objects.get(mission=mission)
    assert g.status == Guarantee.Status.FORFEITED

    api.force_authenticate(ready_provider)
    contest = api.post(f'/api/finance/guarantees/{g.id}/contest/', {
        'reason': 'La retenue est injustifiée, j\'ai des preuves de livraison.',
    }, format='json')
    assert contest.status_code == 200, contest.data
    assert contest.data['contest_status'] == 'open'
    assert contest.data['status'] == 'disputed'

    api.force_authenticate(admin_user)
    resolve = api.post(f'/api/finance/guarantees/{g.id}/resolve-contest/', {
        'uphold': True,
        'resolution': 'Preuves acceptées, restitution ordonnée',
    }, format='json')
    assert resolve.status_code == 200, resolve.data
    assert resolve.data['contest_status'] == 'upheld'
