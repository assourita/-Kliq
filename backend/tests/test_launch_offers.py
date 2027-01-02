"""Offre Client régulier, période de lancement gratuite, rappels, bilan, partage."""
from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.notifications.models import Notification
from apps.subscriptions.models import Purchase
from apps.subscriptions.tasks import send_monthly_summaries, send_reminders
from apps.users.models import User


@pytest.fixture(autouse=True)
def _direct(settings):
    settings.PAYMENT_MODE = 'direct'
    settings.LAUNCH_FREE_UNTIL = ''


def _api(user):
    c = APIClient()
    c.force_authenticate(user)
    return c


def _buy(user, kind):
    return _api(user).post('/api/subscriptions/purchases/', {
        'kind': kind, 'phone_number': '+22370001234', 'operator': 'orange', 'otp': '1234'}, format='json')


def _paid(user, kind, days_left):
    now = timezone.now()
    return Purchase.objects.create(
        user=user, kind=kind, amount=1, duration_days=30, status='paid',
        starts_at=now - timedelta(days=5), ends_at=now + timedelta(days=days_left),
    )


def test_client_regular_offer(client_user, enterprise_user, settings):
    settings.CLIENT_REGULAR_WHATSAPP = '+223 76 00 00 00'
    offers = _api(client_user).get('/api/subscriptions/offers/').data
    assert offers['kinds'] == ['client_regular'] and offers['client_regular'] is None
    res = _buy(client_user, 'client_regular')
    assert res.status_code == 201 and res.data['status'] == 'paid' and int(float(res.data['amount'])) == 20000
    offers = _api(client_user).get('/api/subscriptions/offers/').data
    assert offers['client_regular']['whatsapp_url'] == 'https://wa.me/22376000000'
    assert offers['client_regular']['summary']['published'] == 0
    assert offers['quota']['unlimited'] is False  # ne lève pas le quota des prestataires
    assert _buy(enterprise_user, 'client_regular').status_code == 403


def test_launch_period_is_free_then_ends(provider_user, settings):
    settings.LAUNCH_FREE_UNTIL = timezone.localdate().isoformat()
    offers = _api(provider_user).get('/api/subscriptions/offers/').data
    assert offers['quota']['unlimited'] is True and 'provider_pro' not in offers['kinds']
    assert _buy(provider_user, 'provider_pro').data['code'] == 'launch_free'
    settings.LAUNCH_FREE_UNTIL = (timezone.localdate() - timedelta(days=1)).isoformat()
    offers = _api(provider_user).get('/api/subscriptions/offers/').data
    assert offers['quota']['unlimited'] is False and 'provider_pro' in offers['kinds']


def test_reminder_is_sent_once_and_not_after_renewal(client_user, provider_user):
    _paid(provider_user, 'provider_pro', 2)
    _paid(client_user, 'client_regular', 2)
    _paid(client_user, 'client_regular', 32)  # déjà prolongé
    assert send_reminders() == 1
    assert send_reminders() == 0
    assert Notification.objects.filter(user=provider_user, title__contains='se termine').count() == 1


def test_monthly_summary_goes_to_regular_clients(client_user, provider_user):
    _paid(client_user, 'client_regular', 10)
    assert send_monthly_summaries() == 1
    assert Notification.objects.filter(user=client_user, title__startswith='Votre bilan').exists()


def test_share_link_and_acquisition_source(provider_user, settings, db):
    settings.FRONTEND_URL = 'https://kliq.example/'
    res = APIClient().get(f'/api/users/providers/{provider_user.id}/public/')
    assert res.data['share_url'] == f'https://kliq.example/providers/{provider_user.id}'
    APIClient().post('/api/users/register/', {
        'email': 'n@test.ml', 'username': 'n', 'first_name': 'a', 'last_name': 'b', 'acquisition_source': 'radio',
        'password': 'Zq8!kdkslw', 'password_confirm': 'Zq8!kdkslw'}, format='json')
    assert User.objects.get(email='n@test.ml').acquisition_source == 'radio'


def test_daily_tasks_are_scheduled():
    from config.celery import app
    app.loader.import_default_modules()
    for entry in app.conf.beat_schedule.values():
        assert entry['task'] in app.tasks, entry['task']
