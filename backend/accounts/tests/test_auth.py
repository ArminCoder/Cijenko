import re
from datetime import timedelta

import pytest
from django.core import mail
from django.utils import timezone

from accounts.models import LoginCode, User

pytestmark = pytest.mark.django_db


def start(api, email="ana@example.com"):
    return api.post("/api/v1/auth/email/start", {"email": email}, format="json")


def last_code() -> str:
    return re.search(r"\b(\d{6})\b", mail.outbox[-1].subject)[1]


def test_email_code_signs_in_and_creates_the_account(api):
    assert start(api, "Ana@Example.com").status_code == 204
    assert mail.outbox[-1].to == ["ana@example.com"]
    r = api.post("/api/v1/auth/email/verify", {"email": "ana@example.com", "code": last_code()}, format="json")
    assert r.status_code == 200
    body = r.json()
    assert body["user"]["email"] == "ana@example.com"
    assert body["user"]["plan"] == "free"
    assert body["access"] and body["refresh"]
    assert User.objects.filter(email="ana@example.com").count() == 1
    # only a hash is stored
    assert last_code() not in LoginCode.objects.get().code_hash


def test_a_code_works_once(api):
    start(api)
    code = last_code()
    assert api.post("/api/v1/auth/email/verify", {"email": "ana@example.com", "code": code}, format="json").status_code == 200
    assert api.post("/api/v1/auth/email/verify", {"email": "ana@example.com", "code": code}, format="json").status_code == 400


def test_five_wrong_guesses_lock_the_code(api):
    start(api)
    code = last_code()
    wrong = f"{(int(code) + 1) % 1_000_000:06d}"
    for _ in range(5):
        r = api.post("/api/v1/auth/email/verify", {"email": "ana@example.com", "code": wrong}, format="json")
        assert r.json()["code"] == "invalid_code"
    assert api.post("/api/v1/auth/email/verify", {"email": "ana@example.com", "code": code}, format="json").status_code == 400


def test_expired_code_fails(api):
    start(api)
    LoginCode.objects.update(expires_at=timezone.now() - timedelta(seconds=1))
    assert api.post("/api/v1/auth/email/verify", {"email": "ana@example.com", "code": last_code()}, format="json").status_code == 400


def test_at_most_five_codes_an_hour_per_address(api):
    for _ in range(5):
        assert start(api).status_code == 204
    assert start(api).status_code == 429


def test_me_needs_a_token(api):
    assert api.get("/api/v1/me").status_code == 401


def test_tokens_refresh_and_logout(api):
    start(api)
    tokens = api.post("/api/v1/auth/email/verify", {"email": "ana@example.com", "code": last_code()}, format="json").json()
    api.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access']}")
    assert api.get("/api/v1/me").json()["email"] == "ana@example.com"
    api.credentials()
    new = api.post("/api/v1/auth/refresh", {"refresh": tokens["refresh"]}, format="json").json()
    assert new["access"]
    assert api.post("/api/v1/auth/logout", {"refresh": tokens["refresh"]}, format="json").status_code == 204
    assert api.post("/api/v1/auth/refresh", {"refresh": tokens["refresh"]}, format="json").status_code == 401


def test_google_sign_in(api, settings, monkeypatch):
    settings.GOOGLE_CLIENT_IDS = ["web-client"]
    monkeypatch.setattr(
        "accounts.views.verify_google_token", lambda t: {"sub": "g-1", "email": "Ana@Gmail.com", "email_verified": True, "aud": "web-client"}
    )
    r = api.post("/api/v1/auth/google", {"id_token": "x"}, format="json")
    assert r.status_code == 200
    user = User.objects.get(email="ana@gmail.com")
    assert user.google_sub == "g-1"
    # same Google account later: same user
    assert api.post("/api/v1/auth/google", {"id_token": "x"}, format="json").json()["user"]["email"] == "ana@gmail.com"
    assert User.objects.count() == 1


def test_google_rejects_unverified_email_and_bad_tokens(api, settings, monkeypatch):
    settings.GOOGLE_CLIENT_IDS = ["web-client"]
    monkeypatch.setattr("accounts.views.verify_google_token", lambda t: {"sub": "g-2", "email": "x@gmail.com", "email_verified": False})
    assert api.post("/api/v1/auth/google", {"id_token": "x"}, format="json").json()["code"] == "email_not_verified"

    def bad(t):
        raise ValueError("bad signature")

    monkeypatch.setattr("accounts.views.verify_google_token", bad)
    assert api.post("/api/v1/auth/google", {"id_token": "x"}, format="json").json()["code"] == "invalid_token"


def test_google_off_without_client_ids(api, settings):
    settings.GOOGLE_CLIENT_IDS = []
    assert api.post("/api/v1/auth/google", {"id_token": "x"}, format="json").status_code == 501


def test_favourite_stores_have_a_free_limit(auth, auth_premium, imported):
    r = auth.put("/api/v1/me/favourites", {"country": "rs", "chains": ["metro", "ric"]}, format="json")
    assert sorted(c["slug"] for c in r.json()["favourite_chains"]) == ["metro", "ric"]
    r = auth.put("/api/v1/me/favourites", {"country": "rs", "chains": ["metro", "ric", "aroma"]}, format="json")
    assert r.status_code == 403
    assert r.json() == {"code": "limit_reached", "limit": "favourite_chains", "max": 2, "detail": r.json()["detail"]}
    assert auth_premium.put("/api/v1/me/favourites", {"country": "rs", "chains": ["metro", "ric", "aroma"]}, format="json").status_code == 200
    assert auth.put("/api/v1/me/favourites", {"country": "rs", "chains": ["nope"]}, format="json").status_code == 400


def test_deleting_the_account(auth, user):
    assert auth.delete("/api/v1/me").status_code == 204
    assert not User.objects.filter(pk=user.pk).exists()
