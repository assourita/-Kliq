"""Intégration Jɛmɛnipay : signature, paiement asynchrone, webhook et idempotence."""
import hashlib
import hmac
import json
from datetime import timedelta
from decimal import Decimal
from unittest import mock

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.missions.models import Mission
from apps.payments import jemenipay
from apps.payments.models import Payment

WEBHOOK_SECRET = 'whsec_test'


@pytest.fixture
def jemeni_settings(settings):
    settings.PAYMENT_GATEWAY = 'jemenipay'
    settings.JEMENIPAY_CONFIG = {
        'MODE': 'sandbox',
        'API_KEY': 'pk_test_abc',
        'SECRET_KEY': 'sk_test_xyz',
        'TOKEN': 'tok_123',
        'WEBHOOK_SECRET': WEBHOOK_SECRET,
        'BASE_URL': 'https://jemeni.net/api',
        'SANDBOX_PHONE': '98745632',
    }
    return settings


@pytest.fixture
def pending_payment(db, client_user, category):
    mission = Mission.objects.create(
        client=client_user,
        category=category,
        title='Livraison colis',
        description='Test',
        budget=Decimal('9000'),
        currency='XOF',
        deadline=timezone.now() + timedelta(days=1),
        status=Mission.Status.PENDING,
    )
    return Payment.objects.create(
        mission=mission,
        client=client_user,
        amount=Decimal('9000'),
        escrow_amount=Decimal('9000'),
        currency='XOF',
        status=Payment.Status.PENDING,
        payment_method=Payment.PaymentMethod.MOBILE_MONEY,
        operator='orange',
        phone_number='+22370001234',
    )


def _resp(status_code, payload):
    r = mock.Mock()
    r.status_code = status_code
    r.json.return_value = payload
    return r


def _checkout(tx_id, state=1):
    return _resp(200, {'status': 'Success', 'data': {
        'checkout_url': f'https://jemeni.net/sandbox/pay/{tx_id}',
        'expires_at': '2026-12-18T13:25:27+00:00',
        'transaction': {'id': tx_id, 'amount': 9000, 'state': state, 'reference': 'JP-1'},
    }})


def _api(user):
    api = APIClient()
    api.force_authenticate(user=user)
    return api


def test_signature_matches_documented_formula():
    client = jemenipay.JemenipayClient({'API_KEY': 'AK', 'SECRET_KEY': 'SK', 'TOKEN': 't'})
    expected = hmac.new(b'SK', b'SKAKPOSThttps://x/y{"a":1}1700000000', hashlib.sha512).hexdigest()
    assert client.sign('post', 'https://x/y', '{"a":1}', '1700000000') == expected


def test_normalize_phone_strips_mali_prefix():
    assert jemenipay.normalize_phone('+223 70 00 12 34') == '70001234'
    assert jemenipay.normalize_phone('0022370001234') == '70001234'
    assert jemenipay.normalize_phone('70001234') == '70001234'


def test_confirm_payment_goes_pending_then_completes_on_status(jemeni_settings, pending_payment, client_user):
    api = _api(client_user)
    init = _checkout('jp_tx_1')
    with mock.patch('apps.payments.jemenipay.requests.request', return_value=init) as req:
        res = api.post(f'/api/payments/payments/{pending_payment.id}/confirm_payment/', {}, format='json')

    assert res.status_code == 202, res.content
    assert res.data['pending'] is True
    assert res.data['checkout_url'] == 'https://jemeni.net/sandbox/pay/jp_tx_1'
    method, url = req.call_args.args[:2]
    assert (method, url) == ('POST', 'https://jemeni.net/api/sandbox/payments/checkout')
    headers = req.call_args.kwargs['headers']
    assert headers['sandbox'] == 'true' and headers['auth-apiKey'] == 'pk_test_abc'
    body = json.loads(req.call_args.kwargs['data'])
    assert body['amount'] == 9000 and body['country_code'] == 'ml'

    pending_payment.refresh_from_db()
    assert pending_payment.status == Payment.Status.PROCESSING
    assert pending_payment.mission.status == Mission.Status.PENDING

    done = _resp(200, {'status': 'success', 'data': {'id': 'jp_tx_1', 'state': 2}})
    with mock.patch('apps.payments.jemenipay.requests.request', return_value=done):
        res = api.get(f'/api/payments/payments/{pending_payment.id}/status/')
    assert res.status_code == 200
    assert res.data['payment_status'] == 'completed'
    pending_payment.refresh_from_db()
    assert pending_payment.mission.status == Mission.Status.FUNDED


def _signed_post(api, payload, secret=WEBHOOK_SECRET):
    raw = json.dumps(payload).encode()
    sig = hmac.new(secret.encode(), raw, hashlib.sha512).hexdigest()
    return api.post(
        '/api/payments/webhooks/jemenipay/', raw,
        content_type='application/json', HTTP_X_JEMENI_SIGNATURE=sig,
    )


def test_webhook_rejects_bad_signature(jemeni_settings, db):
    res = _signed_post(APIClient(), {'event': 'payment.success', 'data': {'transaction_id': 'x'}}, secret='wrong')
    assert res.status_code == 401


def test_webhook_funds_mission_once(jemeni_settings, pending_payment):
    pending_payment.status = Payment.Status.PROCESSING
    pending_payment.external_transaction_id = 'jp_tx_2'
    pending_payment.metadata = {'gateway': 'jemenipay'}
    pending_payment.save()

    event = {'event': 'payment.success', 'data': {'transaction_id': 'jp_tx_2', 'state': 2}}
    confirmed = _resp(200, {'status': 'success', 'data': {'id': 'jp_tx_2', 'state': 2}})
    with mock.patch('apps.payments.jemenipay.requests.request', return_value=confirmed), \
            mock.patch('apps.escrow.services.escrow_service.confirm_escrow_deposit') as escrow:
        assert _signed_post(APIClient(), event).status_code == 200
        assert _signed_post(APIClient(), event).status_code == 200  # rejeu

    pending_payment.refresh_from_db()
    assert pending_payment.status == Payment.Status.COMPLETED
    assert pending_payment.mission.status == Mission.Status.FUNDED
    assert escrow.call_count == 1


def test_webhook_does_not_trust_payload_state(jemeni_settings, pending_payment):
    """Un webhook « success » n'est appliqué que si Jɛmɛnipay confirme l'état."""
    pending_payment.status = Payment.Status.PROCESSING
    pending_payment.external_transaction_id = 'jp_tx_3'
    pending_payment.metadata = {'gateway': 'jemenipay'}
    pending_payment.save()

    still_pending = _resp(200, {'status': 'success', 'data': {'id': 'jp_tx_3', 'state': 1}})
    with mock.patch('apps.payments.jemenipay.requests.request', return_value=still_pending):
        _signed_post(APIClient(), {'event': 'payment.success', 'data': {'transaction_id': 'jp_tx_3', 'state': 2}})
    pending_payment.refresh_from_db()
    assert pending_payment.status == Payment.Status.PROCESSING


def test_failed_payment_can_be_retried(jemeni_settings, pending_payment, client_user):
    pending_payment.status = Payment.Status.PROCESSING
    pending_payment.external_transaction_id = 'jp_tx_4'
    pending_payment.metadata = {'gateway': 'jemenipay'}
    pending_payment.save()
    api = _api(client_user)

    with mock.patch('apps.payments.jemenipay.requests.request',
                    return_value=_resp(200, {'status': 'success', 'data': {'id': 'jp_tx_4', 'state': 3}})):
        res = api.get(f'/api/payments/payments/{pending_payment.id}/status/')
    assert res.data['payment_status'] == 'failed'

    with mock.patch('apps.payments.jemenipay.requests.request',
                    return_value=_checkout('jp_tx_5')):
        res = api.post(f'/api/payments/payments/{pending_payment.id}/confirm_payment/', {}, format='json')
    assert res.status_code == 202
    pending_payment.refresh_from_db()
    assert pending_payment.external_transaction_id == 'jp_tx_5'


def test_deposit_funding_credited_after_confirmation(jemeni_settings, provider_user):
    api = _api(provider_user)
    before = provider_user.provider_profile.deposit_balance
    with mock.patch('apps.payments.jemenipay.requests.request',
                    return_value=_checkout('jp_dep_1')):
        res = api.post('/api/escrow/deposits/fund/', {'amount': 5000}, format='json')
    assert res.status_code == 202, res.content
    provider_user.provider_profile.refresh_from_db()
    assert provider_user.provider_profile.deposit_balance == before

    with mock.patch('apps.payments.jemenipay.requests.request',
                    return_value=_resp(200, {'status': 'success', 'data': {'id': 'jp_dep_1', 'state': 2}})):
        res = api.get(f"/api/escrow/deposits/fund-status/{res.data['wallet_transaction_id']}/")
    assert res.status_code == 200 and res.data['status'] == 'completed'
    provider_user.provider_profile.refresh_from_db()
    assert provider_user.provider_profile.deposit_balance == before + Decimal('5000')


def test_simulated_gateway_unchanged(settings, pending_payment, client_user):
    settings.PAYMENT_GATEWAY = 'simulated'
    res = _api(client_user).post(
        f'/api/payments/payments/{pending_payment.id}/confirm_payment/', {'otp': '1234'}, format='json')
    assert res.status_code == 200, res.content
    pending_payment.refresh_from_db()
    assert pending_payment.status == Payment.Status.COMPLETED


def test_direct_flow_uses_sandbox_phone(jemeni_settings, pending_payment, client_user):
    jemeni_settings.JEMENIPAY_CONFIG = {**jemeni_settings.JEMENIPAY_CONFIG, 'FLOW': 'direct'}
    init = _resp(200, {'status': 'success', 'data': {'id': 'jp_tx_d', 'state': 1}})
    with mock.patch('apps.payments.jemenipay.requests.request', return_value=init) as req:
        res = _api(client_user).post(
            f'/api/payments/payments/{pending_payment.id}/confirm_payment/', {}, format='json')
    assert res.status_code == 202
    assert req.call_args.args[1] == 'https://jemeni.net/api/sandbox/payments'
    assert json.loads(req.call_args.kwargs['data'])['customer_phone'] == '98745632'


def test_clock_skew_is_corrected_from_server_date(jemeni_settings):
    from email.utils import formatdate
    import time
    jemenipay.JemenipayClient.clock_offset = 0
    skew = _resp(403, {'erreur': 'Timestamp invalide ou expiré'})
    skew.headers = {'Date': formatdate(time.time() + 3600, usegmt=True)}
    ok = _resp(200, {'status': 'Success', 'data': {'id': 'x', 'state': 1}})
    try:
        with mock.patch('apps.payments.jemenipay.requests.request', side_effect=[skew, ok]) as req:
            assert jemenipay.JemenipayClient().get_payment('x')['id'] == 'x'
        retried_ts = int(req.call_args_list[1].kwargs['headers']['auth-timestamp'])
        assert abs(retried_ts - (time.time() + 3600)) < 10
    finally:
        jemenipay.JemenipayClient.clock_offset = 0
