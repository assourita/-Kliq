"""API admin générique (miroir de l'admin Django) + inscription sans vérification email."""

import pytest
from django.contrib import admin
from rest_framework.test import APIClient

from apps.missions.models import Category
from apps.users.models import User


@pytest.fixture
def staff_user(db):
    return User.objects.create_superuser(
        username='staff_admin_api', email='staff_admin_api@test.ml', password='Adm1n!pass-42',
        user_type='admin',
    )


@pytest.fixture
def api(staff_user):
    c = APIClient()
    c.force_authenticate(staff_user)
    return c


def test_non_staff_is_refused(client_user):
    c = APIClient()
    c.force_authenticate(client_user)
    assert c.get('/api/admin-data/models/').status_code == 403


def test_models_list_matches_django_admin(api):
    res = api.get('/api/admin-data/models/')
    assert res.status_code == 200
    keys = {m['key'] for app in res.json() for m in app['models']}
    registered = {f'{m._meta.app_label}.{m._meta.model_name}' for m in admin.site._registry}
    assert keys == registered


@pytest.mark.parametrize('model', list(admin.site._registry), ids=lambda m: m._meta.label_lower)
def test_every_admin_model_list_detail_and_add_form(api, model):
    base = f'/api/admin-data/{model._meta.app_label}/{model._meta.model_name}/'
    res = api.get(base)
    assert res.status_code == 200, res.content[:500]
    data = res.json()
    assert data['columns']
    if data['perms']['add']:
        add = api.get(base + 'add/')
        assert add.status_code == 200, add.content[:500]
        assert add.json()['fieldsets']
    if data['rows']:
        pk = data['rows'][0]['pk']
        detail = api.get(f'{base}{pk}/')
        assert detail.status_code == 200, detail.content[:500]
        assert api.get(f'{base}{pk}/history/').status_code == 200
    # filtres : chaque choix doit être réutilisable tel quel
    for f in data['filters'][:3]:
        for choice in f['choices'][:3]:
            r = api.get(base, choice['params'])
            assert r.status_code == 200, (f['title'], choice, r.content[:300])


def test_search_and_ordering(api):
    res = api.get('/api/admin-data/users/user/', {'q': 'staff_admin_api'})
    assert res.status_code == 200
    assert any(r['repr'] for r in res.json()['rows'])
    col = next(c for c in res.json()['columns'] if c['sortable'])
    assert api.get('/api/admin-data/users/user/', {'o': f"-{col['index']}"}).status_code == 200


def test_category_crud_roundtrip(api):
    base = '/api/admin-data/missions/category/'
    form = api.get(base + 'add/').json()
    payload = {}
    for fs in form['fieldsets']:
        for f in fs['fields']:
            if f['type'] != 'readonly':
                payload[f['name']] = f['value']
    payload.update({'name': 'Catégorie API admin', 'slug': 'categorie-api-admin'})
    created = api.post(base, payload, format='json')
    assert created.status_code == 201, created.content[:800]
    pk = created.json()['pk']
    assert Category.objects.filter(pk=pk, name='Catégorie API admin').exists()

    updated = api.patch(f'{base}{pk}/', {'name': 'Catégorie API admin 2'}, format='json')
    assert updated.status_code == 200, updated.content[:800]
    assert Category.objects.get(pk=pk).name == 'Catégorie API admin 2'

    assert api.get(f'{base}{pk}/delete-preview/').status_code == 200
    deleted = api.delete(f'{base}{pk}/')
    assert deleted.status_code == 200, deleted.content[:500]
    assert not Category.objects.filter(pk=pk).exists()


def test_invalid_form_returns_field_errors(api):
    res = api.post('/api/admin-data/missions/category/', {'name': ''}, format='json')
    assert res.status_code == 400
    assert 'name' in res.json()['errors']


def test_bulk_action_and_password_change(api, client_user):
    User.objects.filter(pk=client_user.pk).update(email_verified=False)
    res = api.post('/api/admin-data/users/user/action/', {
        'action': 'verify_email', 'ids': [str(client_user.pk)],
    }, format='json')
    assert res.status_code == 200, res.content[:500]
    client_user.refresh_from_db()
    assert client_user.email_verified is True

    pwd = api.post(f'/api/admin-data/users/user/{client_user.pk}/password/', {
        'password1': 'N0uveau!motdepasse', 'password2': 'N0uveau!motdepasse',
    }, format='json')
    assert pwd.status_code == 200, pwd.content[:500]
    client_user.refresh_from_db()
    assert client_user.check_password('N0uveau!motdepasse')


def test_registration_is_verified_and_can_login(db):
    c = APIClient()
    res = c.post('/api/users/register/', {
        'email': 'auto.verif@test.ml', 'username': 'autoverif', 'password': 'Sup3r!secret-pass',
        'password_confirm': 'Sup3r!secret-pass', 'first_name': 'Auto', 'last_name': 'Verif',
        'user_type': 'client',
    }, format='json')
    assert res.status_code == 201, res.content[:800]
    assert res.json()['email_verification_required'] is False
    assert User.objects.get(email='auto.verif@test.ml').email_verified is True

    login = c.post('/api/auth/token/', {'email': 'auto.verif@test.ml', 'password': 'Sup3r!secret-pass'}, format='json')
    assert login.status_code == 200, login.content[:500]
    assert 'access' in login.json()
