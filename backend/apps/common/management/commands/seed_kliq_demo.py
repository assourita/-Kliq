"""
Données de démonstration Kliq (paiement direct) : comptes et missions pour tester l'application.

    python manage.py seed_kliq_demo                # crée ce qui manque
    python manage.py seed_kliq_demo --reset        # supprime puis recrée les missions de démo
    python manage.py seed_kliq_demo --password X   # mot de passe des comptes de démo

Tous les comptes de démo ont une adresse en @demo.kliq.app (sauf l'admin, admin@kliq.app).
À n'utiliser qu'en local ou sur un serveur de test.
"""
import os
from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

DEFAULT_PASSWORD = os.getenv('KLIQ_DEMO_PASSWORD', 'KliqDemo2026!')
DEMO_DOMAIN = 'demo.kliq.app'

CLIENTS = [
    ('awa.toure', 'Awa', 'Touré', '+22370100001', 'Hamdallaye ACI 2000'),
    ('ibrahim.keita', 'Ibrahim', 'Keïta', '+22370100002', 'Badalabougou'),
    ('mariam.diallo', 'Mariam', 'Diallo', '+22370100003', 'Kalaban Coura'),
]

# (identifiant, prénom, nom, téléphone, quartier, catégories, compétences, bio)
PROVIDERS = [
    ('moussa.diarra', 'Moussa', 'Diarra', '+22370200001', 'Lafiabougou',
     ['plomberie', 'maintenance-reparation'], ['plomberie', 'réparation fuites', 'chauffe-eau'],
     'Plombier depuis 12 ans. Fuites, robinets, chauffe-eau, débouchage.'),
    ('fatoumata.kone', 'Fatoumata', 'Koné', '+22370200002', 'Magnambougou',
     ['nettoyage-menage', 'aide-domicile'], ['ménage', 'repassage', 'grand nettoyage'],
     'Ménage soigné pour appartements et bureaux, produits fournis sur demande.'),
    ('adama.traore', 'Adama', 'Traoré', '+22370200003', 'Sogoniko',
     ['electricite', 'climatisation'], ['électricité', 'installation clim', 'dépannage'],
     'Électricien et frigoriste. Installation et entretien de climatiseurs.'),
    ('aminata.sangare', 'Aminata', 'Sangaré', '+22370200004', 'Niarela',
     ['coiffure', 'esthetique'], ['tresses', 'coiffure à domicile', 'maquillage'],
     'Coiffeuse à domicile : tresses, tissages, maquillage pour événements.'),
    ('seydou.coulibaly', 'Seydou', 'Coulibaly', '+22370200005', 'Missira',
     ['livraison-colis', 'demenagement', 'livraison-urgente'], ['livraison moto', 'déménagement'],
     'Livraisons rapides à moto dans tout Bamako, petits déménagements.'),
]

# (catégorie, titre, description, prix, statut, index client, index prestataire, paiement)
# paiement : None, 'declared' ou 'confirmed'
MISSIONS = [
    # Historique terminé : alimente les tarifs indicatifs et les avis
    ('plomberie', 'Réparer une fuite sous l’évier', 'Fuite sous l’évier de la cuisine.', 15000, 'completed', 0, 0, 'confirmed'),
    ('plomberie', 'Changer deux robinets', 'Salle de bain, robinets fournis.', 12000, 'completed', 1, 0, 'confirmed'),
    ('plomberie', 'Déboucher une canalisation', 'Évacuation de la douche bouchée.', 8000, 'completed', 2, 0, 'confirmed'),
    ('plomberie', 'Installer un chauffe-eau', 'Chauffe-eau 50 L déjà acheté.', 25000, 'completed', 0, 0, 'confirmed'),
    ('nettoyage-menage', 'Ménage complet 3 pièces', 'Appartement 3 pièces, cuisine comprise.', 10000, 'completed', 0, 1, 'confirmed'),
    ('nettoyage-menage', 'Grand nettoyage après travaux', 'Poussière de chantier, vitres.', 20000, 'completed', 1, 1, 'confirmed'),
    ('nettoyage-menage', 'Ménage hebdomadaire bureau', 'Bureau de 40 m², une fois par semaine.', 12500, 'completed', 2, 1, 'confirmed'),
    ('electricite', 'Remplacer un disjoncteur', 'Le disjoncteur saute souvent.', 15000, 'completed', 1, 2, 'confirmed'),
    ('electricite', 'Installer 4 prises', 'Salon et chambre.', 18000, 'completed', 2, 2, 'confirmed'),
    ('electricite', 'Dépannage coupure partielle', 'Plus de courant dans la cuisine.', 10000, 'completed', 0, 2, 'confirmed'),
    ('coiffure', 'Tresses pour mariage', 'Samedi matin, à domicile.', 15000, 'completed', 2, 3, 'confirmed'),
    ('livraison-colis', 'Livrer un colis à Kati', 'Petit carton, 3 kg.', 3500, 'completed', 1, 4, 'confirmed'),
    # À payer / à confirmer : parcours paiement direct
    ('climatisation', 'Entretien de 2 climatiseurs', 'Nettoyage filtres et recharge si besoin.', 25000, 'completed', 0, 2, None),
    ('livraison-colis', 'Livraison de documents', 'Enveloppe à remettre en main propre.', 2500, 'completed', 2, 4, 'declared'),
    # En cours
    ('nettoyage-menage', 'Ménage avant réception', 'Vendredi après-midi.', 12000, 'in_progress', 1, 1, None),
    ('demenagement', 'Petit déménagement studio', 'Quelques meubles, 2e étage.', 30000, 'accepted', 0, 4, None),
    ('electricite', 'Installer un ventilateur plafond', 'Ventilateur fourni.', 8000, 'submitted', 2, 2, None),
    # Publiées, ouvertes aux candidatures
    ('plomberie', 'Chauffe-eau qui ne chauffe plus', 'Sans doute la résistance.', 30000, 'funded', 1, None, None),
    ('climatisation', 'Installer un climatiseur', 'Split 1,5 CV, support mural à poser.', 40000, 'funded', 0, None, None),
    ('cours-particuliers', 'Cours de maths niveau 3e', 'Deux séances par semaine.', 20000, 'funded', 2, None, None),
    ('coiffure', 'Coiffure pour baptême', 'Dimanche matin, 3 personnes.', 20000, 'funded', 1, None, None),
    ('livraison-urgente', 'Course urgente pharmacie', 'Ordonnance à récupérer à Hippodrome.', 2000, 'funded', 0, None, None),
]

REVIEWS = [
    (5, 'Travail propre et rapide, je recommande.'),
    (4, 'Très bien, un peu en retard mais efficace.'),
    (5, 'Ponctuel et professionnel.'),
]


def _png():
    return SimpleUploadedFile('id.png', b'\x89PNG\r\n\x1a\n', content_type='image/png')


class Command(BaseCommand):
    help = 'Crée des comptes et des missions de démonstration pour Kliq (paiement direct).'

    def add_arguments(self, parser):
        parser.add_argument('--password', default=DEFAULT_PASSWORD)
        parser.add_argument('--reset', action='store_true', help='Supprime puis recrée les missions de démo.')

    @transaction.atomic
    def handle(self, *args, **opts):
        from apps.missions.models import Category, Mission

        if not Category.objects.exists():
            from apps.missions.create_categories import create_categories
            create_categories()

        password = opts['password']
        if not settings.DEBUG and password == 'KliqDemo2026!':
            raise CommandError(
                'Mot de passe de démo public refusé hors DEBUG : passez --password ou KLIQ_DEMO_PASSWORD.'
            )
        admin = self._admin(password)
        clients = [self._user(c, 'client', password) for c in CLIENTS]
        providers = [self._provider(p, password) for p in PROVIDERS]

        demo_q = Mission.objects.filter(client__email__endswith=f'@{DEMO_DOMAIN}')
        if opts['reset']:
            deleted = demo_q.count()
            demo_q.delete()
            self.stdout.write(f'{deleted} missions de démo supprimées.')
        if demo_q.exists():
            self.stdout.write('Des missions de démo existent déjà (utilisez --reset pour les recréer).')
        else:
            self._missions(clients, providers)

        from apps.users.trust import refresh_verified_badge
        for p in providers:
            refresh_verified_badge(p)

        self.stdout.write(self.style.SUCCESS(
            f'Démo prête : 1 admin ({admin.email}), {len(clients)} clients, {len(providers)} prestataires, '
            f'{demo_q.count()} missions. Comptes en @{DEMO_DOMAIN}.'
        ))

    # ----------------------------------------------------------------- comptes
    def _base_fields(self, login, first, last, phone, district, user_type):
        return dict(
            username=login.replace('.', '_'),
            user_type=user_type,
            first_name=first,
            last_name=last,
            phone_number=phone,
            phone_verified=True,
            nina=f'ML{phone[-8:]}{phone[-4:]}',
            city='Bamako',
            country='Mali',
            address=district,
            kyc_status='verified',
            email_verified=True,
        )

    def _user(self, spec, user_type, password):
        login, first, last, phone, district = spec
        User = get_user_model()
        email = f'{login}@{DEMO_DOMAIN}'
        user = User.objects.filter(email=email).first()
        if user is None:
            fields = self._base_fields(login, first, last, phone, district, user_type)
            fields.update(id_card_front=_png(), id_card_back=_png(), selfie_verification=_png())
            user = User.objects.create_user(email=email, password=password, **fields)
        return user

    def _admin(self, password):
        User = get_user_model()
        admin = User.objects.filter(email='admin@kliq.app').first()
        if admin is None:
            admin = User.objects.create_user(
                username='admin_kliq', email='admin@kliq.app', password=password,
                user_type='admin', first_name='Admin', last_name='Kliq',
                is_staff=True, is_superuser=True, email_verified=True,
            )
        return admin

    def _provider(self, spec, password):
        from apps.payments.models import UserPaymentMethod
        from apps.users.models import ProviderProfile

        login, first, last, phone, district, categories, skills, bio = spec
        user = self._user((login, first, last, phone, district), 'provider', password)
        profile, _ = ProviderProfile.objects.get_or_create(user=user)
        profile.skills = skills
        profile.categories = categories
        profile.is_available = True
        if hasattr(profile, 'bio'):
            profile.bio = bio
        profile.save()
        UserPaymentMethod.objects.get_or_create(
            user=user, type=UserPaymentMethod.Type.MOBILE_MONEY,
            defaults={'phone_number': phone, 'operator': 'orange', 'is_default': True},
        )
        user.refresh_from_db()
        return user

    # ---------------------------------------------------------------- missions
    def _missions(self, clients, providers):
        from apps.missions.models import Category, Mission, MissionReview

        now = timezone.now()
        cats = {c.slug: c for c in Category.objects.all()}
        fallback = cats.get('autre') or Category.objects.first()
        methods = ['cash', 'orange_money', 'moov_money']

        for i, (slug, title, desc, price, status, ci, pi, pay) in enumerate(MISSIONS):
            client = clients[ci]
            provider = providers[pi] if pi is not None else None
            days_ago = len(MISSIONS) - i
            mission = Mission.objects.create(
                client=client,
                provider=provider,
                category=cats.get(slug, fallback),
                title=title,
                description=desc,
                budget=Decimal(price),
                final_price=Decimal(price) if provider else None,
                status=status,
                deadline=now + timedelta(days=3) if status != 'completed' else now - timedelta(days=days_ago - 1),
                delivery_address=f'{client.address}, Bamako',
                delivery_latitude=12.6392,
                delivery_longitude=-8.0029,
            )
            updates = {}
            if status == 'completed':
                updates['completed_at'] = now - timedelta(days=days_ago)
            if pay in ('declared', 'confirmed'):
                updates['direct_payment_method'] = methods[i % len(methods)]
                updates['direct_payment_declared_at'] = now - timedelta(days=days_ago, hours=-1)
            if pay == 'confirmed':
                updates['direct_payment_confirmed_at'] = now - timedelta(days=days_ago, hours=-2)
            if updates:
                Mission.objects.filter(pk=mission.pk).update(**updates)
            # Les dates de création reflètent un historique réaliste.
            Mission.objects.filter(pk=mission.pk).update(created_at=now - timedelta(days=days_ago + 1))

            if pay == 'confirmed':
                rating, comment = REVIEWS[i % len(REVIEWS)]
                MissionReview.objects.create(
                    mission=mission,
                    client_rating=rating, client_comment=comment,
                    client_reviewed_at=now - timedelta(days=days_ago),
                    provider_rating=5, provider_comment='Client agréable, paiement rapide.',
                    provider_reviewed_at=now - timedelta(days=days_ago),
                )
