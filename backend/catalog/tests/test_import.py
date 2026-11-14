from datetime import date
from decimal import Decimal

from catalog.importer.run import run_import
from catalog.models import CurrentPrice, ImportRun, PriceSnapshot, Product

from .conftest import TODAY


def test_import_fills_products_prices_and_history(imported):
    assert imported.status == ImportRun.Status.OK
    assert imported.products == 12
    plazma = Product.objects.get(barcode="8600043039788")
    assert plazma.chain_count == 3
    assert plazma.min_price == Decimal("349.99")
    assert plazma.on_sale
    assert plazma.category.code == "11"
    assert CurrentPrice.objects.count() == 36
    # monthly snapshots plus today's price
    assert PriceSnapshot.objects.filter(product=plazma, chain__slug="ric").count() == 2


def test_running_again_adds_no_history_when_nothing_changed(imported):
    before = PriceSnapshot.objects.count()
    again = run_import("rs", use_fixtures=True, today=TODAY, log=lambda _: None)
    assert again.snapshots_added == 0
    assert PriceSnapshot.objects.count() == before
    assert CurrentPrice.objects.count() == 36


def test_a_changed_price_adds_one_history_row(imported, monkeypatch):
    from catalog.importer import sources

    src = sources.SOURCES["rs"]
    original = src.fetch_fixture

    def changed(chain):
        data = original(chain)
        if chain.slug == "metro" and data:
            data = data.replace(b"13-11-2026;359;", b"14-11-2026;339;")
        return data

    monkeypatch.setattr(type(src), "fetch_fixture", lambda self, chain: changed(chain))
    run = run_import("rs", use_fixtures=True, today=date(2026, 11, 14), log=lambda _: None)
    assert run.snapshots_added == 1
    snap = PriceSnapshot.objects.get(product__barcode="8600043039788", chain__slug="metro", date=date(2026, 11, 14))
    assert snap.regular == Decimal("339.00")
    assert Product.objects.get(barcode="8600043039788").max_price == Decimal("349.99")


def test_import_fails_safely_when_most_chains_break(db, monkeypatch):
    from catalog.importer import sources

    def boom(self, chain):
        raise RuntimeError("portal down")

    monkeypatch.setattr(type(sources.SOURCES["rs"]), "fetch_fixture", boom)
    run = run_import("rs", use_fixtures=True, today=TODAY, log=lambda _: None)
    assert run.status == ImportRun.Status.FAILED
    assert Product.objects.count() == 0
