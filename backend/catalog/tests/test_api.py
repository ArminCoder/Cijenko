import pytest

pytestmark = pytest.mark.django_db


def test_config_names_the_active_country(client, settings):
    settings.CIJENKO_DEFAULT_COUNTRY = "ba"
    assert client.get("/api/v1/config").json()["country"] == "ba"


def test_config_reports_coming_soon(client, settings):
    settings.CIJENKO_COMING_SOON = False
    assert client.get("/api/v1/config").json()["coming_soon"] is False
    settings.CIJENKO_COMING_SOON = True
    assert client.get("/api/v1/config").json()["coming_soon"] is True


def test_config_reports_ads_enabled(client, settings):
    settings.CIJENKO_ADS_ENABLED = False
    assert client.get("/api/v1/config").json()["ads_enabled"] is False
    settings.CIJENKO_ADS_ENABLED = True
    assert client.get("/api/v1/config").json()["ads_enabled"] is True


def test_meta_lists_chains_and_categories(client, imported):
    m = client.get("/api/v1/rs/meta").json()
    assert m["currency"] == "RSD"
    assert m["product_count"] == 12
    assert {c["slug"] for c in m["chains"]} == {"aroma", "metro", "ric"}
    assert m["chains"][0]["price_date"]
    assert [c["code"] for c in m["categories"]][:2] == ["1", "8"]


def test_unknown_country_is_404(client, imported):
    assert client.get("/api/v1/xx/meta").status_code == 404


def test_search_matches_every_word_without_diacritics(client, imported):
    r = client.get("/api/v1/rs/search", {"q": "plazma 400"}).json()
    assert r["count"] == 1
    row = r["results"][0]
    assert row == {
        "barcode": "8600043039788",
        "name": "Keks Plazma 400g",
        "brand": "PLAZMA",
        "category": "11",
        "min_price": 349.99,
        "max_price": 359.0,
        "chain_count": 3,
        "on_sale": True,
    }
    assert client.get("/api/v1/rs/search", {"q": "plazma 500"}).json()["count"] == 0
    assert client.get("/api/v1/rs/search", {"q": "čokolada"}).json()["count"] == 1


def test_search_filters_by_category_sale_and_barcode(client, imported):
    assert client.get("/api/v1/rs/search", {"cat": "11"}).json()["count"] == 2
    assert client.get("/api/v1/rs/search", {"sale": "1"}).json()["count"] == 3
    assert client.get("/api/v1/rs/search", {"q": "8601500"}).json()["count"] == 2


def test_product_has_prices_cheapest_first_and_free_history(client, imported):
    p = client.get("/api/v1/rs/products/8601500115908").json()
    assert [x["chain"] for x in p["prices"]] == ["metro", "ric", "aroma"]
    assert p["prices"][0]["effective"] == 118.0
    # free plan shows the last 30 days; the 1 Sep snapshot is held back
    assert p["history_truncated"] is True
    assert all(d >= "2026-10-14" for points in p["history"].values() for d, _ in points)
    # the price from before the window is carried to its first day, so lines start at the left edge
    assert p["history"]["ric"] == [["2026-10-14", 109.99], ["2026-11-12", 119.99]]


def test_unknown_product_is_404(client, imported):
    assert client.get("/api/v1/rs/products/0000000000000").status_code == 404


def test_deals(client, imported):
    d = client.get("/api/v1/rs/deals").json()
    assert d["spread"][0]["pct"] == 37
    assert d["sales"]


def test_basket_plan(client, imported):
    r = client.post(
        "/api/v1/rs/basket/plan",
        {"items": [{"barcode": "8600043039788", "qty": 2}, {"barcode": "8601500115908", "qty": 3}, {"barcode": "1234567890123"}]},
        content_type="application/json",
    ).json()
    # nobody sells the unknown barcode, so no single store has everything
    assert r["best_single"] is None
    assert r["per_chain"][0] == {"chain": "ric", "total": 1059.95, "missing": ["1234567890123"]}
    assert r["split"]["total"] == 1053.98
    assert r["unknown"] == ["1234567890123"]


def test_basket_plan_rejects_bad_input(client, imported):
    assert client.post("/api/v1/rs/basket/plan", {"items": []}, content_type="application/json").status_code == 400


def test_sitemap_lists_compared_products(client, imported):
    rows = client.get("/api/v1/rs/sitemap").json()
    assert len(rows) == 12
    assert set(rows[0]) == {"barcode", "name", "updated_at"}


def test_basket_plan_only_in_chosen_stores(client, imported):
    r = client.post(
        "/api/v1/rs/basket/plan",
        {"items": [{"barcode": "8600043039788", "qty": 1}], "chains": ["metro"]},
        content_type="application/json",
    ).json()
    assert [c["chain"] for c in r["per_chain"]] == ["metro"]
    assert r["unknown"] == [] and r["unavailable"] == []


def test_product_slug_matches_the_web():
    from catalog.slugs import product_slug

    assert product_slug("8600043039788", "Keks Plazma 400g") == "8600043039788-keks-plazma-400g"
    assert product_slug("7622202257827", "Čokolada Milka Alpine Milk 250g") == "7622202257827-cokolada-milka-alpine-milk-250g"
    assert product_slug("12345678", "!!!") == "12345678"
