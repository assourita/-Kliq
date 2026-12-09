"""BlockTask 2.0 Phase 4 — caution conditionnelle, commission, ledger."""

from decimal import Decimal
from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.catalog.models import Service
from apps.common.models import PlatformSettings
from apps.finance.models import Guarantee, LedgerEntry
from apps.finance.services import (
    compute_commission,
    evaluate_guarantee_from_rule,
    record_agreement_finance,
)
from apps.missions.models import Mission, Category
from apps.payments.models import UserPaymentMethod


@pytest.fixture
def api():
    return APIClient()


@pytest.fixture
def ready_provider(provider_user):
    profile = provider_user.provider_profile
    profile.skills = ['plomberie']
    profile.categories = ['repair']
    profile.reputation_score = 50
    profile.save(update_fields=['skills', 'categories', 'reputation_score'])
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


@pytest.mark.django_db
def test_commission_uses_platform_settings():
    settings = PlatformSettings.get_solo()
    settings.service_fee_percent = Decimal('5.00')
    settings.save()
    c = compute_commission(Decimal('10000'), 'XOF')
    assert c.platform_fee == Decimal('500')
    assert c.provider_amount == Decimal('9500')


@pytest.mark.django_db
def test_guarantee_none_for_no_deposit_category(category):
    # Forcer une catégorie sans caution si possible
    cat, _ = Category.objects.get_or_create(
        slug='courses-courses',
        defaults={'name': 'Courses', 'is_active': True},
    )
    # Si la règle n'existe pas, DEFAULT peut exiger une caution — on teste evaluate_from_rule
    # avec un slug connu sans caution dans category_rules
    from apps.missions.category_rules import CATEGORY_RULES
    none_slug = next(
        (s for s, r in CATEGORY_RULES.items() if not r.requires_deposit or r.deposit_mode == 'none'),
        None,
    )
    assert none_slug
    cat, _ = Category.objects.get_or_create(slug=none_slug, defaults={'name': none_slug, 'is_active': True})
    ev = evaluate_guarantee_from_rule(category=cat, amount=Decimal('5000'))
    assert ev.required is False
    assert ev.amount == Decimal('0')


@pytest.mark.django_db
def test_guarantee_required_for_risky_category():
    from apps.missions.category_rules import CATEGORY_RULES
    risky = next(
        (s for s, r in CATEGORY_RULES.items() if r.requires_deposit and r.deposit_mode == 'percent_budget'),
        None,
    )
    assert risky
    cat, _ = Category.objects.get_or_create(slug=risky, defaults={'name': risky, 'is_active': True})
    ev = evaluate_guarantee_from_rule(category=cat, amount=Decimal('20000'))
    assert ev.required is True
    assert ev.amount > 0
    assert ev.reason


@pytest.mark.django_db
def test_preview_finance_api(api, client_user, ready_provider):
    from apps.missions.category_rules import CATEGORY_RULES
    risky = next(
        (s for s, r in CATEGORY_RULES.items() if r.requires_deposit and r.deposit_mode == 'percent_budget'),
        None,
    )
    cat, _ = Category.objects.get_or_create(slug=risky, defaults={'name': risky, 'is_active': True})
    api.force_authenticate(client_user)
    res = api.post('/api/finance/preview/', {
        'amount': '20000',
        'category_id': str(cat.id),
        'provider_id': str(ready_provider.id),
        'currency': 'XOF',
    }, format='json')
    assert res.status_code == 200, res.data
    assert 'commission' in res.data
    assert 'guarantee' in res.data
    assert Decimal(res.data['commission']['gross_amount']) == Decimal('20000')


@pytest.mark.django_db
def test_select_offer_creates_guarantee_and_ledger(api, client_user, ready_provider, category):
    from apps.missions.category_rules import CATEGORY_RULES
    # Utiliser une catégorie à caution
    risky = next(
        (s for s, r in CATEGORY_RULES.items() if r.requires_deposit and r.deposit_mode == 'percent_budget'),
        None,
    )
    cat, _ = Category.objects.get_or_create(slug=risky, defaults={'name': risky, 'is_active': True})
    mission = Mission.objects.create(
        client=client_user,
        category=cat,
        title='Mission budget',
        description='Test finance',
        budget=Decimal('20000'),
        currency='XOF',
        deadline=timezone.now() + timedelta(days=2),
        status=Mission.Status.PENDING,
        pricing_mode=Mission.PricingMode.CLIENT_BUDGET,
        pickup_address='Bamako',
    )
    api.force_authenticate(ready_provider)
    offer = api.post('/api/offers/offers/submit/', {
        'mission_id': str(mission.id),
        'price': '18000',
        'solution_description': 'OK',
    }, format='json')
    assert offer.status_code == 201, offer.data

    api.force_authenticate(client_user)
    sel = api.post(f'/api/offers/offers/{offer.data["id"]}/select/')
    assert sel.status_code == 200, sel.data
    assert sel.data.get('finance') is not None

    mission.refresh_from_db()
    assert Guarantee.objects.filter(mission=mission).exists()
    g = Guarantee.objects.get(mission=mission)
    assert g.required is True
    assert g.amount == mission.required_deposit
    assert LedgerEntry.objects.filter(mission=mission).exists()

    summary = api.get(f'/api/finance/missions/{mission.id}/summary/')
    assert summary.status_code == 200
    assert summary.data['guarantee']['required'] is True


@pytest.mark.django_db
def test_catalog_order_syncs_finance(api, client_user, ready_provider, category):
    service = Service.objects.create(
        provider=ready_provider,
        category=category,
        title='Diag fixe',
        description='Test',
        pricing_type=Service.PricingType.FIXED,
        price=Decimal('5000'),
        status=Service.Status.ACTIVE,
        auto_accept_orders=True,
    )
    api.force_authenticate(client_user)
    res = api.post(f'/api/catalog/services/{service.id}/order/', {
        'address': 'Hamdallaye',
    }, format='json')
    assert res.status_code == 201, res.data
    mission = Mission.objects.get(pk=res.data['id'])
    assert Guarantee.objects.filter(mission=mission).exists()
