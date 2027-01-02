"""Vérification du numéro de téléphone par code SMS. Le NINA est facultatif."""
import logging
import re
import secrets

from django.conf import settings
from django.core.cache import cache
from django.utils.crypto import constant_time_compare

from apps.notifications.sms import SmsError, send_sms, to_e164

logger = logging.getLogger(__name__)

OTP_TTL_SECONDS = 600
OTP_MAX_ATTEMPTS = 5
OTP_RESEND_SECONDS = 60
OTP_MAX_SENDS_PER_DAY = 5


def validate_nina_format(nina: str) -> bool:
    """NINA : au moins 8 caractères alphanumériques."""
    cleaned = re.sub(r'[\s\-]', '', nina or '')
    return len(cleaned) >= 8 and bool(re.match(r'^[A-Za-z0-9]+$', cleaned))


def same_phone(a: str, b: str) -> bool:
    return to_e164(a) == to_e164(b)


def request_phone_verification(user, phone_number: str, nina: str = '') -> dict:
    nina = (nina or '').strip()
    if nina and not validate_nina_format(nina):
        return {'ok': False, 'error': 'Format NINA invalide (minimum 8 caractères alphanumériques).'}
    phone = to_e164(phone_number)
    if not re.match(r'^\+\d{10,15}$', phone):
        return {'ok': False, 'error': 'Numéro de téléphone invalide. Exemple : +223 70 12 34 56.'}

    cooldown_key = f'kyc_otp_wait_{user.pk}'
    if not cache.add(cooldown_key, 1, OTP_RESEND_SECONDS):
        return {'ok': False, 'error': 'Un code vient d\'être envoyé. Attendez une minute avant d\'en demander un autre.'}
    # Chaque SMS est payant : plafond par compte et par numéro.
    for key in (f'kyc_otp_day_{user.pk}', f'kyc_otp_day_{phone}'):
        cache.add(key, 0, 86400)
        if cache.incr(key) > OTP_MAX_SENDS_PER_DAY:
            return {'ok': False, 'error': 'Trop de codes demandés aujourd\'hui. Réessayez demain.'}

    otp = f'{secrets.randbelow(900000) + 100000}'
    result = {'ok': True, 'message': 'Code envoyé par SMS.', 'expires_in_seconds': OTP_TTL_SECONDS}
    try:
        send_sms(phone, f'{settings.PLATFORM_NAME} : votre code est {otp}. Valable 10 minutes. Ne le partagez pas.')
    except SmsError:
        if not settings.SMS_TEST_MODE:
            cache.delete(cooldown_key)
            return {
                'ok': False,
                'error': 'Le SMS n\'a pas pu être envoyé. Réessayez plus tard ou contactez le support.',
            }
        result['message'] = 'Mode test : aucun SMS envoyé, utilisez le code affiché.'
        result['simulation_otp'] = otp

    cache.set(f'kyc_otp_{user.pk}', {'otp': otp, 'nina': nina, 'phone_number': phone}, OTP_TTL_SECONDS)
    cache.set(f'kyc_otp_tries_{user.pk}', 0, OTP_TTL_SECONDS)
    return result


def confirm_phone_verification(user, otp: str) -> dict:
    key = f'kyc_otp_{user.pk}'
    tries_key = f'kyc_otp_tries_{user.pk}'
    cached = cache.get(key)
    if not cached:
        return {'ok': False, 'error': 'Code expiré ou demande introuvable. Relancez la vérification.'}

    try:
        tries = cache.incr(tries_key)
    except ValueError:
        tries = OTP_MAX_ATTEMPTS + 1
    if tries > OTP_MAX_ATTEMPTS:
        cache.delete_many([key, tries_key])
        return {'ok': False, 'error': 'Trop d\'essais. Demandez un nouveau code.'}
    if not constant_time_compare(str(otp).strip(), str(cached['otp'])):
        return {'ok': False, 'error': 'Code incorrect.'}

    user.phone_number = cached['phone_number']
    user.phone_verified = True
    fields = ['phone_number', 'phone_verified']
    if cached['nina']:
        user.nina = cached['nina']
        fields.append('nina')
    user.save(update_fields=fields)
    cache.delete_many([key, tries_key])
    return {'ok': True, 'message': 'Téléphone vérifié.', 'phone_verified': True}
