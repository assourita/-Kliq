"""Accès aux comptes, fichiers privés, code SMS, paiement fictif, suppression de compte."""
from io import StringIO
from unittest import mock

import pytest
from django.core.files.storage import default_storage
from django.core.files.base import ContentFile
from django.core.management import call_command
from rest_framework.test import APIClient

from apps.users.models import User

PWD = 'Zq8!kdkslw'


@pytest.fixture
def api(client_user):
    c = APIClient()
    c.force_authenticate(client_user)
    return c


@pytest.fixture
def admin(db):
    return User.objects.create_user(
        username='adm', email='adm@test.ml', password=PWD, user_type='admin', is_staff=True,
        first_name='A', last_name='D',
    )


# ── Comptes ──

def test_public_registration_cannot_create_admin(db):
    data = {'email': 'x@test.ml', 'username': 'x', 'first_name': 'a', 'last_name': 'b',
            'password': PWD, 'password_confirm': PWD}
    c = APIClient()
    assert c.post('/api/users/register/', {**data, 'user_type': 'admin'}, format='json').status_code == 400
    assert not User.objects.filter(email='x@test.ml').exists()
    assert c.post('/api/users/register/', {**data, 'user_type': 'provider'}, format='json').status_code == 201


def test_user_cannot_read_or_change_other_accounts(api, provider_user):
    url = f'/api/users/{provider_user.id}/'
    assert api.get('/api/users/').status_code == 403
    assert api.get(url).status_code == 403
    assert api.patch(url, {'email': 'pirate@test.ml'}, format='json').status_code == 403
    assert api.delete(url).status_code == 403
    provider_user.refresh_from_db()
    assert provider_user.email == 'provider@test.ml'


def test_admin_keeps_user_management(admin, provider_user):
    c = APIClient()
    c.force_authenticate(admin)
    assert c.get('/api/users/').status_code == 200
    res = c.patch(f'/api/users/{provider_user.id}/', {'is_active': False}, format='json')
    assert res.status_code == 200 and res.data['is_active'] is False


def test_user_cannot_promote_himself(api, client_user):
    res = api.patch('/api/users/me/', {'user_type': 'admin', 'two_factor_enabled': True, 'city': 'Kayes'}, format='json')
    assert res.status_code == 200
    client_user.refresh_from_db()
    assert (client_user.user_type, client_user.two_factor_enabled, client_user.city) == ('client', False, 'Kayes')


def test_new_phone_must_be_verified_again(api, client_user):
    api.patch('/api/users/me/', {'phone_number': '70001234'}, format='json')
    client_user.refresh_from_db()
    assert client_user.phone_verified is True  # même numéro, autre écriture
    api.patch('/api/users/me/', {'phone_number': '+22376000000'}, format='json')
    client_user.refresh_from_db()
    assert client_user.phone_verified is False


def test_provider_cannot_change_his_score_or_balance(provider_user):
    c = APIClient()
    c.force_authenticate(provider_user)
    c.patch('/api/users/provider/profile/', {'reputation_score': 100, 'deposit_balance': '999999'}, format='json')
    provider_user.provider_profile.refresh_from_db()
    assert provider_user.provider_profile.reputation_score != 100
    assert provider_user.provider_profile.deposit_balance != 999999


def test_mission_and_penalty_cannot_be_changed_directly(api, client_user, funded_mission):
    url = f'/api/missions/{funded_mission.id}/'
    assert api.patch(url, {'status': 'completed'}, format='json').status_code == 405
    assert api.delete(url).status_code == 405
    assert api.post('/api/reputation/penalties/', {'user': str(client_user.id)}, format='json').status_code == 403


# ── Administrateur par défaut ──

def test_admin_command_needs_a_real_password(db, settings, monkeypatch):
    settings.DEBUG = False
    monkeypatch.setenv('ADMIN_USERNAME', 'chef')
    monkeypatch.setenv('ADMIN_EMAIL', 'chef@test.ml')
    monkeypatch.delenv('ADMIN_PASSWORD', raising=False)
    call_command('create_admin_user', stdout=StringIO())
    assert not User.objects.filter(username='chef').exists()
    monkeypatch.setenv('ADMIN_PASSWORD', PWD)
    call_command('create_admin_user', stdout=StringIO())
    assert User.objects.get(username='chef').check_password(PWD)


def test_admin_command_removes_the_old_public_password(db, settings, monkeypatch):
    settings.DEBUG = False
    monkeypatch.setenv('ADMIN_USERNAME', 'chef')
    monkeypatch.delenv('ADMIN_PASSWORD', raising=False)
    User.objects.create_superuser(username='chef', email='chef@test.ml', password='admin123')
    call_command('create_admin_user', stdout=StringIO())
    assert not User.objects.get(username='chef').has_usable_password()


# ── Fichiers ──

def test_identity_files_need_a_signed_link(db, settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path
    private = default_storage.save('kyc/id/recto.png', ContentFile(b'x'))
    public = default_storage.save('profiles/moi.png', ContentFile(b'x'))
    c = APIClient()
    assert c.get(f'/api/config/media/{private}').status_code == 403
    assert c.get(f'/media/{private}').status_code == 404
    signed = default_storage.url(private)
    assert c.get(signed).status_code == 200
    assert c.get(signed.replace('recto', 'verso')).status_code == 403
    assert c.get(default_storage.url(public)).status_code == 200
    with mock.patch('apps.common.media.time.time', return_value=4102444800):
        assert c.get(signed).status_code == 403


def test_uploaded_html_is_never_shown_inline(db, settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path
    name = default_storage.save('disputes/evidence/a.html', ContentFile(b'<script>'))
    assert 'attachment' in APIClient().get(default_storage.url(name))['Content-Disposition']


# ── Code SMS ──

def _otp(send):
    return send.call_args.args[1].split('code est ')[1][:6]


def test_phone_code_goes_by_sms_only(api, client_user, settings):
    settings.SMS_TEST_MODE = False
    with mock.patch('apps.users.kyc_verification.send_sms') as send:
        res = api.post('/api/users/kyc/verify-phone/', {'phone_number': '76 11 22 33'}, format='json')
    assert res.status_code == 200, res.data
    assert 'simulation_otp' not in res.data and _otp(send) not in str(res.data)
    assert send.call_args.args[0] == '+22376112233'
    client_user.refresh_from_db()
    assert client_user.phone_number == '+22370001234'  # rien ne change avant le code
    res = api.post('/api/users/kyc/confirm-phone/', {'otp': _otp(send)}, format='json')
    assert res.status_code == 200
    client_user.refresh_from_db()
    assert client_user.phone_number == '+22376112233' and client_user.phone_verified


def test_phone_code_attempts_and_resend_are_limited(api, settings):
    with mock.patch('apps.users.kyc_verification.send_sms') as send:
        api.post('/api/users/kyc/verify-phone/', {'phone_number': '76112233'}, format='json')
        again = api.post('/api/users/kyc/verify-phone/', {'phone_number': '76112233'}, format='json')
    assert again.status_code == 400 and send.call_count == 1
    good = _otp(send)
    wrong = '111111' if good != '111111' else '222222'
    for _ in range(5):
        assert api.post('/api/users/kyc/confirm-phone/', {'otp': wrong}, format='json').status_code == 400
    assert api.post('/api/users/kyc/confirm-phone/', {'otp': good}, format='json').status_code == 400


def test_no_sms_service_gives_a_clear_error(api, settings):
    settings.SMS_TEST_MODE = False
    settings.ORANGE_SMS_CLIENT_ID = settings.TWILIO_ACCOUNT_SID = ''
    res = api.post('/api/users/kyc/verify-phone/', {'phone_number': '76112233'}, format='json')
    assert res.status_code == 400 and 'SMS' in res.data['error'] and 'simulation_otp' not in res.data


def test_orange_sms_request_format(settings):
    from apps.notifications import sms
    settings.ORANGE_SMS_CLIENT_ID, settings.ORANGE_SMS_CLIENT_SECRET = 'id', 'secret'
    settings.ORANGE_SMS_SENDER_NAME = ''
    token = mock.Mock(status_code=200, json=lambda: {'access_token': 'T', 'expires_in': 3600})
    with mock.patch('apps.notifications.sms.requests.post', side_effect=[token, mock.Mock(status_code=201)]) as post:
        sms.send_sms('76112233', 'Bonjour')
    url, body = post.call_args.args[0], post.call_args.kwargs['json']['outboundSMSMessageRequest']
    assert url == 'https://api.orange.com/smsmessaging/v1/outbound/tel%3A%2B2230000/requests'
    assert body == {'address': 'tel:+22376112233', 'senderAddress': 'tel:+2230000',
                    'outboundSMSTextMessage': {'message': 'Bonjour'}}


# ── Paiement ──

def test_fake_payment_is_refused_in_production(settings):
    from apps.payments.mobile_money import MobileMoneyError, MobileMoneyService
    settings.ALLOW_SIMULATED_PAYMENTS = False
    settings.PAYMENT_GATEWAY = 'simulated'
    with pytest.raises(MobileMoneyError) as exc:
        MobileMoneyService.charge_deposit(amount=1000, phone_number='76112233', operator='orange')
    assert exc.value.code == 'payment_unavailable'


# ── Historique ──

def test_completed_missions_are_not_purged():
    from config.celery import app
    assert not any('purge' in e['task'] for e in app.conf.beat_schedule.values())


# ── Suppression de compte ──

def test_account_deletion_erases_personal_data(api, client_user):
    kyc_file = client_user.id_card_front.name
    url = '/api/users/me/delete/'
    assert api.post(url, {'confirm': 'SUPPRIMER', 'password': 'faux'}, format='json').status_code == 400
    assert api.post(url, {'password': 'testpass123'}, format='json').status_code == 400
    res = api.post(url, {'confirm': 'supprimer', 'password': 'testpass123'}, format='json')
    assert res.status_code == 200, res.data
    u = User.objects.get(pk=client_user.pk)
    assert not u.is_active and u.nina is None and u.phone_number is None and not u.id_card_front
    assert 'client@test.ml' not in u.email and u.get_full_name() == 'Compte supprimé'
    assert not default_storage.exists(kyc_file)
    login = APIClient().post('/api/auth/token/', {'email': 'client@test.ml', 'password': 'testpass123'}, format='json')
    assert login.status_code == 401


def test_account_deletion_waits_for_running_missions(api, client_user, funded_mission):
    assert api.get('/api/users/me/delete/').data['blockers']
    res = api.post('/api/users/me/delete/', {'confirm': 'SUPPRIMER', 'password': 'testpass123'}, format='json')
    assert res.status_code == 409
    client_user.refresh_from_db()
    assert client_user.is_active
