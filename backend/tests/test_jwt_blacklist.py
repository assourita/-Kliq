"""Logout blacklist : le refresh token ne doit plus fonctionner après déconnexion."""
import pytest
from django.urls import reverse
from rest_framework.test import APIClient


@pytest.mark.django_db
def test_logout_blacklists_refresh_token(client_user):
    api = APIClient()
    login = api.post(
        reverse('token_obtain_pair'),
        {'email': client_user.email, 'password': 'testpass123'},
        format='json',
    )
    assert login.status_code == 200, login.content
    access = login.data['access']
    refresh = login.data['refresh']

    # Refresh OK avant logout
    ok = api.post(reverse('token_refresh'), {'refresh': refresh}, format='json')
    assert ok.status_code == 200
    # Après rotation, utiliser le nouveau refresh pour logout
    refresh = ok.data.get('refresh') or refresh

    api.credentials(HTTP_AUTHORIZATION=f'Bearer {access}')
    logout = api.post(reverse('auth_logout'), {'refresh': refresh}, format='json')
    assert logout.status_code == 200, logout.content

    # Refresh doit échouer
    banned = api.post(reverse('token_refresh'), {'refresh': refresh}, format='json')
    assert banned.status_code == 401
