"""Public API for the hand-curated categories (Ogrjev, Zdravlje), plus user price reports."""

from __future__ import annotations

from django.conf import settings
from django.db.models import Count, Min, Q
from django.shortcuts import get_object_or_404
from django.utils.text import slugify
from django.utils.timezone import localdate
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle

from catalog.models import Country

from .models import Flyer, Kind, ListingCategory, ListingItem, Offer, Provider
from .serializers import FlyerSerializer, ListingItemSerializer, OfferSerializer, ProviderSerializer, ReportSerializer


class ReportRateThrottle(UserRateThrottle):
    """Limits how many price reports one account can submit (rate from the 'report' scope)."""

    scope = "report"


def _country(code: str) -> Country:
    return get_object_or_404(Country, code=code)


def _kind(value: str) -> str:
    if value not in Kind.values:
        from django.http import Http404

        raise Http404("unknown kind")
    return value


def _stale_ctx() -> dict:
    return {"today": localdate(), "stale_days": settings.CIJENKO_LISTINGS_STALE_DAYS}


@api_view(["GET"])
def catalog(request, country: str, kind: str):
    """Categories and their items for a kind, with how many published offers each item has."""
    c = _country(country)
    k = _kind(kind)
    cats = ListingCategory.objects.filter(country=c, kind=k).prefetch_related("items")
    published = Offer.objects.filter(status=Offer.Status.PUBLISHED, item__category__country=c, item__category__kind=k)
    counts = {row["item"]: row for row in published.values("item").annotate(offers=Count("id"), min_compare=Min("compare_price"))}
    out = []
    for cat in cats:
        items = []
        for it in cat.items.all():
            row = counts.get(it.id, {})
            items.append(
                {
                    "code": it.code,
                    "name": it.name,
                    "unit": it.unit,
                    "compare_label": it.compare_label,
                    "offer_count": row.get("offers", 0),
                    "min_compare_price": row.get("min_compare"),
                }
            )
        out.append({"code": cat.code, "name": cat.name, "items": items})
    return Response({"country": c.code, "kind": k, "categories": out})


@api_view(["GET"])
def item(request, country: str, kind: str, code: str):
    """One item with its published offers, cheapest first. Optional ?city= and ?delivery=1."""
    c = _country(country)
    k = _kind(kind)
    it = get_object_or_404(
        ListingItem.objects.select_related("category"),
        category__country=c,
        category__kind=k,
        code=code,
    )
    offers = Offer.objects.filter(item=it, status=Offer.Status.PUBLISHED).select_related("provider").order_by("compare_price")
    if city := request.query_params.get("city"):
        offers = offers.filter(provider__city__iexact=city)
    if request.query_params.get("delivery") in ("1", "true"):
        offers = offers.filter(provider__delivery=True)
    data = ListingItemSerializer(it).data
    data["category"] = {"code": it.category.code, "name": it.category.name}
    data["offers"] = OfferSerializer(offers, many=True, context=_stale_ctx()).data
    return Response(data)


@api_view(["GET"])
def providers(request, country: str, kind: str):
    c = _country(country)
    k = _kind(kind)
    qs = Provider.objects.filter(country=c, kind=k, active=True)
    return Response(ProviderSerializer(qs, many=True).data)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
@throttle_classes([ReportRateThrottle])
def report(request):
    """A signed-in user reports a price. It is saved as `pending` for admin review."""
    data = ReportSerializer(data=request.data)
    data.is_valid(raise_exception=True)
    v = data.validated_data
    c = _country(v["country"])
    k = v["kind"]

    it = get_object_or_404(ListingItem, category__country=c, category__kind=k, code=v["item"])

    if v.get("provider"):
        provider = get_object_or_404(Provider, country=c, kind=k, slug=v["provider"])
    else:
        name = v["provider_name"].strip()
        provider, _ = Provider.objects.get_or_create(
            country=c,
            kind=k,
            slug=slugify(name)[:60] or "nepoznato",
            defaults={"name": name, "city": v.get("city", ""), "active": False},
        )

    Offer.objects.create(
        item=it,
        provider=provider,
        price=v["price"],
        date_seen=v.get("date_seen") or localdate(),
        source_type=v.get("source_type") or Offer.Source.USER_REPORT,
        source_url=v.get("source_url", ""),
        note=v.get("note", ""),
        status=Offer.Status.PENDING,
        submitted_by=request.user,
    )
    return Response({"status": "pending"}, status=201)


@api_view(["GET"])
def akcije(request, country):
    """Current promo catalogs (flyers) across chains. Expired ones are hidden."""
    c = _country(country)
    today = localdate()
    flyers = Flyer.objects.filter(country=c, active=True).filter(Q(valid_to__isnull=True) | Q(valid_to__gte=today))
    return Response(FlyerSerializer(flyers, many=True).data)
