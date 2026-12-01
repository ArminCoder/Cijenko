from datetime import timedelta

import pytest
from django.core.management import call_command
from django.utils.timezone import localdate

from catalog.models import Country
from listings.models import Flyer
from listings.scrapers import flyers as flyers_mod

COUNTRY = "ba"

KONZUM_HTML = """
<button>Pregledaj</button>
<a href="https://static.konzum.co.ba/x/pdf/1796045431988_Mpk48%20-%20BO.pdf" target="_blank">x</a>
<a href="https://static.konzum.co.ba/x/pdf/1795687585804_BO%20SPOJENO.pdf" target="_blank">x</a>
"""

ONE_SITE = [
    flyers_mod.RetailerSite("Konzum", "https://konzum.co.ba/katalozi", r'https://static\.konzum\.co\.ba/[^"\s\\]+\.pdf'),
]


def _make_ba() -> Country:
    return Country.objects.create(code=COUNTRY, name="Bosna i Hercegovina", currency="BAM", locale="bs-BA")


def test_title_from_url_strips_timestamp_and_extension():
    url = "https://static.konzum.co.ba/x/pdf/1796045431988_Mpk48%20-%20BO.pdf"
    assert flyers_mod.title_from_url(url) == "Mpk48 - BO"


def test_discover_finds_and_dedupes_links(monkeypatch):
    monkeypatch.setattr(flyers_mod, "get", lambda url, **kw: KONZUM_HTML)
    links = flyers_mod.discover(ONE_SITE)
    assert [link.title for link in links] == ["Mpk48 - BO", "BO SPOJENO"]
    assert all(link.retailer == "Konzum" for link in links)
    assert links[0].source_url == "https://konzum.co.ba/katalozi"


@pytest.mark.django_db
def test_scrape_flyers_creates_then_preserves_edits(settings, monkeypatch):
    settings.CIJENKO_LISTINGS_COUNTRY = COUNTRY
    _make_ba()
    monkeypatch.setattr(flyers_mod, "get", lambda url, **kw: KONZUM_HTML)
    monkeypatch.setattr(flyers_mod, "SITES", ONE_SITE)

    call_command("scrape_flyers")
    assert Flyer.objects.count() == 2
    flyer = Flyer.objects.first()
    assert flyer.active is True
    assert flyer.retailer == "Konzum"

    flyer.title = "Konzum glavni katalog"
    flyer.save()
    call_command("scrape_flyers")  # re-run: no dupes, keeps the admin's title
    assert Flyer.objects.count() == 2
    flyer.refresh_from_db()
    assert flyer.title == "Konzum glavni katalog"


@pytest.mark.django_db
def test_akcije_api_hides_expired_and_inactive(client, settings):
    settings.CIJENKO_LISTINGS_COUNTRY = COUNTRY
    c = _make_ba()
    today = localdate()
    Flyer.objects.create(country=c, retailer="Konzum", title="Aktuelni", url="https://x/1.pdf", valid_to=today + timedelta(days=3))
    Flyer.objects.create(country=c, retailer="Hoše", title="Istekao", url="https://x/2.pdf", valid_to=today - timedelta(days=3))
    Flyer.objects.create(country=c, retailer="Bingo", title="Skriven", url="https://x/3.pdf", active=False)
    Flyer.objects.create(country=c, retailer="Konzum", title="Bez datuma", url="https://x/4.pdf")

    res = client.get(f"/api/v1/{COUNTRY}/akcije")
    assert res.status_code == 200
    assert {f["title"] for f in res.json()} == {"Aktuelni", "Bez datuma"}
