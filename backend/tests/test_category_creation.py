"""Création de mission par catégorie : catalogue, règles, lieux, médias."""
from datetime import timedelta
from decimal import Decimal

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.missions.category_rules import get_category_rule, is_remote_mission
from apps.missions.models import Category, Mission
from apps.payments.models import Payment


def _api(user):
    api = APIClient()
    api.force_authenticate(user=user)
    return api


def _cat(slug, name):
    cat, _ = Category.objects.get_or_create(slug=slug, defaults={'name': name, 'is_active': True})
    return cat


@pytest.mark.django_db
def test_public_categories_returns_full_catalog_without_legacy():
    for i in range(25):
        _cat(f'cat-extra-{i}', f'Catégorie extra {i}')
    _cat('menage', 'Ménage')
    _cat('nettoyage-menage', 'Nettoyage & Ménage')
    _cat('plomberie', 'Plomberie')

    api = APIClient()
    res = api.get('/api/categories/')
    assert res.status_code == 200
    payload = res.data
    assert isinstance(payload, list)
    slugs = {c['slug'] for c in payload}
    assert 'menage' not in slugs
    assert 'nettoyage-menage' in slugs
    assert 'plomberie' in slugs
    assert len(payload) >= 25


@pytest.mark.django_db
def test_menage_alias_uses_cleaning_rules():
    cat = _cat('menage', 'Ménage')
    rule = get_category_rule(cat)
    assert rule.slug == 'nettoyage-menage'
    assert rule.requires_pickup is False
    assert rule.requires_delivery is False
    assert rule.date_label == 'Date de travail'


@pytest.mark.django_db
def test_remote_categories_skip_address(client_user):
    cat = _cat('traduction', 'Traduction')
    rule = get_category_rule(cat)
    assert rule.mission_type == 'remote'
    assert is_remote_mission(rule)

    api = _api(client_user)
    deadline = (timezone.now() + timedelta(days=2)).isoformat()
    res = api.post('/api/missions/', {
        'title': 'Traduction contrat',
        'description': 'FR vers EN',
        'category': str(cat.id),
        'budget': '15000',
        'deadline': deadline,
        'custom_data': {
            'source_language': 'Français',
            'target_language': 'Anglais',
        },
        'payment_method': 'mobile_money',
        'phone_number': '+22370001234',
        'operator': 'orange',
    }, format='json')
    assert res.status_code == 201, res.content
    mission = Mission.objects.get(id=res.data['id'])
    assert mission.delivery_address == 'À distance'


@pytest.mark.django_db
def test_home_service_requires_gps(client_user):
    cat = _cat('plomberie', 'Plomberie')
    api = _api(client_user)
    deadline = (timezone.now() + timedelta(days=2)).isoformat()
    res = api.post('/api/missions/', {
        'title': 'Fuite cuisine',
        'description': 'Fuite sous évier',
        'category': str(cat.id),
        'budget': '12000',
        'deadline': deadline,
        'delivery_address': 'Hamdallaye Bamako',
        'custom_data': {
            'leak_type': 'Fuite robinet',
            'location': 'Cuisine',
            'urgency': 'Haute',
        },
    }, format='json')
    assert res.status_code == 400
    assert 'delivery_latitude' in res.data


@pytest.mark.django_db
def test_delivery_requires_contacts_and_gps(client_user):
    cat = _cat('livraison-colis', 'Livraison de colis')
    api = _api(client_user)
    deadline = (timezone.now() + timedelta(days=2)).isoformat()
    payload = {
        'title': 'Colis Bamako',
        'description': 'Carton fragile',
        'category': str(cat.id),
        'budget': '8000',
        'deadline': deadline,
        'pickup_address': 'ACI 2000',
        'delivery_address': 'Badalabougou',
        'pickup_latitude': 12.63,
        'pickup_longitude': -8.00,
        'delivery_latitude': 12.62,
        'delivery_longitude': -7.98,
        'merchandise_value': '20000',
        'custom_data': {
            'package_type': 'Carton',
            'weight': 2,
            'package_count': 1,
        },
    }
    res = api.post('/api/missions/', payload, format='json')
    assert res.status_code == 400
    assert 'pickup_contact_name' in res.data

    payload.update({
        'pickup_contact_name': 'Awa',
        'pickup_contact_phone': '70001111',
        'delivery_contact_name': 'Moussa',
        'delivery_contact_phone': '70002222',
    })
    res = api.post('/api/missions/', payload, format='json')
    assert res.status_code == 201, res.content


@pytest.mark.django_db
def test_confirm_payment_blocked_without_required_media(client_user):
    cat = _cat('nettoyage-menage', 'Nettoyage & Ménage')
    api = _api(client_user)
    deadline = (timezone.now() + timedelta(days=2)).isoformat()
    res = api.post('/api/missions/', {
        'title': 'Ménage appartement',
        'description': 'Nettoyage complet',
        'category': str(cat.id),
        'budget': '10000',
        'deadline': deadline,
        'delivery_address': 'Hippodrome Bamako',
        'delivery_latitude': 12.64,
        'delivery_longitude': -8.01,
        'custom_data': {'property_type': 'Appartement'},
        'payment_method': 'mobile_money',
        'phone_number': '+22370001234',
        'operator': 'orange',
    }, format='json')
    assert res.status_code == 201, res.content
    payment = Payment.objects.get(mission_id=res.data['id'])
    confirm = api.post(f'/api/payments/payments/{payment.id}/confirm_payment/', {'otp': '1234'}, format='json')
    assert confirm.status_code == 400
    assert 'Photos' in (confirm.data.get('detail') or '')


@pytest.mark.django_db
def test_canonical_catalog_includes_gardiennage_and_excludes_legacy():
    _cat('gardiennage', 'Gardiennage')
    _cat('menage', 'Ménage')
    _cat('nettoyage-menage', 'Nettoyage & Ménage')
    api = APIClient()
    res = api.get('/api/categories/')
    slugs = {c['slug'] for c in res.data}
    assert 'gardiennage' in slugs
    assert 'menage' not in slugs
    assert 'nettoyage-menage' in slugs


@pytest.mark.django_db
def test_menage_schema_uses_cleaning_fields():
    cat = _cat('menage', 'Ménage')
    api = APIClient()
    res = api.get(f'/api/categories/{cat.slug}/schema/')
    assert res.status_code == 200
    assert res.data['rule']['slug'] == 'nettoyage-menage'
    names = {f['name'] for f in res.data['custom_fields']}
    assert 'property_type' in names
    assert 'box_count' not in names


@pytest.mark.django_db
def test_online_course_skips_address(client_user):
    cat = _cat('cours-particuliers', 'Cours particuliers')
    api = _api(client_user)
    deadline = (timezone.now() + timedelta(days=2)).isoformat()
    res = api.post('/api/missions/', {
        'title': 'Cours maths en ligne',
        'description': 'Soutien terminale',
        'category': str(cat.id),
        'budget': '8000',
        'deadline': deadline,
        'custom_data': {
            'subject': 'Mathématiques',
            'course_mode': 'En ligne',
        },
    }, format='json')
    assert res.status_code == 201, res.content
    mission = Mission.objects.get(id=res.data['id'])
    assert mission.delivery_address == 'À distance'


@pytest.mark.django_db
def test_autre_remote_skips_address(client_user):
    cat = _cat('autre', 'Autre')
    api = _api(client_user)
    deadline = (timezone.now() + timedelta(days=2)).isoformat()
    res = api.post('/api/missions/', {
        'title': 'Besoin à distance',
        'description': 'Assistance en ligne',
        'category': str(cat.id),
        'budget': '7000',
        'deadline': deadline,
        'custom_data': {'service_shape': 'À distance'},
    }, format='json')
    assert res.status_code == 201, res.content


@pytest.mark.django_db
def test_legal_consult_remote_skips_address(client_user):
    cat = _cat('conseil-juridique', 'Conseil juridique')
    api = _api(client_user)
    deadline = (timezone.now() + timedelta(days=2)).isoformat()
    res = api.post('/api/missions/', {
        'title': 'Consultation contrat',
        'description': 'Relecture bail',
        'category': str(cat.id),
        'budget': '20000',
        'deadline': deadline,
        'custom_data': {
            'legal_topic': 'Bail commercial',
            'consultation_mode': 'À distance',
        },
    }, format='json')
    assert res.status_code == 201, res.content
    mission = Mission.objects.get(id=res.data['id'])
    assert mission.delivery_address == 'À distance'


@pytest.mark.django_db
def test_accounting_requires_need_and_period(client_user):
    cat = _cat('comptabilite', 'Comptabilité')
    api = _api(client_user)
    deadline = (timezone.now() + timedelta(days=2)).isoformat()
    res = api.post('/api/missions/', {
        'title': 'Déclaration TVA',
        'description': 'TVA trimestre',
        'category': str(cat.id),
        'budget': '25000',
        'deadline': deadline,
        'custom_data': {},
    }, format='json')
    assert res.status_code == 400
    assert 'custom_data' in res.data


@pytest.mark.django_db
def test_courses_require_shopping_advance(client_user):
    cat = _cat('courses-achats', 'Courses & Achats')
    api = _api(client_user)
    deadline = (timezone.now() + timedelta(days=2)).isoformat()
    res = api.post('/api/missions/', {
        'title': 'Courses marché',
        'description': 'Fruits et légumes',
        'category': str(cat.id),
        'budget': '5000',
        'deadline': deadline,
        'pickup_address': 'Marché Medina',
        'delivery_address': 'Hamdallaye',
        'pickup_latitude': 12.63,
        'pickup_longitude': -8.00,
        'delivery_latitude': 12.64,
        'delivery_longitude': -8.01,
        'pickup_contact_name': 'Awa',
        'pickup_contact_phone': '70001111',
        'delivery_contact_name': 'Moussa',
        'delivery_contact_phone': '70002222',
        'custom_data': {
            'shopping_list': 'Tomates, oignons',
            'store_name': 'Marché Medina',
        },
    }, format='json')
    assert res.status_code == 400
    assert 'estimated_amount' in str(res.data)


@pytest.mark.django_db
def test_tech_remote_skips_address(client_user):
    cat = _cat('technologie', 'Technologie')
    api = _api(client_user)
    deadline = (timezone.now() + timedelta(days=2)).isoformat()
    res = api.post('/api/missions/', {
        'title': 'Dépannage Windows',
        'description': 'PC ne démarre plus',
        'category': str(cat.id),
        'budget': '10000',
        'deadline': deadline,
        'custom_data': {
            'device_type': 'PC portable',
            'intervention_mode': 'À distance',
            'problem_description': 'Écran noir au démarrage',
        },
    }, format='json')
    assert res.status_code == 201, res.content
