"""Read prices from schema.org JSON-LD, with no HTML-parser dependency.

Many shop and clinic pages embed a `Product` with an `offers.price` as
structured data in a `<script type="application/ld+json">` block. This source
reads that directly. Sites that only render prices in messy HTML would need a
real parser (e.g. selectolax) added as a dependency; this covers the clean ones.
"""

from __future__ import annotations

import json
import re
from collections.abc import Iterable
from dataclasses import dataclass
from decimal import Decimal, InvalidOperation

from .base import ScrapedOffer, get

_LD_BLOCK = re.compile(
    r'<script[^>]+type=["\']application/ld\+json["\'][^>]*>(.*?)</script>',
    re.IGNORECASE | re.DOTALL,
)


def _nodes(data):
    """Yield every dict anywhere inside a parsed JSON-LD value."""
    if isinstance(data, dict):
        yield data
        for value in data.values():
            yield from _nodes(value)
    elif isinstance(data, list):
        for item in data:
            yield from _nodes(item)


def _to_decimal(value) -> Decimal | None:
    if value is None:
        return None
    try:
        return Decimal(str(value).replace(",", ".").strip())
    except (InvalidOperation, ValueError):
        return None


def _offer_price(node: dict) -> Decimal | None:
    offers = node.get("offers")
    candidates = offers if isinstance(offers, list) else [offers] if offers else []
    for off in candidates:
        if isinstance(off, dict):
            price = _to_decimal(off.get("price") or off.get("lowPrice"))
            if price is not None:
                return price
    return None


def extract_products(html: str) -> list[tuple[str, Decimal]]:
    """Return [(product_name, price), ...] from schema.org Product blocks."""
    out: list[tuple[str, Decimal]] = []
    for block in _LD_BLOCK.findall(html):
        try:
            data = json.loads(block.strip())
        except ValueError:
            continue
        for node in _nodes(data):
            if node.get("@type") != "Product":
                continue
            name = node.get("name")
            price = _offer_price(node)
            if name and price is not None:
                out.append((str(name).strip(), price))
    return out


@dataclass
class Target:
    """One page to read, and which catalog item + provider its price is for."""

    kind: str
    item_code: str
    provider_name: str
    url: str
    city: str = ""
    website: str = ""
    source_type: str = "seller_site"
    # only take a product whose JSON-LD name contains this text (case-insensitive)
    match: str = ""


class JsonLdSource:
    """Reads a fixed list of Targets and yields their JSON-LD prices."""

    name = "jsonld"

    def __init__(self, targets: Iterable[Target]):
        self.targets = list(targets)

    def fetch(self) -> Iterable[ScrapedOffer]:
        for t in self.targets:
            try:
                html = get(t.url)
            except Exception:  # noqa: BLE001 - one bad page must not stop the run
                continue
            for name, price in extract_products(html):
                if t.match and t.match.lower() not in name.lower():
                    continue
                yield ScrapedOffer(
                    kind=t.kind,
                    item_code=t.item_code,
                    provider_name=t.provider_name,
                    price=price,
                    source_url=t.url,
                    source_type=t.source_type,
                    city=t.city,
                    website=t.website,
                    note=name[:200],
                )
                break  # one price per target page
