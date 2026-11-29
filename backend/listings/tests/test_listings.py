from datetime import date, timedelta
from decimal import Decimal

import pytest
from django.core.management import call_command
from django.utils.timezone import localdate

from listings.admin import OfferAdmin
from listings.models import Kind, ListingItem, Offer, Provider

COUNTRY = "ba"


@pytest.fixture
def catalog(db, settings):
    settings.CIJENKO_LISTINGS_COUNTRY = COUNTRY
    call_command("seed_listings")


def _item(code: str, kind: str = Kind.OGRJEV) -> ListingItem:
    return ListingItem.objects.get(category__country=COUNTRY, category__kind=kind, code=code)


def _provider(slug="seller", kind=Kind.OGRJEV, **kw) -> Provider:
    return Provider.objects.create(country_id=COUNTRY, kind=kind, slug=slug, name=kw.pop("name", "Seller"), **kw)


def _offer(code, provider, price, *, kind=Kind.OGRJEV, seen=None, status=Offer.Status.PUBLISHED) -> Offer:
    return Offer.objects.create(
        item=_item(code, kind),
        provider=provider,
        price=Decimal(price),
        date_seen=seen or localdate(),
        status=status,
    )


# ---- models


def test_compare_price_normalises_to_the_compare_unit(catalog):
    o = _offer("pelet-vreca-15kg", _provider(), "7.00")  # 15 kg bag -> per tonne
    assert o.compare_price == Decimal("466.67")
    t = _offer("pelet-tona", _provider("s2"), "420")
    assert t.compare_price == Decimal("420.00")


def test_is_stale_counts_days_since_seen(catalog):
    today = date(2026, 11, 29)
    fresh = _offer("pelet-tona", _provider("a"), "400", seen=today - timedelta(days=10))
    old = _offer("pelet-tona", _provider("b"), "400", seen=today - timedelta(days=40))
    assert fresh.is_stale(30, today) is False
    assert old.is_stale(30, today) is True


# ---- public API


def test_catalog_lists_categories_with_published_offer_counts(catalog, api):
    s = _provider()
    _offer("pelet-tona", s, "420")
    _offer("pelet-tona", _provider("s2"), "399")
    _offer("pelet-tona", _provider("s3"), "500", status=Offer.Status.PENDING)  # not counted
    body = api.get(f"/api/v1/{COUNTRY}/ogrjev/catalog").json()
    pelet = next(c for c in body["categories"] if c["code"] == "pelet")
    tona = next(i for i in pelet["items"] if i["code"] == "pelet-tona")
    assert tona["offer_count"] == 2
    assert tona["min_compare_price"] == 399.0
    assert tona["compare_label"] == "po toni"


def test_item_sorts_cheapest_first_and_flags_stale(catalog, api):
    _offer("pelet-tona", _provider("skup"), "500")
    _offer("pelet-tona", _provider("jeftin"), "400")
    _offer("pelet-tona", _provider("star"), "350", seen=localdate() - timedelta(days=90))
    offers = api.get(f"/api/v1/{COUNTRY}/ogrjev/items/pelet-tona").json()["offers"]
    assert [o["price"] for o in offers] == [350.0, 400.0, 500.0]
    assert offers[0]["stale"] is True
    assert offers[1]["stale"] is False


def test_item_filters_by_city_and_delivery(catalog, api):
    _offer("pelet-tona", _provider("a", city="Sarajevo", delivery=True), "400")
    _offer("pelet-tona", _provider("b", city="Mostar", delivery=False), "390")
    by_city = api.get(f"/api/v1/{COUNTRY}/ogrjev/items/pelet-tona?city=Sarajevo").json()["offers"]
    assert [o["provider"]["city"] for o in by_city] == ["Sarajevo"]
    by_delivery = api.get(f"/api/v1/{COUNTRY}/ogrjev/items/pelet-tona?delivery=1").json()["offers"]
    assert all(o["provider"]["delivery"] for o in by_delivery)


def test_pending_offers_are_hidden_from_the_public_item(catalog, api):
    _offer("pelet-tona", _provider(), "400", status=Offer.Status.PENDING)
    assert api.get(f"/api/v1/{COUNTRY}/ogrjev/items/pelet-tona").json()["offers"] == []


def test_unknown_kind_is_404(catalog, api):
    assert api.get(f"/api/v1/{COUNTRY}/nope/catalog").status_code == 404


def test_providers_lists_only_active(catalog, api):
    _provider("on", name="On", city="Sarajevo")
    _provider("off", name="Off", active=False)
    names = [p["name"] for p in api.get(f"/api/v1/{COUNTRY}/ogrjev/providers").json()]
    assert names == ["On"]


# ---- user reports


REPORT = "/api/v1/me/price-reports"


def test_report_needs_sign_in(catalog, api):
    r = api.post(REPORT, {"country": COUNTRY, "kind": "ogrjev", "item": "pelet-tona", "provider_name": "X", "price": "400"}, format="json")
    assert r.status_code == 401


def test_report_creates_a_pending_offer_and_provider(catalog, auth, user):
    r = auth.post(
        REPORT,
        {
            "country": COUNTRY,
            "kind": "ogrjev",
            "item": "pelet-tona",
            "provider_name": "Nova Pelet",
            "city": "Zenica",
            "price": "410",
            "source_url": "https://olx.ba/x",
        },
        format="json",
    )
    assert r.status_code == 201
    offer = Offer.objects.get()
    assert offer.status == Offer.Status.PENDING
    assert offer.source_type == Offer.Source.USER_REPORT
    assert offer.submitted_by == user
    assert offer.provider.active is False  # a new provider waits for admin too
    assert offer.provider.city == "Zenica"


def test_report_with_existing_provider_slug(catalog, auth):
    _provider("drva-doo", name="Drva doo")
    r = auth.post(
        REPORT,
        {"country": COUNTRY, "kind": "ogrjev", "item": "pelet-tona", "provider": "drva-doo", "price": "405"},
        format="json",
    )
    assert r.status_code == 201
    assert Offer.objects.get().provider.slug == "drva-doo"


def test_report_without_any_provider_is_rejected(catalog, auth):
    r = auth.post(REPORT, {"country": COUNTRY, "kind": "ogrjev", "item": "pelet-tona", "price": "405"}, format="json")
    assert r.status_code == 400


# ---- admin moderation


def test_admin_publish_action_publishes(catalog, rf):
    o = _offer("pelet-tona", _provider(), "400", status=Offer.Status.PENDING)
    admin = OfferAdmin(Offer, None)
    request = rf.post("/admin/")
    request._messages = _DummyMessages()
    admin.publish(request, Offer.objects.filter(pk=o.pk))
    o.refresh_from_db()
    assert o.status == Offer.Status.PUBLISHED


class _DummyMessages:
    def add(self, *a, **k):
        pass
