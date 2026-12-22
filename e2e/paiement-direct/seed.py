# Données de démonstration pour le parcours navigateur (à lancer avec : python manage.py shell < seed.py).
from decimal import Decimal
from datetime import timedelta
from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils import timezone
from apps.users.models import User, ProviderProfile
from apps.payments.models import UserPaymentMethod
from apps.missions.models import Category, Mission

png = lambda: SimpleUploadedFile('id.png', b'\x89PNG\r\n\x1a\n', content_type='image/png')
def mk(username, user_type, first, phone, **kw):
    u = User.objects.create_user(username=username, email=f'{username}@demo.ml', password='Demo12345!', user_type=user_type,
        first_name=first, last_name='Démo', phone_number=phone, phone_verified=True, nina='ML'+phone[-10:], city='Bamako',
        address='Hamdallaye', id_card_front=png(), id_card_back=png(), selfie_verification=png(), kyc_status='verified',
        email_verified=True, **kw)
    return u
client = mk('awa', 'client', 'Awa', '+22370001111')
prov = mk('moussa', 'provider', 'Moussa', '+22370002222')
ProviderProfile.objects.filter(user=prov).update(skills=['ménage'], categories=['nettoyage-menage'], is_available=True)
UserPaymentMethod.objects.create(user=prov, type='mobile_money', phone_number='+22370002222', operator='orange', is_default=True)
admin = User.objects.create_user(username='admin', email='admin@demo.ml', password='Demo12345!', user_type='admin', is_staff=True, is_superuser=True, first_name='Admin', email_verified=True)
cat, _ = Category.objects.get_or_create(slug='nettoyage-menage', defaults={'name': 'Nettoyage & Ménage'})
done = Mission.objects.create(client=client, provider=prov, category=cat, title='Ménage appartement Hamdallaye',
    description='Ménage complet, trois pièces.', budget=Decimal('15000'), deadline=timezone.now()+timedelta(days=1),
    status=Mission.Status.COMPLETED, completed_at=timezone.now()-timedelta(hours=80), delivery_address='Hamdallaye')
print('ok', done.id)
