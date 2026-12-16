from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from apps.missions.models import Category, Mission
from apps.catalog.models import Service
from apps.users.models import UserProfile

User = get_user_model()


class Command(BaseCommand):
    help = 'Seed test data for BlockTask demo'

    def handle(self, *args, **options):
        self.stdout.write('Seeding test data...')

        # Create admin user if not exists
        if not User.objects.filter(username='admin').exists():
            admin = User.objects.create_superuser(
                username='admin',
                email='admin@blocktask.com',
                password='admin123'
            )
            UserProfile.objects.create(
                user=admin,
                phone='+223123456789',
                role='admin',
                is_kyc_verified=True
            )
            self.stdout.write('✓ Admin user created')
        else:
            self.stdout.write('✓ Admin user already exists')

        # Create test client
        if not User.objects.filter(username='client').exists():
            client = User.objects.create_user(
                username='client',
                email='client@blocktask.com',
                password='client123',
                first_name='Client',
                last_name='Test'
            )
            UserProfile.objects.create(
                user=client,
                phone='+22361234567',
                role='client',
                is_kyc_verified=True
            )
            self.stdout.write('✓ Test client created')
        else:
            self.stdout.write('✓ Test client already exists')

        # Create test provider
        if not User.objects.filter(username='provider').exists():
            provider = User.objects.create_user(
                username='provider',
                email='provider@blocktask.com',
                password='provider123',
                first_name='Provider',
                last_name='Test'
            )
            UserProfile.objects.create(
                user=provider,
                phone='+22362345678',
                role='provider',
                is_kyc_verified=True
            )
            self.stdout.write('✓ Test provider created')
        else:
            self.stdout.write('✓ Test provider already exists')

        # Create categories if they don't exist
        categories_data = [
            {'name': 'Livraison', 'description': 'Livraison de colis et documents', 'icon': '📦'},
            {'name': 'Ménage', 'description': 'Services de nettoyage et ménage', 'icon': '🧹'},
            {'name': 'Bricolage', 'description': 'Petits travaux et réparations', 'icon': '🔧'},
            {'name': 'Jardinage', 'description': 'Entretien de jardins et espaces verts', 'icon': '🌱'},
            {'name': 'Informatique', 'description': 'Support et maintenance informatique', 'icon': '💻'},
        ]

        for cat_data in categories_data:
            Category.objects.get_or_create(
                name=cat_data['name'],
                defaults={
                    'description': cat_data['description'],
                    'icon': cat_data['icon'],
                    'is_active': True
                }
            )

        self.stdout.write('✓ Categories seeded')

        self.stdout.write(self.style.SUCCESS('Test data seeded successfully!'))
