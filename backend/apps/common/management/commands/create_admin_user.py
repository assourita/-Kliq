import os
from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model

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
        
        # Set user type to admin
        admin.user_type = User.UserType.ADMIN
        admin.kyc_status = User.KYCStatus.VERIFIED
        admin.phone_number = '+223123456789'
        admin.save()
        
        self.stdout.write(self.style.SUCCESS(f'Admin user {username} created successfully'))
