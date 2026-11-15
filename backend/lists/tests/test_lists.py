import pytest
from rest_framework.test import APIClient

from accounts.models import User

pytestmark = pytest.mark.django_db
PLAZMA, MILK = "8600043039788", "8601500115908"


def test_save_the_basket_as_a_list(auth, imported):
    r = auth.post(
        "/api/v1/me/lists",
        {"name": "Sedmična", "items": [{"barcode": PLAZMA, "qty": 2}, {"barcode": MILK}, {"barcode": "1234567890123"}]},
        format="json",
    )
    assert r.status_code == 201
    body = r.json()
    assert body["name"] == "Sedmična"
    # unknown barcodes are skipped
    assert [(i["barcode"], i["qty"]) for i in body["items"]] == [(PLAZMA, 2), (MILK, 1)]
    assert body["items"][0]["min_price"] == 349.99
    assert auth.get("/api/v1/me/lists").json()[0]["item_count"] == 2


def test_free_plan_has_one_list(auth, auth_premium, imported):
    assert auth.post("/api/v1/me/lists", {"name": "A"}, format="json").status_code == 201
    r = auth.post("/api/v1/me/lists", {"name": "B"}, format="json")
    assert r.status_code == 403 and r.json()["limit"] == "lists"
    assert auth_premium.post("/api/v1/me/lists", {"name": "A"}, format="json").status_code == 201
    assert auth_premium.post("/api/v1/me/lists", {"name": "B"}, format="json").status_code == 201


def test_add_change_and_remove_items(auth, imported):
    lid = auth.post("/api/v1/me/lists", {"name": "A"}, format="json").json()["id"]
    assert auth.post(f"/api/v1/me/lists/{lid}/items", {"barcode": PLAZMA}, format="json").status_code == 201
    r = auth.post(f"/api/v1/me/lists/{lid}/items", {"barcode": PLAZMA, "qty": 2}, format="json")
    assert r.status_code == 200 and r.json()["items"][0]["qty"] == 3
    assert auth.patch(f"/api/v1/me/lists/{lid}/items/{PLAZMA}", {"qty": 5}, format="json").json()["items"][0]["qty"] == 5
    assert auth.patch(f"/api/v1/me/lists/{lid}/items/{PLAZMA}", {"qty": 0}, format="json").status_code == 400
    assert auth.delete(f"/api/v1/me/lists/{lid}/items/{PLAZMA}").json()["items"] == []
    assert auth.patch(f"/api/v1/me/lists/{lid}", {"name": "Vikend"}, format="json").json()["name"] == "Vikend"
    assert auth.delete(f"/api/v1/me/lists/{lid}").status_code == 204


def test_nobody_sees_another_users_list(auth, imported):
    lid = auth.post("/api/v1/me/lists", {"name": "Moja"}, format="json").json()["id"]
    other = APIClient()
    other.force_authenticate(User.objects.create_user(email="other@example.com"))
    assert other.get(f"/api/v1/me/lists/{lid}").status_code == 404
    assert other.delete(f"/api/v1/me/lists/{lid}").status_code == 404
    assert APIClient().get("/api/v1/me/lists").status_code == 401
