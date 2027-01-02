"""Tests des photos / documents contextuels d'une mission."""
import base64

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APIClient

from apps.missions.models import Mission, MissionMedia

PNG = base64.b64decode(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
)


@pytest.fixture(autouse=True)
def _media_root(settings, tmp_path):
    settings.MEDIA_ROOT = str(tmp_path)


def _api(user):
    api = APIClient()
    api.force_authenticate(user=user)
    return api


def _upload(api, mission, name='panne.png'):
    return api.post(
        f'/api/missions/{mission.id}/media/',
        {'file': SimpleUploadedFile(name, PNG, content_type='image/png'), 'field_name': 'context_photos'},
        format='multipart',
    )


@pytest.mark.django_db
def test_client_upload_is_visible_in_detail(funded_mission, client_user):
    api = _api(client_user)
    resp = _upload(api, funded_mission)
    assert resp.status_code == 201, resp.content
    assert resp.data['url'].split('?')[0].endswith('.png')

    detail = api.get(f'/api/missions/{funded_mission.id}/')
    assert [m['id'] for m in detail.data['media']] == [resp.data['id']]


@pytest.mark.django_db
def test_only_client_can_upload(funded_mission, provider_user):
    resp = _upload(_api(provider_user), funded_mission)
    assert resp.status_code in (403, 404)
    assert not MissionMedia.objects.filter(mission=funded_mission).exists()


@pytest.mark.django_db
def test_client_can_delete_before_start(funded_mission, client_user):
    api = _api(client_user)
    media_id = _upload(api, funded_mission).data['id']

    resp = api.delete(f'/api/missions/{funded_mission.id}/media/{media_id}/')
    assert resp.status_code == 204
    assert not MissionMedia.objects.filter(id=media_id).exists()


@pytest.mark.django_db
def test_media_locked_once_mission_started(funded_mission, client_user, provider_user):
    api = _api(client_user)
    media_id = _upload(api, funded_mission).data['id']
    funded_mission.provider = provider_user
    funded_mission.status = Mission.Status.IN_PROGRESS
    funded_mission.save(update_fields=['provider', 'status'])

    assert _upload(api, funded_mission).status_code == 400
    assert api.delete(f'/api/missions/{funded_mission.id}/media/{media_id}/').status_code == 400
    assert MissionMedia.objects.filter(id=media_id).exists()


@pytest.mark.django_db
def test_max_files_per_field(funded_mission, client_user):
    api = _api(client_user)
    for i in range(8):
        assert _upload(api, funded_mission, f'p{i}.png').status_code == 201
    assert _upload(api, funded_mission, 'p9.png').status_code == 400
