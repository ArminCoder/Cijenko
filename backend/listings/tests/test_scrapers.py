from decimal import Decimal

import pytest
from django.core.management import call_command

from catalog.models import Country
from listings.models import Kind, Offer
from listings.scrapers import ScrapedOffer, extract_products, ingest, jsonld

COUNTRY = "ba"

SAMPLE_HTML = """
<html><head>
<script type="application/ld+json">
{"@context":"https://schema.org","@type":"Product","name":"Pelet A1 bukva, tona",
 "offers":{"@type":"Offer","price":"410.00","priceCurrency":"BAM"}}
</script>
</head><body>...</body></html>
"""


@pytest.fixture
def ba(db, settings):
    settings.CIJENKO_LISTINGS_COUNTRY = COUNTRY
    call_command("seed_listings")
    return Country.objects.get(code=COUNTRY)


def test_extract_products_reads_jsonld_price():
    assert ("Pelet A1 bukva, tona", Decimal("410.00")) in extract_products(SAMPLE_HTML)


def test_extract_products_ignores_broken_json():
    assert extract_products('<script type="application/ld+json">{nope</script>') == []


def test_extract_products_accepts_comma_decimal():
    html = '<script type="application/ld+json">{"@type":"Product","name":"X","offers":{"price":"410,50"}}</script>'
    assert ("X", Decimal("410.50")) in extract_products(html)


def test_ingest_creates_pending_offer(ba):
    offers = [
        ScrapedOffer(
            kind=Kind.OGRJEV,
            item_code="pelet-tona",
            provider_name="Primjer d.o.o.",
            price=Decimal("399.00"),
            source_url="https://primjer.ba/pelet",
            source_type="seller_site",
            city="Sarajevo",
        )
    ]
    assert ingest(ba, offers) == (1, 0, 0)
    o = Offer.objects.get(provider__slug="primjer-doo")
    assert o.status == Offer.Status.PENDING
    assert o.price == Decimal("399.00")
    assert o.source_type == "seller_site"
    assert o.provider.city == "Sarajevo"


def test_ingest_updates_price_but_keeps_moderated_status(ba):
    base = dict(
        kind=Kind.OGRJEV,
        item_code="pelet-tona",
        provider_name="Primjer d.o.o.",
        source_url="https://primjer.ba/pelet",
        source_type="seller_site",
    )
    ingest(ba, [ScrapedOffer(price=Decimal("399.00"), **base)])
    o = Offer.objects.get(provider__slug="primjer-doo")
    o.status = Offer.Status.PUBLISHED
    o.save()

    assert ingest(ba, [ScrapedOffer(price=Decimal("420.00"), **base)]) == (0, 1, 0)
    o.refresh_from_db()
    assert o.price == Decimal("420.00")
    assert o.status == Offer.Status.PUBLISHED  # a moderator's decision is not undone


def test_ingest_skips_unknown_item(ba):
    offer = ScrapedOffer(
        kind=Kind.OGRJEV,
        item_code="ne-postoji",
        provider_name="X",
        price=Decimal("1"),
        source_url="http://x",
        source_type="seller_site",
    )
    assert ingest(ba, [offer]) == (0, 0, 1)


def test_jsonld_source_fetches_and_maps(monkeypatch, ba):
    monkeypatch.setattr(jsonld, "get", lambda url, **kw: SAMPLE_HTML)
    source = jsonld.JsonLdSource(
        [
            jsonld.Target(
                kind=Kind.OGRJEV,
                item_code="pelet-tona",
                provider_name="Primjer",
                url="https://primjer.ba/pelet",
                match="pelet",
            )
        ]
    )
    offers = list(source.fetch())
    assert len(offers) == 1
    assert offers[0].price == Decimal("410.00")
    assert ingest(ba, offers)[0] == 1
