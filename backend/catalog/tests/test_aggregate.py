from datetime import date
from decimal import Decimal

from django.conf import settings

from catalog.importer.aggregate import aggregate, build_deals, clean_name, pick_name, pretty_name
from catalog.importer.parse import decode, parse_price_list

TODAY = date(2026, 11, 13)


def rows():
    out = []
    for slug in ("ric", "metro", "aroma"):
        text = decode((settings.CIJENKO_FIXTURES_DIR / "rs" / f"{slug}.csv").read_bytes())
        out += parse_price_list(text, slug).rows
    return out


def test_groups_prices_by_barcode_across_chains():
    products = aggregate(rows(), TODAY)
    assert len(products) == 12
    plazma = products["8600043039788"]
    assert sorted(plazma.prices) == ["aroma", "metro", "ric"]
    assert plazma.sorted_prices[0].effective == Decimal("349.99")


def test_ignores_sales_that_have_ended():
    products = aggregate(rows(), date(2026, 12, 1))
    assert all(p.sale is None for p in products["8600043039788"].prices.values())


def test_keeps_monthly_snapshots_as_history():
    milk = aggregate(rows(), TODAY)["8601500115908"]
    assert {d: p.regular for d, p in milk.history["ric"].items()} == {date(2026, 9, 1): Decimal("109.99"), date(2026, 11, 12): Decimal("119.99")}


def test_leaves_out_excluded_categories():
    products = aggregate(rows(), TODAY, exclude_categories=["Ulja i masti"])
    assert "8600498170029" not in products


def test_picks_a_clean_readable_name():
    assert clean_name("400G BAMBI PLAZMA KEKS-STAND.-VAR.") == "400G BAMBI PLAZMA KEKS"
    assert clean_name("Plazma 400g #12 Bambi ") == "Plazma 400g Bambi"
    assert pretty_name("KEKS PLAZMA 400G", "PLAZMA") == "Keks Plazma 400g"
    assert pretty_name("Barilla Spaghetti 500g", "BARILLA") == "Barilla Spaghetti 500g"
    # broken words lose against a name with the brand as a word
    assert pick_name(["TESTENINA SPAGHETTI 5 BAR ILLA 500G", "Barilla Spaghetti 500g"], "BARILLA") == "Barilla Spaghetti 500g"


def test_builds_deals_within_a_sane_range():
    deals = build_deals(aggregate(rows(), TODAY), {})
    assert deals["spread"]
    assert all(5 <= d["pct"] <= 70 for d in deals["spread"])
    assert deals["spread"][0]["pct"] >= deals["spread"][-1]["pct"]
