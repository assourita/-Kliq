"""Semaine 3 du paiement direct : signalements, sanctions graduées, abonnements et quota."""
from datetime import timedelta
from decimal import Decimal

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.missions.models import Mission, MissionApplication
from apps.reports.models import Report
from apps.reputation.models import ReputationPenalty
from apps.subscriptions.models import Purchase
from apps.users.kyc_access import KYC_ACCESS_SUSPENDED, get_kyc_access_status
from apps.users.models import User


@pytest.fixture
def direct_mode(settings):
    settings.PAYMENT_MODE = 'direct'


@pytest.fixture
def admin_user(db):
    return User.objects.create_user(
        username='admin_test', email='admin@test.ml', password='x', is_staff=True, user_type='admin',
    )


def _mission(client_user, provider_user, category, *, status=Mission.Status.COMPLETED, completed_hours_ago=100):
    return Mission.objects.create(
        client=client_user, provider=provider_user, category=category,
        title='Mission', description='Description', budget=Decimal('5000'),
        deadline=timezone.now() + timedelta(days=1), status=status,
        completed_at=timezone.now() - timedelta(hours=completed_hours_ago) if status == Mission.Status.COMPLETED else None,
    )


def _report(api, reporter, reported, mission=None, reason='behavior'):
    api.force_authenticate(reporter)
    payload = {
        'reported_user_id': str(reported.id),
        'reason': reason,
        'description': 'Le client ne répond plus et refuse de payer le travail fait.',
    }
    if mission:
        payload['mission_id'] = str(mission.id)
    return api.post('/api/reports/', payload, format='json')


# ── Signalements ───────────────────────────────────────────────────────────

@pytest.mark.django_db
def test_provider_reports_unpaid_mission(client_user, provider_user, category):
    mission = _mission(client_user, provider_user, category)
    res = _report(APIClient(), provider_user, client_user, mission, reason='unpaid')
    assert res.status_code == 201, res.data
    report = Report.objects.get()
    assert report.status == Report.Status.OPEN and report.mission == mission


@pytest.mark.django_db
def test_unpaid_report_rules(client_user, provider_user, category):
    api = APIClient()
    recent = _mission(client_user, provider_user, category, completed_hours_ago=2)
    res = _report(api, provider_user, client_user, recent, reason='unpaid')
    assert res.status_code == 400 and res.data['code'] == 'too_early'

    confirmed = _mission(client_user, provider_user, category)
    confirmed.direct_payment_confirmed_at = timezone.now()
    confirmed.save(update_fields=['direct_payment_confirmed_at'])
    res = _report(api, provider_user, client_user, confirmed, reason='unpaid')
    assert res.data['code'] == 'already_paid'

    other = _mission(client_user, provider_user, category)
    res = _report(api, client_user, provider_user, other, reason='unpaid')
    assert res.data['code'] == 'not_provider'


@pytest.mark.django_db
def test_report_requires_mission_party_and_no_duplicate(client_user, provider_user, enterprise_user, category):
    api = APIClient()
    mission = _mission(client_user, provider_user, category)
    res = _report(api, enterprise_user, provider_user, mission)
    assert res.data['code'] == 'not_party'

    assert _report(api, client_user, provider_user, mission).status_code == 201
    res = _report(api, client_user, provider_user, mission)
    assert res.data['code'] == 'duplicate'

    res = _report(api, client_user, client_user)
    assert res.data['code'] == 'self_report'


@pytest.mark.django_db
def test_reported_user_does_not_see_reporter(client_user, provider_user, category):
    api = APIClient()
    _report(api, client_user, provider_user)
    api.force_authenticate(provider_user)
    data = api.get('/api/reports/').data
    rows = data['results'] if isinstance(data, dict) else data
    assert len(rows) == 1 and rows[0]['reporter'] is None and 'admin_note' not in rows[0]


@pytest.mark.django_db
def test_only_admin_decides(client_user, provider_user):
    api = APIClient()
    report_id = _report(api, client_user, provider_user).data['id']
    res = api.post(f'/api/reports/{report_id}/decide/', {'founded': True}, format='json')
    assert res.status_code == 403


# ── Sanctions graduées ─────────────────────────────────────────────────────

@pytest.mark.django_db
def test_graduated_sanctions(client_user, provider_user, admin_user, category):
    api = APIClient()

    def found(reason):
        mission = _mission(client_user, provider_user, category)
        report_id = _report(api, client_user, provider_user, mission, reason=reason).data['id']
        api.force_authenticate(admin_user)
        res = api.post(f'/api/reports/{report_id}/decide/', {'founded': True, 'note': 'Preuves claires'}, format='json')
        assert res.status_code == 200, res.data
        provider_user.refresh_from_db()
        return res.data['sanction']

    assert found('no_show') == 'warning'
    assert provider_user.is_active and not provider_user.suspended_until

    assert found('behavior') == 'suspension'
    assert provider_user.suspended_until > timezone.now() + timedelta(days=6)
    assert get_kyc_access_status(provider_user, role='provider') == KYC_ACCESS_SUSPENDED

    assert found('fraud') == 'ban'
    assert not provider_user.is_active
    assert ReputationPenalty.objects.filter(user=provider_user).count() == 3


@pytest.mark.django_db
def test_unfounded_report_has_no_sanction(client_user, provider_user, admin_user):
    api = APIClient()
    report_id = _report(api, client_user, provider_user).data['id']
    api.force_authenticate(admin_user)
    res = api.post(f'/api/reports/{report_id}/decide/', {'founded': False}, format='json')
    assert res.data['status'] == 'unfounded' and res.data['sanction'] == ''
    assert not ReputationPenalty.objects.filter(user=provider_user).exists()
    res = api.post(f'/api/reports/{report_id}/decide/', {'founded': True}, format='json')
    assert res.data['code'] == 'already_decided'


# ── Abonnements, mises en avant et quota ───────────────────────────────────

def _buy(api, user, kind, **extra):
    api.force_authenticate(user)
    return api.post('/api/subscriptions/purchases/', {
        'kind': kind, 'phone_number': '+22370000000', 'operator': 'orange', **extra,
    }, format='json')


@pytest.mark.django_db
def test_subscriptions_need_direct_mode(provider_user):
    res = _buy(APIClient(), provider_user, 'provider_pro')
    assert res.status_code == 400 and res.data['code'] == 'not_direct_mode'


@pytest.mark.django_db
def test_provider_buys_pro_and_renewal_extends(direct_mode, provider_user):
    api = APIClient()
    res = _buy(api, provider_user, 'provider_pro')
    assert res.status_code == 201, res.data
    assert res.data['status'] == 'paid' and Decimal(res.data['amount']) == Decimal('3000')
    first_end = Purchase.objects.get(pk=res.data['id']).ends_at

    res = _buy(api, provider_user, 'provider_pro')
    second = Purchase.objects.get(pk=res.data['id'])
    assert second.starts_at == first_end
    assert (second.ends_at - first_end).days == 30

    offers = api.get('/api/subscriptions/offers/').data
    assert offers['active_subscription']['kind'] == 'provider_pro'
    assert offers['quota']['unlimited'] is True


@pytest.mark.django_db
def test_wrong_plan_is_refused(direct_mode, provider_user, client_user):
    api = APIClient()
    assert _buy(api, provider_user, 'enterprise_pro').status_code == 403
    assert _buy(api, client_user, 'provider_pro').status_code == 403


@pytest.mark.django_db
def test_free_application_quota(direct_mode, settings, client_user, provider_user, category):
    settings.DIRECT_MODE_FREE_APPLICATIONS = 2
    api = APIClient()
    missions = [
        Mission.objects.create(
            client=client_user, category=category, title=f'M{i}', description='D', budget=Decimal('5000'),
            deadline=timezone.now() + timedelta(days=2), status=Mission.Status.FUNDED,
        )
        for i in range(3)
    ]
    for m in missions[:2]:
        MissionApplication.objects.create(mission=m, provider=provider_user)

    api.force_authenticate(provider_user)
    res = api.post(f'/api/missions/{missions[2].id}/apply/', {'message': 'Dispo'}, format='json')
    assert res.status_code == 403 and res.data['code'] == 'quota_reached'

    _buy(api, provider_user, 'provider_pro')
    api.force_authenticate(provider_user)
    res = api.post(f'/api/missions/{missions[2].id}/apply/', {'message': 'Dispo'}, format='json')
    assert res.status_code in (200, 201), res.data


@pytest.mark.django_db
def test_boosted_mission_is_listed_first(direct_mode, client_user, provider_user, category):
    api = APIClient()
    older = Mission.objects.create(
        client=client_user, category=category, title='Ancienne', description='D', budget=Decimal('5000'),
        deadline=timezone.now() + timedelta(days=2), status=Mission.Status.FUNDED,
    )
    Mission.objects.create(
        client=client_user, category=category, title='Récente', description='D', budget=Decimal('5000'),
        deadline=timezone.now() + timedelta(days=2), status=Mission.Status.FUNDED,
    )
    res = _buy(api, client_user, 'mission_boost', mission_id=str(older.id))
    assert res.status_code == 201, res.data

    api.force_authenticate(provider_user)
    data = api.get('/api/missions/available/?role=provider').data
    rows = data['results'] if isinstance(data, dict) else data
    assert rows[0]['id'] == str(older.id) and rows[0]['is_boosted'] is True

    api.force_authenticate(client_user)
    detail = api.get(f'/api/missions/{older.id}/').data
    assert detail['boosted_until'] is not None


@pytest.mark.django_db
def test_only_owner_boosts_open_mission(direct_mode, client_user, provider_user, category):
    api = APIClient()
    assigned = _mission(client_user, provider_user, category, status=Mission.Status.ACCEPTED)
    assert _buy(api, client_user, 'mission_boost', mission_id=str(assigned.id)).data['code'] == 'mission_not_open'
    assert _buy(api, provider_user, 'mission_boost', mission_id=str(assigned.id)).status_code == 403


@pytest.mark.django_db
def test_offer_path_respects_quota(direct_mode, settings, client_user, provider_user, category):
    settings.DIRECT_MODE_FREE_APPLICATIONS = 0
    mission = Mission.objects.create(
        client=client_user, category=category, title='Offre', description='D', budget=Decimal('5000'),
        deadline=timezone.now() + timedelta(days=2), status=Mission.Status.FUNDED,
    )
    api = APIClient()
    api.force_authenticate(provider_user)
    res = api.post('/api/offers/offers/submit/', {'mission_id': str(mission.id), 'price': 5000}, format='json')
    assert res.status_code == 400 and res.data['code'] == 'quota_reached'


@pytest.mark.django_db
def test_admin_summary(direct_mode, provider_user, client_user, admin_user):
    api = APIClient()
    _buy(api, provider_user, 'provider_pro')
    _report(api, client_user, provider_user)
    api.force_authenticate(provider_user)
    assert api.get('/api/subscriptions/admin-summary/').status_code == 403
    api.force_authenticate(admin_user)
    data = api.get('/api/subscriptions/admin-summary/').data
    assert data['revenue_month'] == 3000 and data['active_subscriptions'] == 1 and data['reports_open'] == 1


@pytest.mark.django_db
def test_direct_mode_has_no_commission_nor_guarantee(direct_mode, category):
    from apps.finance.services import compute_commission, evaluate_guarantee_from_rule
    assert compute_commission(10000).platform_fee == 0
    assert evaluate_guarantee_from_rule(category=category, amount=Decimal('10000')).required is False


@pytest.mark.django_db
def test_direct_dispute_resolution_moves_no_money(direct_mode, client_user, provider_user, admin_user, category):
    from apps.disputes.models import Dispute
    mission = _mission(client_user, provider_user, category, status=Mission.Status.DISPUTED)
    dispute = Dispute.objects.create(
        mission=mission, plaintiff=client_user, defendant=provider_user,
        reason=Dispute.Reason.choices[0][0], description='Travail non terminé', requested_resolution='Annuler',
    )
    api = APIClient()
    api.force_authenticate(admin_user)
    res = api.post(f'/api/disputes/{dispute.id}/resolve/', {
        'decision': 'client_wins', 'decision_reason': 'Preuves insuffisantes du prestataire.',
        'client_refund_amount': 5000,
    }, format='json')
    assert res.status_code == 200, res.data
    dispute.refresh_from_db()
    mission.refresh_from_db()
    assert dispute.client_refund_amount == 0
    assert mission.status == Mission.Status.CANCELLED
