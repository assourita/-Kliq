"""
Kliq Django Settings
Configuration complète pour la plateforme décentralisée
"""

import os
from pathlib import Path
from dotenv import load_dotenv
import dj_database_url

load_dotenv()

BASE_DIR = Path(__file__).resolve().parent.parent

SECRET_KEY = os.getenv('DJANGO_SECRET_KEY', os.getenv('SECRET_KEY', 'django-insecure-blocktask-dev-key'))

DEBUG = os.getenv('DEBUG', 'True').lower() == 'true'

PLATFORM_NAME = 'Kliq'
# Adresse publique de l'API, pour les liens construits hors d'une requête (Render la fournit).
BACKEND_PUBLIC_URL = (os.getenv('BACKEND_PUBLIC_URL') or os.getenv('RENDER_EXTERNAL_URL') or '').rstrip('/')

ALLOWED_HOSTS = ['*'] if DEBUG else [h.strip() for h in os.getenv('ALLOWED_HOSTS', '').split(',') if h.strip()]

# Render injecte RENDER_EXTERNAL_HOSTNAME
render_host = os.getenv('RENDER_EXTERNAL_HOSTNAME')
if render_host and render_host not in ALLOWED_HOSTS:
    ALLOWED_HOSTS.append(render_host)

DJANGO_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
]

THIRD_PARTY_APPS = [
    'rest_framework',
    'rest_framework_simplejwt',
    'rest_framework_simplejwt.token_blacklist',
    'corsheaders',
    'channels',
    'django_filters',
    'drf_spectacular',
    'storages',
]

LOCAL_APPS = [
    'apps.common',
    'apps.users',
    'apps.missions',
    'apps.catalog',
    'apps.offers',
    'apps.finance',
    'apps.payments',
    'apps.escrow',
    'apps.reputation',
    'apps.disputes',
    'apps.tracking',
    'apps.proofs',
    'apps.enterprises',
    'apps.notifications',
    'apps.analytics',
    'apps.chat',
    'apps.reports',
    'apps.subscriptions',
]

INSTALLED_APPS = DJANGO_APPS + THIRD_PARTY_APPS + LOCAL_APPS

MIDDLEWARE = [
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'config.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'config.wsgi.application'
ASGI_APPLICATION = 'config.asgi.application'

DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': os.getenv('DB_NAME', 'blocktask'),
        'USER': os.getenv('DB_USER', 'blocktask_user'),
        'PASSWORD': os.getenv('DB_PASSWORD', 'blocktask_password'),
        'HOST': os.getenv('DB_HOST', 'localhost'),
        'PORT': os.getenv('DB_PORT', '5432'),
    }
}

# Render fournit DATABASE_URL : on l'utilise si présente
database_url = os.getenv('DATABASE_URL')
if database_url:
    DATABASES['default'] = dj_database_url.parse(database_url, conn_max_age=600, ssl_require=True)

AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator'},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]

LANGUAGE_CODE = 'fr-fr'
TIME_ZONE = 'Africa/Bamako'
DEFAULT_CHARSET = 'utf-8'

# File upload settings
DATA_UPLOAD_MAX_MEMORY_SIZE = 10 * 1024 * 1024  # 10MB
FILE_UPLOAD_MAX_MEMORY_SIZE = 10 * 1024 * 1024  # 10MB
DATA_UPLOAD_MAX_NUMBER_FIELDS = 1000
USE_I18N = True
USE_TZ = True

STATIC_URL = 'static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'

MEDIA_URL = 'media/'
MEDIA_ROOT = BASE_DIR / 'media'

# Cloudflare R2 / S3 Storage Configuration (uniquement si R2 est réellement configuré ;
# sinon fichiers sur le disque du serveur). Dans les deux cas les fichiers sont servis par
# /api/config/media/ avec une signature (voir apps/common/media.py) : le bucket doit rester PRIVÉ.
DEFAULT_FILE_STORAGE = 'apps.common.media.SignedFileSystemStorage'
USE_S3_STORAGE = not DEBUG and all(
    (os.getenv(k) or '').strip()
    for k in ('AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY', 'AWS_STORAGE_BUCKET_NAME', 'AWS_S3_ENDPOINT_URL')
)
if USE_S3_STORAGE:
    AWS_ACCESS_KEY_ID = os.getenv('AWS_ACCESS_KEY_ID')
    AWS_SECRET_ACCESS_KEY = os.getenv('AWS_SECRET_ACCESS_KEY')
    AWS_STORAGE_BUCKET_NAME = os.getenv('AWS_STORAGE_BUCKET_NAME')
    AWS_S3_REGION_NAME = os.getenv('AWS_S3_REGION_NAME', 'auto')
    AWS_S3_ENDPOINT_URL = os.getenv('AWS_S3_ENDPOINT_URL')
    AWS_S3_SIGNATURE_VERSION = 's3v4'
    AWS_S3_ADDRESSING_STYLE = 'path'
    AWS_S3_OBJECT_PARAMETERS = {
        'CacheControl': 'max-age=86400',
    }
    AWS_DEFAULT_ACL = None
    AWS_S3_FILE_OVERWRITE = False

    DEFAULT_FILE_STORAGE = 'apps.common.s3_storage.SignedS3Storage'

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': [
        'rest_framework_simplejwt.authentication.JWTAuthentication',
    ],
    'DEFAULT_PERMISSION_CLASSES': [
        'rest_framework.permissions.IsAuthenticated',
    ],
    'DEFAULT_PAGINATION_CLASS': 'apps.common.pagination.StandardPagination',
    'PAGE_SIZE': 20,
    'DEFAULT_FILTER_BACKENDS': [
        'django_filters.rest_framework.DjangoFilterBackend',
        'rest_framework.filters.SearchFilter',
        'rest_framework.filters.OrderingFilter',
    ],
    'DEFAULT_SCHEMA_CLASS': 'drf_spectacular.openapi.AutoSchema',
    'DEFAULT_THROTTLE_CLASSES': [
        'rest_framework.throttling.AnonRateThrottle',
        'rest_framework.throttling.UserRateThrottle',
    ],
    'DEFAULT_THROTTLE_RATES': {
        'anon': os.getenv('THROTTLE_ANON', '120/min'),
        'user': os.getenv('THROTTLE_USER', '600/min'),
        'auth': os.getenv('THROTTLE_AUTH', '30/min'),
    },
}

SPECTACULAR_SETTINGS = {
    'TITLE': 'Kliq API',
    'DESCRIPTION': 'Kliq — marketplace services, négociation, escrow et Mobile Money',
    'VERSION': '2.0.0',
    'SERVE_INCLUDE_SCHEMA': False,
}

# Hardening production (Phase 7)
# SECURE_SSL_REDIRECT défaut False : Render termine déjà le TLS ; activer via env si besoin.
if not DEBUG:
    SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
    SECURE_SSL_REDIRECT = os.getenv('SECURE_SSL_REDIRECT', 'False').lower() == 'true'
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SECURE_BROWSER_XSS_FILTER = True
    SECURE_CONTENT_TYPE_NOSNIFF = True
    X_FRAME_OPTIONS = 'DENY'
    SECURE_HSTS_SECONDS = int(os.getenv('SECURE_HSTS_SECONDS', '31536000'))
    SECURE_HSTS_INCLUDE_SUBDOMAINS = True
    SECURE_HSTS_PRELOAD = os.getenv('SECURE_HSTS_PRELOAD', 'False').lower() == 'true'
    SECURE_REFERRER_POLICY = 'same-origin'

from datetime import timedelta

SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(hours=1),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=7),
    'ROTATE_REFRESH_TOKENS': True,
    'BLACKLIST_AFTER_ROTATION': True,
}

CORS_ALLOWED_ORIGINS = [
    "http://localhost:4200",
    "http://127.0.0.1:4200",
    "http://localhost:4201",
    "http://127.0.0.1:4201",
    "http://localhost:4202",
    "http://127.0.0.1:4202",
    "http://localhost:4203",
    "http://127.0.0.1:4203",
    "http://localhost:4204",
    "http://127.0.0.1:4204",
    "http://localhost:4205",
    "http://127.0.0.1:4205",
    "http://localhost:4206",
    "http://127.0.0.1:4206",
    "http://localhost:4207",
    "http://127.0.0.1:4207",
    "http://localhost:4208",
    "http://127.0.0.1:4208",
    "http://localhost:4209",
    "http://127.0.0.1:4209",
    # Flutter web (chrome) — ports dynamiques
    "http://localhost:52875",
    "http://127.0.0.1:52875",
    "http://localhost:5000",
    "http://127.0.0.1:5000",
    "http://localhost:8080",
    "http://127.0.0.1:8080",
]

# Tout localhost / 127.0.0.1 (Flutter web change souvent de port)
CORS_ALLOWED_ORIGIN_REGEXES = [
    r"^http://localhost:\d+$",
    r"^http://127\.0\.0\.1:\d+$",
]

# Ajouter dynamiquement les origines Render / prod via CORS_ALLOWED_ORIGINS
_extra_cors = os.getenv('CORS_ALLOWED_ORIGINS', '')
if _extra_cors:
    for origin in _extra_cors.split(','):
        origin = origin.strip()
        if origin and origin not in CORS_ALLOWED_ORIGINS:
            CORS_ALLOWED_ORIGINS.append(origin)

# Motifs supplémentaires (ex. URL Render du site web, suffixe inconnu avant création)
for _pattern in os.getenv('CORS_ALLOWED_ORIGIN_REGEXES', '').split(','):
    if _pattern.strip():
        CORS_ALLOWED_ORIGIN_REGEXES.append(_pattern.strip())

CORS_ALLOW_CREDENTIALS = True
CORS_ALLOW_HEADERS = [
    'accept',
    'accept-encoding',
    'authorization',
    'content-type',
    'dnt',
    'origin',
    'user-agent',
    'x-csrftoken',
    'x-requested-with',
]

CHANNEL_LAYERS = (
    {
        'default': {
            'BACKEND': 'channels_redis.core.RedisChannelLayer',
            'CONFIG': {
                'hosts': [os.getenv('REDIS_URL', 'redis://127.0.0.1:6379/0')],
            },
        },
    }
    if os.getenv('USE_REDIS_CHANNELS', '').lower() in ('1', 'true', 'yes')
    else {
        'default': {
            'BACKEND': 'channels.layers.InMemoryChannelLayer',
        },
    }
)

CELERY_BROKER_URL = os.getenv('CELERY_BROKER_URL', 'redis://127.0.0.1:6379/0')
CELERY_RESULT_BACKEND = os.getenv('CELERY_RESULT_BACKEND', 'redis://127.0.0.1:6379/0')
CELERY_ACCEPT_CONTENT = ['json']
CELERY_TASK_SERIALIZER = 'json'
CELERY_RESULT_SERIALIZER = 'json'
CELERY_TIMEZONE = TIME_ZONE

# Cache : Redis en prod multi-worker (OTP/KYC/throttles) ; LocMem en DEBUG local
# Forcer Redis en local : USE_REDIS_CACHE=true + Redis démarré
_redis_url = (os.getenv('REDIS_URL') or '').strip()
_use_redis_cache_default = 'false' if DEBUG else 'true'
_use_redis_cache = bool(_redis_url) and os.getenv(
    'USE_REDIS_CACHE', _use_redis_cache_default
).lower() in ('1', 'true', 'yes')
if _use_redis_cache:
    CACHES = {
        'default': {
            'BACKEND': 'django.core.cache.backends.redis.RedisCache',
            'LOCATION': _redis_url,
            'KEY_PREFIX': 'blocktask',
            'TIMEOUT': 300,
        }
    }
else:
    CACHES = {
        'default': {
            'BACKEND': 'django.core.cache.backends.locmem.LocMemCache',
            'LOCATION': 'blocktask-local',
        }
    }

# Blockchain Configuration
BLOCKCHAIN_CONFIG = {
    'ETHEREUM_RPC_URL': os.getenv(
        'ETHEREUM_RPC_URL',
        'https://ethereum-sepolia-rpc.publicnode.com',
    ),
    'ESCROW_CONTRACT_ADDRESS': os.getenv('ESCROW_CONTRACT_ADDRESS', ''),
    'REPUTATION_CONTRACT_ADDRESS': os.getenv('REPUTATION_CONTRACT_ADDRESS', ''),
    'LITIGATION_CONTRACT_ADDRESS': os.getenv('LITIGATION_CONTRACT_ADDRESS', ''),
    'CHAIN_ID': int(os.getenv('CHAIN_ID', os.getenv('ETHEREUM_CHAIN_ID', '11155111'))),
}
ETHEREUM_RPC_URL = BLOCKCHAIN_CONFIG['ETHEREUM_RPC_URL']
BLOCKCHAIN_RELAYER_PRIVATE_KEY = os.getenv('BLOCKCHAIN_RELAYER_PRIVATE_KEY', '')
BLOCKCHAIN_RELAYER_ADDRESS = os.getenv('BLOCKCHAIN_RELAYER_ADDRESS', '')

# Email — priorité : Resend API > SendGrid API > SMTP Django
SENDGRID_API_KEY = os.getenv('SENDGRID_API_KEY', '')
RESEND_API_KEY = os.getenv('RESEND_API_KEY', '')
DEFAULT_FROM_EMAIL = os.getenv('DEFAULT_FROM_EMAIL', 'noreply@kliq.app')
EMAIL_HOST = os.getenv('EMAIL_HOST', 'smtp.gmail.com')
EMAIL_PORT = int(os.getenv('EMAIL_PORT', '587'))
EMAIL_HOST_USER = os.getenv('EMAIL_HOST_USER', '')
EMAIL_HOST_PASSWORD = os.getenv('EMAIL_HOST_PASSWORD', '')
EMAIL_USE_TLS = os.getenv('EMAIL_USE_TLS', 'True').lower() == 'true'
# Évite le hang Gunicorn si SMTP (Gmail) est bloqué/lent depuis Render
EMAIL_TIMEOUT = int(os.getenv('EMAIL_TIMEOUT', '8'))
_email_backend_env = os.getenv('EMAIL_BACKEND', '').strip()
if _email_backend_env:
    EMAIL_BACKEND = _email_backend_env
elif EMAIL_HOST_USER and EMAIL_HOST_PASSWORD:
    EMAIL_BACKEND = 'django.core.mail.backends.smtp.EmailBackend'
elif DEBUG:
    EMAIL_BACKEND = 'django.core.mail.backends.console.EmailBackend'
else:
    EMAIL_BACKEND = 'django.core.mail.backends.smtp.EmailBackend'
FRONTEND_URL = os.getenv('FRONTEND_URL', 'http://localhost:4200')
REQUIRE_EMAIL_VERIFICATION = os.getenv('REQUIRE_EMAIL_VERIFICATION', 'False').lower() == 'true'

# Google OAuth (Console Google Cloud → Identifiants OAuth 2.0 → Client Web)
GOOGLE_CLIENT_ID = os.getenv('GOOGLE_CLIENT_ID', '')
# Geocoding + Places (serveur) — même projet Google Cloud que Maps JavaScript
GOOGLE_MAPS_API_KEY = os.getenv('GOOGLE_MAPS_API_KEY', '')

# AI KYC Configuration
AI_KYC_ENABLED = os.getenv('AI_KYC_ENABLED', 'False').lower() == 'true'
OPENAI_API_KEY = os.getenv('OPENAI_API_KEY', '')

# SMS Configuration (Twilio)
TWILIO_ACCOUNT_SID = os.getenv('TWILIO_ACCOUNT_SID', '')
TWILIO_AUTH_TOKEN = os.getenv('TWILIO_AUTH_TOKEN', '')
TWILIO_PHONE_NUMBER = os.getenv('TWILIO_PHONE_NUMBER', '')

# SMS Orange Mali (prioritaire sur Twilio) : https://developer.orange.com/apis/sms-ml
ORANGE_SMS_CLIENT_ID = os.getenv('ORANGE_SMS_CLIENT_ID', '')
ORANGE_SMS_CLIENT_SECRET = os.getenv('ORANGE_SMS_CLIENT_SECRET', '')
ORANGE_SMS_SENDER = os.getenv('ORANGE_SMS_SENDER', '+2230000')
ORANGE_SMS_SENDER_NAME = os.getenv('ORANGE_SMS_SENDER_NAME', '')  # nom validé par Orange, 11 caractères max
# Mode test : si aucun SMS ne part, le code est affiché à l'écran. Ne jamais activer en production.
SMS_TEST_MODE = os.getenv('SMS_TEST_MODE', str(DEBUG)).lower() == 'true'

# Firebase Configuration
FIREBASE_CREDENTIALS_PATH = os.getenv('FIREBASE_CREDENTIALS_PATH', '')

# Mobile Money APIs (Mali / UEMOA)
MOBILE_MONEY_CONFIG = {
    'SANDBOX': os.getenv('MOBILE_MONEY_SANDBOX', 'True').lower() == 'true',
    'ORANGE_MONEY_API_KEY': os.getenv('ORANGE_MONEY_API_KEY', ''),
    'ORANGE_MONEY_MERCHANT_ID': os.getenv('ORANGE_MONEY_MERCHANT_ID', ''),
    'ORANGE_MONEY_API_URL': os.getenv('ORANGE_MONEY_API_URL', ''),
    'MOOV_MONEY_API_KEY': os.getenv('MOOV_MONEY_API_KEY', ''),
    'MOOV_MONEY_API_URL': os.getenv('MOOV_MONEY_API_URL', ''),
    'WAVE_API_KEY': os.getenv('WAVE_API_KEY', ''),
    'PAYMENT_RETURN_URL': os.getenv('PAYMENT_RETURN_URL', 'http://localhost:4200/client/missions'),
    'PAYMENT_CANCEL_URL': os.getenv('PAYMENT_CANCEL_URL', 'http://localhost:4200/client/missions'),
    'PAYMENT_WEBHOOK_URL': os.getenv('PAYMENT_WEBHOOK_URL', ''),
}

# Mode de paiement des missions :
# - 'escrow' (défaut, comportement historique) : le client paie à la création, fonds en séquestre,
#   caution prestataire/entreprise, commission plateforme.
# - 'direct' : mise en relation seule. Mission publiée sans paiement, aucune caution,
#   client et prestataire se paient directement entre eux à la fin.
PAYMENT_MODE = os.getenv('PAYMENT_MODE', 'direct').strip().lower()
if PAYMENT_MODE not in ('escrow', 'direct'):
    PAYMENT_MODE = 'direct'

# Paiement direct : revenus de la plateforme (FCFA). Ajustables par variables d'environnement.
DIRECT_MODE_PRICES = {
    'provider_pro': int(os.getenv('PRICE_PROVIDER_PRO', '3000')),
    'enterprise_pro': int(os.getenv('PRICE_ENTERPRISE_PRO', '15000')),
    'mission_boost': int(os.getenv('PRICE_MISSION_BOOST', '1000')),
    'profile_boost': int(os.getenv('PRICE_PROFILE_BOOST', '1500')),
    'client_regular': int(os.getenv('PRICE_CLIENT_REGULAR', '20000')),
}
# Lancement : jusqu'à cette date incluse (AAAA-MM-JJ), candidatures illimitées pour tous et
# abonnements Pro non vendus. Vide = pas de période gratuite.
LAUNCH_FREE_UNTIL = os.getenv('LAUNCH_FREE_UNTIL', '').strip()
# Numéro WhatsApp du conseiller des abonnés « Client régulier » (ex. +22370123456)
CLIENT_REGULAR_WHATSAPP = os.getenv('CLIENT_REGULAR_WHATSAPP', '').strip()
# Candidatures gratuites par mois sans abonnement
DIRECT_MODE_FREE_APPLICATIONS = int(os.getenv('FREE_APPLICATIONS_PER_MONTH', '5'))

# Paiements fictifs (aucun argent débité). Refusés en production : sans clé de paiement,
# l'appli répond « paiement indisponible » au lieu d'accepter gratuitement.
ALLOW_SIMULATED_PAYMENTS = os.getenv('ALLOW_SIMULATED_PAYMENTS', str(DEBUG)).lower() == 'true'

# Passerelle de paiement : 'simulated' (OTP 1234, aucun appel externe) ou 'jemenipay'.
PAYMENT_GATEWAY = os.getenv('PAYMENT_GATEWAY', 'simulated').lower()

# Jɛmɛnipay (https://jemeni.net/docs) : MODE=sandbox avec une clé pk_test_, live avec pk_live_.
JEMENIPAY_CONFIG = {
    'MODE': os.getenv('JEMENIPAY_MODE', 'sandbox').lower(),
    'API_KEY': os.getenv('JEMENIPAY_API_KEY', ''),
    'SECRET_KEY': os.getenv('JEMENIPAY_SECRET_KEY', ''),
    'TOKEN': os.getenv('JEMENIPAY_TOKEN', ''),
    'WEBHOOK_SECRET': os.getenv('JEMENIPAY_WEBHOOK_SECRET', ''),
    'BASE_URL': os.getenv('JEMENIPAY_BASE_URL', 'https://jemeni.net/api'),
    # Seul numéro accepté par le sandbox Jɛmɛnipay
    'SANDBOX_PHONE': os.getenv('JEMENIPAY_SANDBOX_PHONE', '98745632'),
    # checkout : page hébergée (tout payeur) ; direct : push, réservé aux payeurs ayant un compte Jɛmɛnipay
    'FLOW': os.getenv('JEMENIPAY_FLOW', 'checkout').lower(),
}

AUTH_USER_MODEL = 'users.User'

_LOG_DIR = BASE_DIR / 'logs'
_LOG_DIR.mkdir(parents=True, exist_ok=True)

LOGGING = {
    'version': 1,
    'disable_existing_loggers': False,
    'formatters': {
        'verbose': {
            'format': '[{asctime}] {levelname} {name}: {message}',
            'style': '{',
        },
    },
    'handlers': {
        'console': {
            'class': 'logging.StreamHandler',
            'formatter': 'verbose',
        },
        'file': {
            'class': 'logging.FileHandler',
            'filename': _LOG_DIR / 'django.log',
            'formatter': 'verbose',
        },
    },
    'root': {
        'handlers': ['console', 'file'],
        'level': os.getenv('LOG_LEVEL', 'INFO'),
    },
    'loggers': {
        'django.request': {'level': 'WARNING', 'propagate': True},
        'apps': {'level': os.getenv('LOG_LEVEL', 'INFO'), 'propagate': True},
    },
}
