from decimal import Decimal
from io import StringIO

import pytest
from django.core import mail
from django.core.management import call_command

from accounts.models import PushDevice
from alerts.models import PriceAlert
from catalog.models import Product

pytestmark = pytest.mark.django_db
PLAZMA, MILK, FLOUR, OIL = "8600043039788", "8601500115908", "8601300046013", "8600498170029"


def run() -> str:
    out = StringIO()
    call_command("send_price_alerts", stdout=out)
    return out.getvalue()


@pytest.fixture
def pushes(monkeypatch):
    """Capture the push messages the command would send instead of hitting the network."""
    sent: list[dict] = []
    monkeypatch.setattr(
        "alerts.management.commands.send_price_alerts.send_expo_push",
        lambda messages: sent.extend(messages),
    )
    return sent


def drop(barcode: str, to: str):
    Product.objects.filter(barcode=barcode).update(min_price=Decimal(to))


def test_alert_remembers_todays_lowest_price(auth, imported):
    r = auth.post("/api/v1/me/alerts", {"barcode": PLAZMA}, format="json")
    assert r.status_code == 201
    assert r.json()["baseline_price"] == 349.99
    assert auth.get("/api/v1/me/alerts").json()[0]["name"] == "Keks Plazma 400g"


def test_free_plan_has_three_alerts(auth, auth_premium, imported):
    for bc in (PLAZMA, MILK, FLOUR):
        assert auth.post("/api/v1/me/alerts", {"barcode": bc}, format="json").status_code == 201
    r = auth.post("/api/v1/me/alerts", {"barcode": OIL}, format="json")
    assert r.status_code == 403 and r.json()["limit"] == "alerts"
    # setting an existing alert again is not a new one
    assert auth.post("/api/v1/me/alerts", {"barcode": PLAZMA, "target_price": "300"}, format="json").json()["target_price"] == 300.0
    for bc in (PLAZMA, MILK, FLOUR, OIL):
        assert auth_premium.post("/api/v1/me/alerts", {"barcode": bc}, format="json").status_code == 201


def test_email_when_the_price_drops_and_only_once(auth, user, imported):
    auth.post("/api/v1/me/alerts", {"barcode": PLAZMA}, format="json")
    assert "0 emails" in run()
    drop(PLAZMA, "329.99")
    assert "1 emails sent" in run()
    msg = mail.outbox[-1]
    assert msg.to == [user.email]
    assert msg.subject == "Pojeftinilo: Keks Plazma 400g"
    assert "329,99 RSD" in msg.body and "bilo 349,99 RSD" in msg.body
    assert "https://cijenko.test/proizvod/8600043039788-keks-plazma-400g" in msg.body
    # same price tomorrow: no second email
    assert "0 emails" in run()
    # cheaper again: new email
    drop(PLAZMA, "300.00")
    assert "1 emails sent" in run()


def test_target_price_waits_for_the_target(auth, imported):
    auth.post("/api/v1/me/alerts", {"barcode": MILK, "target_price": "100"}, format="json")
    drop(MILK, "110")
    assert "0 emails" in run()
    drop(MILK, "99.99")
    assert "1 emails sent" in run()


def test_one_email_per_user_with_all_drops(auth, imported):
    auth.post("/api/v1/me/alerts", {"barcode": PLAZMA}, format="json")
    auth.post("/api/v1/me/alerts", {"barcode": MILK}, format="json")
    drop(PLAZMA, "300")
    drop(MILK, "100")
    assert "1 emails sent, 2 price drops" in run()
    assert mail.outbox[-1].subject.endswith("i još 1")


def test_deleting_an_alert(auth, imported):
    aid = auth.post("/api/v1/me/alerts", {"barcode": PLAZMA}, format="json").json()["id"]
    assert auth.delete(f"/api/v1/me/alerts/{aid}").status_code == 204
    assert not PriceAlert.objects.exists()


def test_push_is_sent_to_the_users_phones_on_a_drop(auth, user, imported, pushes):
    token = "ExponentPushToken[phone-1]"
    PushDevice.objects.create(user=user, token=token, platform="android")
    auth.post("/api/v1/me/alerts", {"barcode": PLAZMA}, format="json")
    drop(PLAZMA, "329.99")
    out = run()
    assert "1 pushes sent" in out
    assert len(pushes) == 1
    msg = pushes[0]
    assert msg["to"] == token
    assert msg["title"] == "Pojeftinilo: Keks Plazma 400g"
    assert "329,99 RSD" in msg["body"]
    assert msg["data"]["barcode"] == PLAZMA


def test_no_push_when_the_user_has_no_phone(auth, imported, pushes):
    auth.post("/api/v1/me/alerts", {"barcode": PLAZMA}, format="json")
    drop(PLAZMA, "329.99")
    assert "0 pushes sent" in run()
    assert pushes == []


def test_dry_run_sends_no_push(auth, user, imported, pushes):
    PushDevice.objects.create(user=user, token="ExponentPushToken[phone-1]")
    auth.post("/api/v1/me/alerts", {"barcode": PLAZMA}, format="json")
    drop(PLAZMA, "329.99")
    out = StringIO()
    call_command("send_price_alerts", "--dry-run", stdout=out)
    assert pushes == []
