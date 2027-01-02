import pytest
from decimal import Decimal
from datetime import timedelta
from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils import timezone

from apps.users.models import User, ProviderProfile
from apps.missions.models import Mission, Category
from apps.payments.models import Payment


@pytest.fixture(autouse=True)
def _historical_payment_mode(settings):
    """Kliq tourne en paiement direct par défaut. Les anciens tests couvrent encore le code
    séquestre présent dans le dépôt : ils gardent 'escrow' sauf s'ils choisissent 'direct'."""
    settings.PAYMENT_MODE = 'escrow'


@pytest.fixture(autouse=True)
def _test_environment(settings):
    """Les parcours testés paient avec la passerelle fictive, interdite en production."""
    from django.core.cache import cache
    settings.ALLOW_SIMULATED_PAYMENTS = True
    cache.clear()


@pytest.fixture(scope='session')
def django_db_setup():
    # Uses the configured database as-is; each test runs in a rolled-back transaction.
    pass


@pytest.fixture
def client_user(db):
    tiny_png = SimpleUploadedFile(
        'id.png', b'\x89PNG\r\n\x1a\n', content_type='image/png'
    )
    return User.objects.create_user(
        username='client_test',
        email='client@test.ml',
        password='testpass123',
        user_type='client',
        first_name='Client',
        last_name='Test',
        phone_number='+22370001234',
        phone_verified=True,
        nina='ML1234001234',
        city='Bamako',
        address='Rue test',
        id_card_front=tiny_png,
        id_card_back=tiny_png,
        selfie_verification=tiny_png,
        kyc_status='verified',
        email_verified=True,
    )


def complete_provider_profile(user):
    """Rend le profil prestataire complet (compétences, catégories, moyen de paiement),
    comme l'exige profile_completion pour accéder à la plateforme."""
    from apps.payments.models import UserPaymentMethod
    ProviderProfile.objects.filter(user=user).update(
        skills=['livraison'], categories=['delivery'], is_available=True,
    )
    UserPaymentMethod.objects.get_or_create(
        user=user, type=UserPaymentMethod.Type.MOBILE_MONEY,
        defaults={'phone_number': user.phone_number or '+22370000000', 'operator': 'orange', 'is_default': True},
    )
    user.refresh_from_db()  # vide le cache provider_profile
    return user


@pytest.fixture
def provider_user(db):
    tiny_png = SimpleUploadedFile(
        'id.png', b'\x89PNG\r\n\x1a\n', content_type='image/png'
    )
    user = User.objects.create_user(
        username='provider_test',
        email='provider@test.ml',
        password='testpass123',
        user_type='provider',
        first_name='Provider',
        last_name='Test',
        phone_number='+22370005678',
        phone_verified=True,
        nina='ML5678005678',
        city='Bamako',
        address='Rue test',
        id_card_front=tiny_png,
        id_card_back=tiny_png,
        selfie_verification=tiny_png,
        kyc_status='verified',
        email_verified=True,
    )
    ProviderProfile.objects.filter(user=user).update(deposit_balance=Decimal('100000'))
    return complete_provider_profile(user)


@pytest.fixture
def enterprise_user(db):
    from apps.users.enterprise_helpers import enterprise_profile_defaults
    from apps.users.models import EnterpriseProfile

    tiny_png = SimpleUploadedFile(
        'id.png', b'\x89PNG\r\n\x1a\n', content_type='image/png'
    )
    user = User.objects.create_user(
        username='enterprise_test',
        email='enterprise@test.ml',
        password='testpass123',
        user_type='enterprise',
        first_name='Gerant',
        last_name='Entreprise',
        phone_number='+22370007890',
        phone_verified=True,
        nina='ML9999009999',
        city='Bamako',
        address='Zone industrielle',
        id_card_front=tiny_png,
        id_card_back=tiny_png,
        selfie_verification=tiny_png,
        kyc_status='verified',
        email_verified=True,
    )
    EnterpriseProfile.objects.get_or_create(
        user=user,
        defaults=enterprise_profile_defaults(user),
    )
    return user


@pytest.fixture
def category(db):
    cat, _ = Category.objects.get_or_create(
        slug='livraison-test',
        defaults={'name': 'Livraison Test'},
    )
    return cat


@pytest.fixture
def funded_mission(db, client_user, category):
    mission = Mission.objects.create(
        client=client_user,
        category=category,
        title='Test mission',
        description='Description test',
        budget=Decimal('5000'),
        currency='XOF',
        deadline=timezone.now() + timedelta(days=1),
        status=Mission.Status.FUNDED,
    )
    Payment.objects.create(
        mission=mission,
        client=client_user,
        amount=Decimal('5000'),
        escrow_amount=Decimal('5000'),
        currency='XOF',
        status=Payment.Status.COMPLETED,
        payment_method=Payment.PaymentMethod.MOBILE_MONEY,
        operator='orange',
        phone_number='+22370000000',
    )
    return mission


@pytest.fixture(autouse=True)
def _no_real_emails(settings):
    """Aucun appel réseau vers Resend / SendGrid pendant les tests : e-mails en mémoire."""
    settings.RESEND_API_KEY = ''
    settings.SENDGRID_API_KEY = ''
    settings.EMAIL_BACKEND = 'django.core.mail.backends.locmem.EmailBackend'


@pytest.fixture(autouse=True)
def _simulated_payments(settings):
    """Les tests n'appellent jamais Jɛmɛnipay, même si backend/.env contient de vraies clés."""
    settings.PAYMENT_GATEWAY = 'simulated'
