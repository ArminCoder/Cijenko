"""The daily import: download every chain's price list, store today's prices and keep history."""

from __future__ import annotations

from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from datetime import date

from django.db import transaction
from django.db.models import Count, Max, Min, Q
from django.utils import timezone

from ..models import Category, Chain, Country, CurrentPrice, ImportRun, PriceSnapshot, Product
from .aggregate import ProductAgg, aggregate, build_deals
from .parse import PriceRow, decode, fold, parse_price_list
from .sources import SOURCES, ChainSource, CountrySource

CONCURRENCY = 4
BATCH = 2000


def _sync_country(src: CountrySource) -> tuple[Country, dict[str, Chain]]:
    country, _ = Country.objects.update_or_create(
        code=src.code,
        defaults=dict(
            name=src.name,
            currency=src.currency,
            locale=src.locale,
            source_name=src.source_name,
            source_url=src.source_url,
            licence=src.licence,
        ),
    )
    chains = {}
    for c in src.chains:
        chain, created = Chain.objects.get_or_create(country=country, slug=c.slug, defaults=dict(name=c.name, source_ref=c.source_ref))
        if not created and chain.source_ref != c.source_ref:
            chain.source_ref = c.source_ref
            chain.save(update_fields=["source_ref"])
        chains[c.slug] = chain
    return country, chains


def _load(src: CountrySource, chain: ChainSource, use_fixtures: bool) -> list[PriceRow] | None:
    data = src.fetch_fixture(chain) if use_fixtures else src.fetch(chain)
    if data is None:
        return None  # no fixture for this chain: not an error
    result = parse_price_list(decode(data), chain.slug)
    if result.missing_columns:
        raise ValueError(f"missing columns: {', '.join(result.missing_columns)}")
    return result.rows


def run_import(
    country_code: str,
    *,
    use_fixtures: bool = False,
    today: date | None = None,
    log: Callable[[str], None] = print,
) -> ImportRun:
    src = SOURCES[country_code]
    country, chains = _sync_country(src)
    active = [c for c in src.chains if chains[c.slug].active]
    run = ImportRun.objects.create(country=country)
    lines: list[str] = []

    def say(msg: str) -> None:
        lines.append(msg)
        log(msg)

    rows: list[PriceRow] = []
    failed: list[str] = []
    loaded: set[str] = set()

    def work(c: ChainSource):
        try:
            return c, _load(src, c, use_fixtures), None
        except Exception as e:  # one chain failing never stops the import
            return c, None, e

    with ThreadPoolExecutor(CONCURRENCY) as pool:
        for c, chain_rows, err in pool.map(work, active):
            if err:
                failed.append(c.slug)
                say(f"  x {c.name}: {err}")
            elif chain_rows is not None:
                loaded.add(c.slug)
                rows.extend(chain_rows)
                say(f"  ok {c.name}: {len(chain_rows)} rows")

    run.rows = len(rows)
    run.failed_chains = failed
    if not rows or len(failed) > len(active) / 2:
        run.status = ImportRun.Status.FAILED
        say("Import failed for most chains, keeping the previous prices")
        run.log = "\n".join(lines)
        run.finished_at = timezone.now()
        run.save()
        return run

    if today is None:
        today = max((r.date for r in rows if r.date), default=None) if use_fixtures else timezone.localdate()
        today = today or timezone.localdate()

    products = aggregate(rows, today, src.exclude_categories)
    with transaction.atomic():
        added = _write(country, chains, loaded, products)
    run.products = Product.objects.filter(country=country, chain_count__gt=0).count()
    run.snapshots_added = added
    run.deals = build_deals(products, {slug: c.name for slug, c in chains.items()})
    run.status = ImportRun.Status.PARTIAL if failed else ImportRun.Status.OK
    say(f"{len(products)} products from {len(loaded)} chains, {added} history rows added")
    run.log = "\n".join(lines)
    run.finished_at = timezone.now()
    run.save()
    return run


def _write(country: Country, chains: dict[str, Chain], loaded: set[str], products: dict[str, ProductAgg]) -> int:
    # ---- categories
    cats = {c.code: c for c in Category.objects.filter(country=country)}
    for p in products.values():
        if p.category_code and p.category_code not in cats:
            cats[p.category_code] = Category.objects.create(country=country, code=p.category_code, name=p.category_name or p.category_code)

    # ---- products
    existing = {p.barcode: p for p in Product.objects.filter(country=country, barcode__in=list(products))}
    new, changed = [], []
    for agg in products.values():
        fields = dict(
            name=agg.name[:200],
            brand=agg.brand[:100],
            unit=agg.unit[:20],
            category=cats.get(agg.category_code),
            search_text=fold(f"{agg.name} {agg.brand} {agg.barcode}"),
        )
        obj = existing.get(agg.barcode)
        if obj is None:
            new.append(Product(country=country, barcode=agg.barcode, **fields))
        else:
            for k, v in fields.items():
                setattr(obj, k, v)
            changed.append(obj)
    Product.objects.bulk_create(new, batch_size=BATCH)
    Product.objects.bulk_update(changed, ["name", "brand", "unit", "category", "search_text"], batch_size=BATCH)
    ids = dict(Product.objects.filter(country=country, barcode__in=list(products)).values_list("barcode", "id"))

    # ---- history: compare with the price we stored last time, before replacing it
    loaded_chain_ids = [chains[s].id for s in loaded]
    previous = {
        (cp.product_id, cp.chain_id): (cp.regular, cp.sale)
        for cp in CurrentPrice.objects.filter(chain_id__in=loaded_chain_ids).only("product_id", "chain_id", "regular", "sale")
    }
    known_dates = set(PriceSnapshot.objects.filter(chain_id__in=loaded_chain_ids).values_list("chain_id", "date").distinct())

    snapshots: list[PriceSnapshot] = []
    current: list[CurrentPrice] = []
    for agg in products.values():
        pid = ids[agg.barcode]
        for slug, cp in agg.prices.items():
            chain = chains[slug]
            current.append(
                CurrentPrice(
                    product_id=pid,
                    chain=chain,
                    price_date=cp.price_date or date.today(),
                    regular=cp.regular,
                    regular_max=cp.regular_max,
                    sale=cp.sale,
                    sale_until=cp.sale_until,
                    effective=cp.effective,
                )
            )
            for d, point in agg.history.get(slug, {}).items():
                if d == cp.price_date:
                    # today's price: store only when it changed
                    if previous.get((pid, chain.id)) == (cp.regular, cp.sale):
                        continue
                    snapshots.append(PriceSnapshot(product_id=pid, chain=chain, date=d, regular=cp.regular, sale=cp.sale, sale_until=cp.sale_until))
                elif (chain.id, d) not in known_dates:
                    # the chain's own monthly snapshots, once
                    snapshots.append(PriceSnapshot(product_id=pid, chain=chain, date=d, regular=point.regular, sale=point.sale))

    CurrentPrice.objects.filter(chain_id__in=loaded_chain_ids).delete()
    CurrentPrice.objects.bulk_create(current, batch_size=BATCH)
    before = PriceSnapshot.objects.filter(chain_id__in=loaded_chain_ids).count()
    PriceSnapshot.objects.bulk_create(snapshots, batch_size=BATCH, ignore_conflicts=True)
    added = PriceSnapshot.objects.filter(chain_id__in=loaded_chain_ids).count() - before

    # ---- product summaries, from every chain's current price (failed chains keep yesterday's)
    summary = (
        CurrentPrice.objects.filter(product__country=country)
        .values("product_id")
        .annotate(n=Count("chain"), lo=Min("effective"), hi=Max("effective"), sales=Count("id", filter=Q(sale__isnull=False)))
    )
    by_id = {s["product_id"]: s for s in summary}
    to_update = []
    for p in Product.objects.filter(country=country).only("id", "chain_count", "min_price", "max_price", "on_sale"):
        s = by_id.get(p.id)
        p.chain_count = s["n"] if s else 0
        p.min_price = s["lo"] if s else None
        p.max_price = s["hi"] if s else None
        p.on_sale = bool(s and s["sales"])
        to_update.append(p)
    Product.objects.bulk_update(to_update, ["chain_count", "min_price", "max_price", "on_sale"], batch_size=BATCH)
    return added
