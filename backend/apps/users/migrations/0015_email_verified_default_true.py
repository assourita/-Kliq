"""Vérification email désactivée : tous les comptes sont considérés comme vérifiés."""

from django.db import migrations, models


def mark_all_emails_verified(apps, schema_editor):
    User = apps.get_model('users', 'User')
    User.objects.filter(email_verified=False).update(email_verified=True)
    try:
        TrustFactor = apps.get_model('reputation', 'TrustFactor')
    except LookupError:
        return
    TrustFactor.objects.filter(email_verified=False).update(email_verified=True)


class Migration(migrations.Migration):

    dependencies = [
        ('users', '0014_employee_roles_v2'),
        ('reputation', '0002_initial'),
    ]

    operations = [
        migrations.AlterField(
            model_name='user',
            name='email_verified',
            field=models.BooleanField(default=True),
        ),
        migrations.RunPython(mark_all_emails_verified, migrations.RunPython.noop),
    ]
