"""Scraper framework for the hand-curated categories (Ogrjev, Zdravlje).

A *source* yields `ScrapedOffer` records from some site. `ingest` turns those
into **pending** Offers (and Providers) for a human to approve in the admin.
Nothing a scraper finds is ever published automatically: every scraped price
lands as `status=pending` with its source URL, exactly like a user report.
"""

from __future__ import annotations

from collections.abc import Iterable
from dataclasses import dataclass
from decimal import Decimal
from typing import Protocol

import httpx
from django.utils.text import slugify

USER_AGENT = "skroz-price-aggregator/1.0 (+https://skroz.app)"


@dataclass(frozen=True)
class ScrapedOffer:
    """One price for one catalog item, found on some provider's page."""

    kind: str  # Kind value: "ogrjev" | "zdravlje"
    item_code: str  # ListingItem.code to match within that kind
    provider_name: str
    price: Decimal
    source_url: str
    source_type: str = "seller_site"  # Offer.Source value
    city: str = ""
    website: str = ""
    note: str = ""


class Source(Protocol):
    """A named thing that yields ScrapedOffers. Keep network in `fetch`."""

    name: str

    def fetch(self) -> Iterable[ScrapedOffer]: ...


def get(url: str, *, timeout: float = 20.0) -> str:
    """Fetch a page politely (generic UA, follows redirects). Raises on error."""
    res = httpx.get(url, headers={"user-agent": USER_AGENT}, timeout=timeout, follow_redirects=True)
    res.raise_for_status()
    return res.text


def ingest(country, scraped: Iterable[ScrapedOffer], *, today=None, dry_run: bool = False):
    """Turn ScrapedOffers into pending Offers. Returns (created, updated, skipped).

    One Offer per (item, provider, source_type); re-runs refresh the price and
    date but never change a status a moderator already set.
    """
    from django.utils import timezone

    from listings.models import ListingItem, Offer, Provider

    today = today or timezone.localdate()
    created = updated = skipped = 0
    for so in scraped:
        item = ListingItem.objects.filter(category__country=country, category__kind=so.kind, code=so.item_code).first()
        if item is None:
            skipped += 1
            continue
        if dry_run:
            created += 1
            continue
        provider, _ = Provider.objects.get_or_create(
            country=country,
            kind=so.kind,
            slug=slugify(so.provider_name)[:60] or "nepoznato",
            defaults=dict(name=so.provider_name, city=so.city, website=so.website),
        )
        _, is_new = Offer.objects.update_or_create(
            item=item,
            provider=provider,
            source_type=so.source_type,
            defaults=dict(price=so.price, date_seen=today, source_url=so.source_url, note=so.note),
            create_defaults=dict(
                price=so.price,
                date_seen=today,
                source_url=so.source_url,
                note=so.note,
                status=Offer.Status.PENDING,
            ),
        )
        created += int(is_new)
        updated += int(not is_new)
    return created, updated, skipped
