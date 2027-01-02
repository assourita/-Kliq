"""Envoi de SMS : Orange (API SMS Mali) ou Twilio, selon les clés présentes.

Doc Orange : https://developer.orange.com/apis/sms/getting-started
"""
import base64
import logging
import re
from urllib.parse import quote

import requests
from django.conf import settings
from django.core.cache import cache

logger = logging.getLogger(__name__)

ORANGE_TOKEN_URL = 'https://api.orange.com/oauth/v3/token'
ORANGE_SMS_URL = 'https://api.orange.com/smsmessaging/v1/outbound/{sender}/requests'
_TOKEN_CACHE_KEY = 'orange_sms_token'


class SmsError(Exception):
    """Le SMS n'est pas parti."""


def to_e164(phone: str) -> str:
    """Numéro international. Un numéro à 8 chiffres est considéré malien (+223)."""
    raw = (phone or '').strip()
    digits = re.sub(r'\D', '', raw)
    if digits.startswith('00'):
        digits = digits[2:]
    if len(digits) == 8:
        digits = f'223{digits}'
    return f'+{digits}' if digits else ''


def _orange_configured() -> bool:
    return bool(settings.ORANGE_SMS_CLIENT_ID and settings.ORANGE_SMS_CLIENT_SECRET)


def _twilio_configured() -> bool:
    return bool(settings.TWILIO_ACCOUNT_SID and settings.TWILIO_AUTH_TOKEN and settings.TWILIO_PHONE_NUMBER)


def is_configured() -> bool:
    return _orange_configured() or _twilio_configured()


def _orange_token(refresh: bool = False) -> str:
    token = None if refresh else cache.get(_TOKEN_CACHE_KEY)
    if token:
        return token
    basic = base64.b64encode(
        f'{settings.ORANGE_SMS_CLIENT_ID}:{settings.ORANGE_SMS_CLIENT_SECRET}'.encode()
    ).decode()
    resp = requests.post(
        ORANGE_TOKEN_URL, data={'grant_type': 'client_credentials'},
        headers={'Authorization': f'Basic {basic}', 'Accept': 'application/json'}, timeout=15,
    )
    resp.raise_for_status()
    data = resp.json()
    token = data['access_token']
    cache.set(_TOKEN_CACHE_KEY, token, max(int(data.get('expires_in') or 3600) - 120, 60))
    return token


def _send_orange(phone: str, message: str) -> None:
    sender = f'tel:{settings.ORANGE_SMS_SENDER}'
    request = {
        'address': f'tel:{phone}',
        'senderAddress': sender,
        'outboundSMSTextMessage': {'message': message},
    }
    if settings.ORANGE_SMS_SENDER_NAME:
        request['senderName'] = settings.ORANGE_SMS_SENDER_NAME
    url = ORANGE_SMS_URL.format(sender=quote(sender, safe=''))
    for attempt in range(2):
        resp = requests.post(
            url, json={'outboundSMSMessageRequest': request},
            headers={'Authorization': f'Bearer {_orange_token(refresh=attempt > 0)}'}, timeout=15,
        )
        if resp.status_code != 401:
            break
    resp.raise_for_status()


def _send_twilio(phone: str, message: str) -> None:
    from twilio.rest import Client
    Client(settings.TWILIO_ACCOUNT_SID, settings.TWILIO_AUTH_TOKEN).messages.create(
        body=message, from_=settings.TWILIO_PHONE_NUMBER, to=phone,
    )


def send_sms(phone: str, message: str) -> None:
    """Envoie un SMS ou lève SmsError."""
    to = to_e164(phone)
    if not to:
        raise SmsError('Numéro de téléphone manquant.')
    if not is_configured():
        raise SmsError('Aucun service SMS configuré.')
    try:
        if _orange_configured():
            _send_orange(to, message)
        else:
            _send_twilio(to, message)
    except Exception as exc:
        # Le numéro et le contenu (code) ne vont pas dans les journaux.
        logger.error('Envoi SMS impossible : %s', type(exc).__name__)
        raise SmsError('Envoi du SMS impossible.') from exc
