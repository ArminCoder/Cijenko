"""Public catalog API. Everything here works without an account."""

from __future__ import annotations

from collections import defaultdict
from datetime import timedelta

from django.conf import settings
from django.db.models import Count
from django.shortcuts import get_object_or_404
from rest_framework.decorators import api_view
from rest_framework.generics import ListAPIView
from rest_framework.response import Response

from .basket import plan_basket
from .importer.parse import fold
from .models import Category, Chain, Country, CurrentPrice, ImportRun, PriceSnapshot, Product
from .serializers import BasketSerializer, SearchRowSerializer


def _country(code: str) -> Country:
    return get_object_or_404(Country, code=code)


def _last_run(country: Country) -> ImportRun | None:
    return country.import_runs.exclude(status__in=[ImportRun.Status.RUNNING, ImportRun.Status.FAILED]).first()


@api_view(["GET"])
def config(request):
    """What the web and apps should show. Switching the country here needs no app update."""
    return Response(
        {
            "country": settings.CIJENKO_DEFAULT_COUNTRY,
            "listings_country": settings.CIJENKO_LISTINGS_COUNTRY,
            "free_history_days": settings.CIJENKO_FREE_HISTORY_DAYS,
            "coming_soon": settings.CIJENKO_COMING_SOON,
            "ads_enabled": settings.CIJENKO_ADS_ENABLED,
        }
    )


@api_view(["GET"])
def meta(request, country: str):
    c = _country(country)
    run = _last_run(c)
    chains = Chain.objects.filter(country=c, active=True).annotate(products=Count("current_prices")).filter(products__gt=0).order_by("-products")
    price_dates = {}
    for chain_id, d in CurrentPrice.objects.filter(chain__country=c).values_list("chain_id", "price_date"):
        if d and (chain_id not in price_dates or d > price_dates[chain_id]):
            price_dates[chain_id] = d
    categories = Category.objects.filter(country=c).annotate(count=Count("products")).filter(count__gt=0)
    return Response(
        {
            "country": c.code,
            "country_name": c.name,
            "currency": c.currency,
            "locale": c.locale,
            "updated_at": run.finished_at if run else None,
            "product_count": Product.objects.filter(country=c, chain_count__gt=0).count(),
            "chains": [{"slug": ch.slug, "name": ch.name, "products": ch.products, "price_date": price_dates.get(ch.id)} for ch in chains],
            "categories": sorted(
                ({"code": cat.code, "name": cat.name, "count": cat.count} for cat in categories),
                key=lambda x: (int(x["code"]) if x["code"].isdigit() else 999, x["name"]),
            ),
            "source": {"name": c.source_name, "url": c.source_url, "licence": c.licence},
        }
    )


class SearchView(ListAPIView):
    """GET search?q=plazma 400&cat=11&sale=1&min_chains=2. Every word must match name, brand or barcode."""

    serializer_class = SearchRowSerializer

    def get_queryset(self):
        p = self.request.query_params
        qs = Product.objects.filter(country=_country(self.kwargs["country"])).select_related("category")
        try:
            min_chains = max(1, int(p.get("min_chains", 2)))
        except ValueError:
            min_chains = 2
        qs = qs.filter(chain_count__gte=min_chains)
        for word in fold(p.get("q", "")).split()[:8]:
            qs = qs.filter(search_text__contains=word)
        if cat := p.get("cat"):
            qs = qs.filter(category__code=cat)
        if p.get("sale") in ("1", "true"):
            qs = qs.filter(on_sale=True)
        return qs.order_by("-chain_count", "name")


@api_view(["GET"])
def product(request, country: str, barcode: str):
    c = _country(country)
    p = get_object_or_404(Product.objects.select_related("category"), country=c, barcode=barcode)
    prices = sorted(
        CurrentPrice.objects.filter(product=p).select_related("chain"),
        key=lambda cp: (cp.effective, cp.chain.name),
    )

    # free plan: last N days of history (premium arrives in milestone 6 and will see everything)
    days = settings.CIJENKO_FREE_HISTORY_DAYS
    newest = max((cp.price_date for cp in prices), default=None)
    snaps = PriceSnapshot.objects.filter(product=p).select_related("chain").order_by("date")
    truncated = False
    history = defaultdict(list)
    if days and newest:
        since = newest - timedelta(days=days)
        older = snaps.filter(date__lt=since)
        truncated = older.exists()
        # each chain's last price before the window still held on its first day
        for s in older.order_by("chain_id", "-date").distinct("chain_id") if _supports_distinct_on() else _last_per_chain(older):
            history[s.chain.slug].append([since, s.regular])
        snaps = snaps.filter(date__gte=since)
    for s in snaps:
        points = history[s.chain.slug]
        if points and points[-1][0] == s.date:
            points[-1] = [s.date, s.regular]
        else:
            points.append([s.date, s.regular])

    return Response(
        {
            "barcode": p.barcode,
            "name": p.name,
            "brand": p.brand,
            "unit": p.unit,
            "category": {"code": p.category.code, "name": p.category.name} if p.category else None,
            "prices": [
                {
                    "chain": cp.chain.slug,
                    "chain_name": cp.chain.name,
                    "regular": cp.regular,
                    "regular_max": cp.regular_max,
                    "sale": cp.sale,
                    "sale_until": cp.sale_until,
                    "effective": cp.effective,
                    "price_date": cp.price_date,
                }
                for cp in prices
            ],
            "history": history,
            "history_truncated": truncated,
        }
    )


def _supports_distinct_on() -> bool:
    from django.db import connection

    return connection.features.can_distinct_on_fields


def _last_per_chain(qs):
    seen = {}
    for s in qs.order_by("date"):
        seen[s.chain_id] = s
    return seen.values()


@api_view(["GET"])
def deals(request, country: str):
    run = _last_run(_country(country))
    return Response(run.deals if run else {"spread": [], "sales": [], "chains": {}})


@api_view(["POST"])
def basket_plan(request, country: str):
    """POST {"items": [{"barcode": "...", "qty": 2}]} -> cheapest single store and cheapest split."""
    c = _country(country)
    data = BasketSerializer(data=request.data)
    data.is_valid(raise_exception=True)
    wanted = {i["barcode"]: i["qty"] for i in data.validated_data["items"]}
    prices = defaultdict(dict)
    qs = CurrentPrice.objects.filter(product__country=c, product__barcode__in=list(wanted))
    if chains := data.validated_data.get("chains"):
        qs = qs.filter(chain__slug__in=chains)
    for barcode, slug, eff in qs.values_list("product__barcode", "chain__slug", "effective"):
        prices[barcode][slug] = eff
    items = [{"barcode": b, "qty": q, "prices": prices.get(b, {})} for b, q in wanted.items()]
    plan = plan_basket(items)
    known = set(Product.objects.filter(country=c, barcode__in=list(wanted)).values_list("barcode", flat=True))
    plan["unknown"] = [b for b in wanted if b not in known]
    # known products that none of the chosen stores sell
    plan["unavailable"] = [b for b in wanted if b in known and b not in prices]
    return Response(plan)


@api_view(["GET"])
def sitemap(request, country: str):
    """Every product sold by 2+ chains, for the web's sitemap.xml (well under the 50,000 URL limit today)."""
    rows = (
        Product.objects.filter(country=_country(country), chain_count__gte=2)
        .order_by("-chain_count", "barcode")
        .values("barcode", "name", "updated_at")[:50000]
    )
    return Response(list(rows))
