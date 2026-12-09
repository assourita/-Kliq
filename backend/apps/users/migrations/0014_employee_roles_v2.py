from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('users', '0013_employee_payroll'),
    ]

    operations = [
        migrations.AddField(
            model_name='employee',
            name='skills',
            field=models.JSONField(blank=True, default=list),
        ),
        migrations.AddField(
            model_name='employee',
            name='is_available',
            field=models.BooleanField(default=True),
        ),
        migrations.AlterField(
            model_name='employee',
            name='role',
            field=models.CharField(
                choices=[
                    ('admin', 'Administrateur'),
                    ('operations', 'Responsable opérationnel'),
                    ('commercial', 'Gestionnaire commercial'),
                    ('technician', 'Technicien'),
                    ('agent', 'Intervenant'),
                    ('manager', 'Manager'),
                    ('accountant', 'Comptable'),
                    ('hr', 'Ressources Humaines'),
                ],
                default='agent',
                max_length=20,
            ),
        ),
    ]
