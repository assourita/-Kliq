import os

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand

User = get_user_model()

# Mot de passe public des anciennes versions : il est refusé, et retiré s'il sert encore.
OLD_DEFAULT_PASSWORD = 'admin123'


class Command(BaseCommand):
    help = "Crée l'administrateur à partir de ADMIN_EMAIL et ADMIN_PASSWORD, s'il n'existe pas."

    def handle(self, *args, **options):
        username = os.getenv('ADMIN_USERNAME', 'admin')
        email = os.getenv('ADMIN_EMAIL', 'admin@blocktask.com')
        password = os.getenv('ADMIN_PASSWORD', '')
        usable = len(password) >= 10 and password != OLD_DEFAULT_PASSWORD

        admin = User.objects.filter(username=username).first()
        if admin:
            if not settings.DEBUG and admin.check_password(OLD_DEFAULT_PASSWORD):
                if usable:
                    admin.set_password(password)
                else:
                    admin.set_unusable_password()
                admin.save(update_fields=['password'])
                self.stdout.write(self.style.WARNING(
                    f"{username} utilisait l'ancien mot de passe public : "
                    + ('remplacé par ADMIN_PASSWORD.' if usable else
                       'connexion bloquée. Définissez ADMIN_PASSWORD (10 caractères minimum) puis redéployez.')
                ))
            elif admin.is_superuser and usable and not admin.has_usable_password():
                admin.set_password(password)
                admin.save(update_fields=['password'])
                self.stdout.write(self.style.SUCCESS(f'Mot de passe de {username} défini.'))
            else:
                self.stdout.write(f'Admin user {username} already exists')
            return

        if not usable:
            if not settings.DEBUG:
                self.stdout.write(self.style.WARNING(
                    'Administrateur non créé : définissez ADMIN_PASSWORD (10 caractères minimum).'
                ))
                return
            password = password or OLD_DEFAULT_PASSWORD

        admin = User.objects.create_superuser(username=username, email=email, password=password)
        admin.user_type = User.UserType.ADMIN
        admin.kyc_status = User.KYCStatus.VERIFIED
        admin.save()
        self.stdout.write(self.style.SUCCESS(f'Admin user {username} created successfully'))
