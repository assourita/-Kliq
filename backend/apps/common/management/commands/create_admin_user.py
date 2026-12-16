import os
from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from apps.users.models import UserProfile

User = get_user_model()


class Command(BaseCommand):
    help = 'Create admin user if not exists'

    def handle(self, *args, **options):
        username = os.getenv('ADMIN_USERNAME', 'admin')
        email = os.getenv('ADMIN_EMAIL', 'admin@blocktask.com')
        password = os.getenv('ADMIN_PASSWORD', 'admin123')

        if User.objects.filter(username=username).exists():
            self.stdout.write(f'Admin user {username} already exists')
            return

        admin = User.objects.create_superuser(
            username=username,
            email=email,
            password=password
        )
        
        UserProfile.objects.create(
            user=admin,
            phone='+223123456789',
            role='admin',
            is_kyc_verified=True
        )
        
        self.stdout.write(self.style.SUCCESS(f'Admin user {username} created successfully'))
