"""BlockTask 2.0 Phase 6 — rôles, catalogue collectif, exécutant, performance."""

from decimal import Decimal
from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.catalog.models import Service
from apps.enterprises.permissions import (
    MANAGE_CATALOG,
    ROLE_PERMISSIONS,
    employee_has_permission,
    user_can,
)
from apps.missions.models import Mission
from apps.users.models import Employee, EnterpriseProfile


@pytest.fixture
def api():
    return APIClient()


@pytest.fixture
def enterprise_employee(db, enterprise_user):
    profile = enterprise_user.enterprise_profile
    return Employee.objects.create(
        enterprise=profile,
        first_name='Awa',
        last_name='Traore',
        email='awa.tech@test.ml',
        phone='+22370001122',
        position='Technicien froid',
        role=Employee.Role.TECHNICIAN,
        skills=['climatisation', 'électricité'],
        is_available=True,
        is_active=True,
    )


@pytest.mark.django_db
def test_role_permissions_matrix():
    assert MANAGE_CATALOG in ROLE_PERMISSIONS['commercial']
    assert MANAGE_CATALOG not in ROLE_PERMISSIONS['technician']
    assert 'execute_missions' in ROLE_PERMISSIONS['technician']
    assert 'view_finances' in ROLE_PERMISSIONS['accountant']


@pytest.mark.django_db
def test_employee_has_permission(enterprise_employee):
    assert employee_has_permission(enterprise_employee, 'execute_missions')
    assert not employee_has_permission(enterprise_employee, MANAGE_CATALOG)


@pytest.mark.django_db
def test_enterprise_owner_can_everything(enterprise_user):
    profile = enterprise_user.enterprise_profile
    assert user_can(enterprise_user, profile, MANAGE_CATALOG)
    assert user_can(enterprise_user, profile, 'view_reports')


@pytest.mark.django_db
def test_roles_catalog_endpoint(api, enterprise_user):
    api.force_authenticate(enterprise_user)
    res = api.get('/api/enterprises/roles/')
    assert res.status_code == 200, res.data
    values = {r['value'] for r in res.data['roles']}
    assert 'operations' in values
    assert 'commercial' in values
    assert 'technician' in values
    assert 'owner' not in values


@pytest.mark.django_db
def test_my_permissions_owner(api, enterprise_user):
    api.force_authenticate(enterprise_user)
    res = api.get('/api/enterprises/me/permissions/')
    assert res.status_code == 200, res.data
    assert res.data['role'] == 'owner'
    assert res.data['can_manage_catalog'] is True


@pytest.mark.django_db
def test_collective_catalog_create_and_list(api, enterprise_user, category):
    api.force_authenticate(enterprise_user)
    create = api.post(
        '/api/catalog/services/',
        {
            'title': 'Dépannage clim entreprise',
            'description': 'Intervention collective Bamako',
            'pricing_type': 'fixed',
            'price': '25000',
            'currency': 'XOF',
            'category': str(category.id),
            'city': 'Bamako',
            'status': 'active',
        },
        format='json',
    )
    assert create.status_code == 201, create.data
    service = Service.objects.get(id=create.data['id'])
    assert service.enterprise_id == enterprise_user.enterprise_profile.id

    res = api.get('/api/enterprises/catalog/')
    assert res.status_code == 200, res.data
    assert res.data['count'] >= 1
    ids = {str(s['id']) for s in res.data['results']}
    assert str(service.id) in ids


@pytest.mark.django_db
def test_executing_employee_payload_enriched(
    api, client_user, enterprise_user, enterprise_employee, category,
):
    mission = Mission.objects.create(
        client=client_user,
        provider=enterprise_user,
        category=category,
        title='Intervention clim',
        description='Urgence',
        budget=Decimal('25000'),
        currency='XOF',
        deadline=timezone.now() + timedelta(days=2),
        status=Mission.Status.ACCEPTED,
        pickup_address='Bamako',
        assigned_enterprise=enterprise_user.enterprise_profile,
        executing_employee=enterprise_employee,
    )
    api.force_authenticate(client_user)
    res = api.get(f'/api/missions/{mission.id}/')
    assert res.status_code == 200, res.data
    emp = res.data['executing_employee']
    assert emp['first_name'] == 'Awa'
    assert emp['role'] == 'technician'
    assert emp['phone'] == '+22370001122'
    assert emp['position'] == 'Technicien froid'
    assert 'climatisation' in emp['skills']


@pytest.mark.django_db
def test_performance_report(api, enterprise_user, enterprise_employee, client_user, category):
    Mission.objects.create(
        client=client_user,
        provider=enterprise_user,
        category=category,
        title='Mission terminée',
        description='OK',
        budget=Decimal('10000'),
        currency='XOF',
        deadline=timezone.now() + timedelta(days=1),
        status=Mission.Status.COMPLETED,
        pickup_address='Bamako',
        assigned_enterprise=enterprise_user.enterprise_profile,
        executing_employee=enterprise_employee,
    )
    api.force_authenticate(enterprise_user)
    res = api.get('/api/enterprises/performance/')
    assert res.status_code == 200, res.data
    assert res.data['employees_count'] >= 1
    row = next(r for r in res.data['employees'] if r['employee_id'] == str(enterprise_employee.id))
    assert row['missions_assigned'] >= 1
    assert row['missions_completed'] >= 1
    assert row['role'] == 'technician'


@pytest.mark.django_db
def test_create_employee_with_new_role(api, enterprise_user):
    api.force_authenticate(enterprise_user)
    res = api.post(
        '/api/users/enterprise/employees/',
        {
            'first_name': 'Moussa',
            'last_name': 'Diallo',
            'email': 'moussa.ops@test.ml',
            'phone': '+22370009988',
            'position': 'Ops',
            'role': 'operations',
        },
        format='json',
    )
    assert res.status_code == 201, res.data
    assert res.data['role'] == 'operations'
    assert 'assign_missions' in res.data.get('permissions', [])
