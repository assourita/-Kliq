import os

from celery import Celery
from celery.schedules import crontab

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')

app = Celery('blocktask')
app.config_from_object('django.conf:settings', namespace='CELERY')
app.autodiscover_tasks()

app.conf.beat_schedule = {
    'expire-missions-hourly': {
        'task': 'missions.expire_missions',
        'schedule': crontab(minute=0),
    },
    'auto-validate-missions-hourly': {
        'task': 'missions.auto_validate_missions',
        'schedule': crontab(minute=15),
    },
    # Les missions terminées ne sont plus purgées : l'historique et les avis sont conservés.
    'sync-blockchain-events': {
        'task': 'escrow.sync_blockchain_events',
        'schedule': crontab(minute='*/5'),
        'kwargs': {'from_block': 0},
    },
    # Heure de Bamako
    'refresh-verified-badges-daily': {
        'task': 'users.refresh_verified_badges',
        'schedule': crontab(hour=3, minute=40),
    },
    'subscription-reminders-daily': {
        'task': 'subscriptions.send_reminders',
        'schedule': crontab(hour=9, minute=0),
    },
    'client-monthly-summary': {
        'task': 'subscriptions.send_monthly_summaries',
        'schedule': crontab(day_of_month=1, hour=9, minute=30),
    },
    'expire-commercials-hourly': {
        'task': 'offers.expire_commercials',
        'schedule': crontab(minute=20),
    },
}
