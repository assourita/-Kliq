"""
Client de l'API Jɛmɛnipay (agrégateur Orange Money / Moov Africa Money, Mali).

Documentation : https://jemeni.net/docs (v1.3.0).

- Base : https://jemeni.net/api/{sandbox|live}/...
- Chaque requête est signée : HMAC-SHA512(SK + AK + METHOD + URL + BODY + TIMESTAMP, clé = SK).
- Le paiement est asynchrone : le client valide sur son téléphone, puis Jɛmɛnipay
  envoie un webhook (en-tête X-Jemeni-Signature) ; on peut aussi interroger le statut.
"""
import hashlib
import hmac
import json
import logging
import re
import time
from decimal import Decimal
from email.utils import parsedate_to_datetime
from typing import Optional

import requests
from django.conf import settings

logger = logging.getLogger(__name__)

# Codes « state » de la documentation
STATE_CREATED = 0
STATE_PENDING = 1
STATE_COMPLETED = 2
STATE_FAILED = 3
STATE_CANCELLED = 4


class JemenipayError(Exception):
    def __init__(self, message: str, code: str = 'jemenipay_error', status_code: Optional[int] = None):
        self.code = code
        self.status_code = status_code
        super().__init__(message)


def get_config() -> dict:
    return getattr(settings, 'JEMENIPAY_CONFIG', {}) or {}


def is_enabled() -> bool:
    """Jɛmɛnipay est utilisé si PAYMENT_GATEWAY=jemenipay et que les clés sont présentes."""
    cfg = get_config()
    return (
        (getattr(settings, 'PAYMENT_GATEWAY', 'simulated') or '').lower() == 'jemenipay'
        and bool(cfg.get('API_KEY'))
        and bool(cfg.get('SECRET_KEY'))
        and bool(cfg.get('TOKEN'))
    )


def is_sandbox() -> bool:
    return (get_config().get('MODE') or 'sandbox').lower() != 'live'


def normalize_phone(phone: str) -> str:
    """Numéro local à 8 chiffres, sans indicatif (+223 / 00223)."""
    digits = re.sub(r'\D', '', phone or '')
    if digits.startswith('00223'):
        digits = digits[5:]
    elif digits.startswith('223') and len(digits) > 8:
        digits = digits[3:]
    return digits


def to_fcfa_int(amount) -> int:
    return int(Decimal(str(amount)).quantize(Decimal('1')))


def map_state(state) -> str:
    """Traduit un state Jɛmɛnipay en statut interne : completed / failed / pending."""
    try:
        state = int(state)
    except (TypeError, ValueError):
        return 'pending'
    if state == STATE_COMPLETED:
        return 'completed'
    if state in (STATE_FAILED, STATE_CANCELLED):
        return 'failed'
    return 'pending'


class JemenipayClient:
    BASE_URL = 'https://jemeni.net/api'
    # Décalage (s) entre l'horloge locale et celle de Jɛmɛnipay, appris sur un refus « Timestamp ».
    # La signature n'est acceptée qu'à ±5 min : une machine mal réglée serait sinon toujours rejetée.
    clock_offset = 0

    def __init__(self, cfg: Optional[dict] = None):
        cfg = cfg or get_config()
        self.api_key = cfg.get('API_KEY', '')
        self.secret_key = cfg.get('SECRET_KEY', '')
        self.token = cfg.get('TOKEN', '')
        self.base_url = (cfg.get('BASE_URL') or self.BASE_URL).rstrip('/')
        self.sandbox = (cfg.get('MODE') or 'sandbox').lower() != 'live'
        self.timeout = int(cfg.get('TIMEOUT', 30))

    @property
    def env_path(self) -> str:
        return 'sandbox' if self.sandbox else 'live'

    def url(self, path: str) -> str:
        return f'{self.base_url}/{self.env_path}/{path.lstrip("/")}'

    def sign(self, method: str, url: str, body: str, timestamp: str) -> str:
        message = f'{self.secret_key}{self.api_key}{method.upper()}{url}{body}{timestamp}'
        return hmac.new(
            self.secret_key.encode('utf-8'),
            message.encode('utf-8'),
            hashlib.sha512,
        ).hexdigest()

    def _headers(self, method: str, url: str, body: str) -> dict:
        timestamp = str(int(time.time() + JemenipayClient.clock_offset))
        # Pour un POST, la doc signe l'URL sans query string.
        signed_url = url if method.upper() == 'GET' else url.split('?', 1)[0]
        headers = {
            'Accept': 'application/json',
            'Content-Type': 'application/json',
            'auth-apiKey': self.api_key,
            'auth-token': self.token,
            'auth-timestamp': timestamp,
            'auth-signature': self.sign(method, signed_url, body, timestamp),
        }
        if self.sandbox:
            headers['sandbox'] = 'true'
        return headers

    @staticmethod
    def _is_timestamp_error(resp, data: dict) -> bool:
        text = json.dumps(data, ensure_ascii=False).lower()
        return resp.status_code in (401, 403) and 'timestamp' in text

    @staticmethod
    def _server_offset(resp) -> Optional[int]:
        try:
            server_ts = parsedate_to_datetime(resp.headers.get('Date', '')).timestamp()
        except (TypeError, ValueError):
            return None
        return int(server_ts - time.time())

    def _request(self, method: str, path: str, payload: Optional[dict] = None, _retry: bool = True) -> dict:
        url = self.url(path)
        body = json.dumps(payload, separators=(',', ':'), ensure_ascii=False) if payload is not None else ''
        try:
            resp = requests.request(
                method,
                url,
                data=body.encode('utf-8') if body else None,
                headers=self._headers(method, url, body),
                timeout=self.timeout,
            )
        except requests.RequestException as exc:
            logger.error('Jɛmɛnipay injoignable (%s %s) : %s', method, path, exc)
            raise JemenipayError('Le service de paiement est injoignable. Réessayez.', 'jemenipay_unreachable') from exc

        try:
            data = resp.json()
        except ValueError:
            data = {}

        if _retry and self._is_timestamp_error(resp, data):
            offset = self._server_offset(resp)
            if offset is not None and abs(offset - JemenipayClient.clock_offset) > 60:
                logger.warning('Horloge décalée de %s s par rapport à Jɛmɛnipay : correction appliquée', offset)
                JemenipayClient.clock_offset = offset
                return self._request(method, path, payload, _retry=False)

        if resp.status_code >= 400 or str(data.get('status', '')).lower() == 'error':
            message = data.get('message') or data.get('erreur') or f'Erreur Jɛmɛnipay ({resp.status_code})'
            logger.warning('Jɛmɛnipay %s %s -> %s : %s', method, path, resp.status_code, data)
            raise JemenipayError(message, 'jemenipay_rejected', resp.status_code)
        return data.get('data') or {}

    # --- Paiements -------------------------------------------------------

    def create_payment(
        self,
        *,
        amount,
        phone: str,
        reference: str,
        source: str = 'BlockTask',
        return_url: str = '',
        metadata: Optional[dict] = None,
    ) -> dict:
        """Collecte directe : le client reçoit une demande de validation sur son téléphone."""
        payload = {
            'customer_phone': normalize_phone(phone),
            'amount': to_fcfa_int(amount),
            'country_code': 'ml',
            'notifiable': True,
            'reference': reference[:100],
            'source': source[:100],
        }
        if return_url:
            payload['return_url'] = return_url
        if metadata:
            payload['metadata'] = metadata
        return self._request('POST', 'payments', payload)

    def create_checkout(
        self,
        *,
        amount,
        reference: str,
        description: str = '',
        return_url: str = '',
        metadata: Optional[dict] = None,
    ) -> dict:
        """Page de paiement hébergée (checkout_url valable 30 min)."""
        payload = {
            'amount': to_fcfa_int(amount),
            'country_code': 'ml',
            'source': 'BlockTask',
            'reference': reference[:100],
        }
        if description:
            payload['description'] = description[:255]
        if return_url:
            payload['return_url'] = return_url
        if metadata:
            payload['metadata'] = metadata
        return self._request('POST', 'payments/checkout', payload)

    def get_payment(self, transaction_id: str) -> dict:
        return self._request('GET', f'payments/{transaction_id}')

    # --- Webhooks --------------------------------------------------------

    def register_webhook(self, url: str, events=None, description: str = '') -> dict:
        payload = {
            'url': url,
            'events': events or ['payment.success', 'payment.failed'],
        }
        if description:
            payload['description'] = description
        return self._request('POST', 'webhooks', payload)


def verify_webhook_signature(raw_body: bytes, signature: str, secret: Optional[str] = None) -> bool:
    secret = secret if secret is not None else get_config().get('WEBHOOK_SECRET', '')
    if not secret or not signature:
        return False
    expected = hmac.new(secret.encode('utf-8'), raw_body, hashlib.sha512).hexdigest()
    return hmac.compare_digest(expected, signature.strip().lower())
