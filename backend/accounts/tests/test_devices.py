import pytest
from rest_framework.test import APIClient

from accounts.models import PushDevice, User

pytestmark = pytest.mark.django_db

TOKEN = "ExponentPushToken[abcDEF123456]"


def test_register_device(auth, user):
    r = auth.post("/api/v1/me/devices", {"token": TOKEN, "platform": "ios"}, format="json")
    assert r.status_code == 204
    device = PushDevice.objects.get(token=TOKEN)
    assert device.user == user
    assert device.platform == "ios"


def test_register_is_idempotent_and_updates_platform(auth, user):
    auth.post("/api/v1/me/devices", {"token": TOKEN, "platform": "ios"}, format="json")
    auth.post("/api/v1/me/devices", {"token": TOKEN, "platform": "android"}, format="json")
    assert PushDevice.objects.filter(user=user).count() == 1
    assert PushDevice.objects.get(token=TOKEN).platform == "android"


def test_token_moves_to_the_user_signed_in_now(auth, user):
    auth.post("/api/v1/me/devices", {"token": TOKEN, "platform": "ios"}, format="json")
    other = User.objects.create_user(email="marko@example.com")
    other_client = APIClient()
    other_client.force_authenticate(other)
    other_client.post("/api/v1/me/devices", {"token": TOKEN, "platform": "ios"}, format="json")
    assert PushDevice.objects.count() == 1
    assert PushDevice.objects.get(token=TOKEN).user == other


def test_delete_device(auth, user):
    auth.post("/api/v1/me/devices", {"token": TOKEN}, format="json")
    r = auth.delete("/api/v1/me/devices", {"token": TOKEN}, format="json")
    assert r.status_code == 204
    assert not PushDevice.objects.filter(token=TOKEN).exists()


def test_bad_token_is_rejected(auth):
    r = auth.post("/api/v1/me/devices", {"token": "not-a-token"}, format="json")
    assert r.status_code == 400
    assert not PushDevice.objects.exists()


def test_devices_need_sign_in(api):
    assert api.post("/api/v1/me/devices", {"token": TOKEN}, format="json").status_code in (401, 403)
