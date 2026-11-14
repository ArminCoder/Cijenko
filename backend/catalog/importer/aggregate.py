"""Turn price rows from many chains into one entry per product (barcode).

Port of apps/web-legacy/importer/aggregate.ts, without the file writing.
"""

from __future__ import annotations

import re
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from datetime import date
from decimal import Decimal

from .parse import PriceRow, normalise_key

TWO = Decimal("0.01")


@dataclass
class ChainPrice:
    chain: str
    price_date: date | None
    regular: Decimal
    regular_max: Decimal | None
    sale: Decimal | None
    sale_until: date | None
    effective: Decimal


@dataclass
class HistoryPoint:
    regular: Decimal
    sale: Decimal | None


@dataclass
class ProductAgg:
    barcode: str
    name: str
    brand: str
    unit: str
    category_code: str
    category_name: str
    prices: dict[str, ChainPrice] = field(default_factory=dict)
    # chain -> date -> lowest regular (and sale) that day
    history: dict[str, dict[date, HistoryPoint]] = field(default_factory=dict)

    @property
    def sorted_prices(self) -> list[ChainPrice]:
        return sorted(self.prices.values(), key=lambda p: (p.effective, p.chain))


def clean_name(name: str) -> str:
    """Remove chain-internal noise: '#12', '-STAND.-VAR.', stray quotes, double spaces."""
    name = re.sub(r"#\S*", "", name)
    name = re.sub(r"-?STAND\.?-?VAR\.?", "", name, flags=re.I)
    name = re.sub(r'^"+|"+$', "", name).replace('""', '"')
    return re.sub(r"\s+", " ", name).strip()


def _has_word(text: str, word: str) -> bool:
    return re.search(rf"(^|[^\w]){re.escape(word)}($|[^\w])", text, re.UNICODE) is not None


def pretty_name(name: str, brand: str) -> str:
    """'KEKS PLAZMA 400G' -> 'Keks Plazma 400g'; mixed-case names stay as they are."""
    letters = "".join(ch for ch in name if ch.isalpha())
    if not letters or letters != letters.upper():
        return name
    out = name.lower()
    out = out[:1].upper() + out[1:]
    for word in (w for w in brand.split() if len(w) > 1):
        low = word.lower()
        out = re.sub(rf"(^|[^\w])({re.escape(low)})(?=$|[^\w])", lambda m: m[1] + m[2][:1].upper() + m[2][1:], out)
    return out


def pick_name(names: list[str], brand: str) -> str | None:
    """Most chains agree -> take it. On a tie prefer the brand as a word and a pack size ('BAR ILLA' loses)."""
    if not names:
        return None
    votes = Counter(names)
    b = brand.lower()

    def score(n: str) -> int:
        s = votes[n] * 10
        if b and _has_word(n.lower(), b):
            s += 3
        if re.search(r"\d+([.,]\d+)?\s?(g|gr|kg|ml|l|kom)\b", n, re.I):
            s += 2
        return s

    # first seen wins a full tie, as in the TypeScript version
    best, best_score = None, -1
    for n in votes:
        if (s := score(n)) > best_score:
            best, best_score = n, s
    return best


def _most_common(items: list[str]) -> str:
    return Counter(items).most_common(1)[0][0] if items else ""


def _sale_running(r: PriceRow, today: date) -> bool:
    return r.sale is not None and (r.sale_to is None or r.sale_to >= today) and (r.sale_from is None or r.sale_from <= today)


def aggregate(rows: list[PriceRow], today: date, exclude_categories: list[str] = ()) -> dict[str, ProductAgg]:
    excluded = {normalise_key(c) for c in exclude_categories}
    grouped: dict[str, dict[str, list[PriceRow]]] = defaultdict(lambda: defaultdict(list))
    for r in rows:
        if normalise_key(r.category_name) in excluded:
            continue
        grouped[r.barcode][r.chain].append(r)

    products: dict[str, ProductAgg] = {}
    for barcode, chains in grouped.items():
        names: list[str] = []
        brands: list[str] = []
        units: list[str] = []
        cats: list[tuple[str, str]] = []
        prices: dict[str, ChainPrice] = {}
        history: dict[str, dict[date, HistoryPoint]] = {}

        for chain, lst in chains.items():
            current = [r for r in lst if r.kind == "current"] or lst
            latest = max((r.date for r in current if r.date), default=None)
            now = [r for r in current if r.date == latest]

            regulars = [r.regular for r in now]
            regular, regular_max = min(regulars), max(regulars)
            running = sorted((r for r in now if _sale_running(r, today)), key=lambda r: r.sale)
            best = running[0] if running else None
            prices[chain] = ChainPrice(
                chain=chain,
                price_date=latest,
                regular=regular.quantize(TWO),
                regular_max=regular_max.quantize(TWO) if regular_max != regular else None,
                sale=best.sale.quantize(TWO) if best else None,
                sale_until=best.sale_to if best else None,
                effective=min(best.sale, regular).quantize(TWO) if best else regular.quantize(TWO),
            )

            points: dict[date, HistoryPoint] = {}
            for r in lst:
                if not r.date:
                    continue
                p = points.get(r.date)
                sale = r.sale if r.sale is not None else None
                if p is None:
                    points[r.date] = HistoryPoint(r.regular.quantize(TWO), sale.quantize(TWO) if sale else None)
                else:
                    p.regular = min(p.regular, r.regular.quantize(TWO))
                    if sale is not None:
                        p.sale = min(p.sale, sale.quantize(TWO)) if p.sale is not None else sale.quantize(TWO)
            history[chain] = points

            # one vote per chain, not per store format
            names.extend({clean_name(r.name) for r in now})
            brands.extend(r.brand.strip() for r in now if r.brand.strip())
            units.extend(r.unit for r in now if r.unit)
            cats.extend((r.category_code, r.category_name) for r in now if r.category_code)

        brand = _most_common(brands)
        code = _most_common([c for c, _ in cats])
        products[barcode] = ProductAgg(
            barcode=barcode,
            name=pretty_name(pick_name(names, brand) or barcode, brand),
            brand=brand,
            unit=_most_common(units),
            category_code=code,
            category_name=_most_common([n for c, n in cats if c == code]),
            prices=prices,
            history=history,
        )
    return products


def build_deals(products: dict[str, ProductAgg], chain_names: dict[str, str], max_pct: int = 70, limit: int = 60) -> dict:
    """Biggest gaps between chains for the same barcode, and biggest running sales.

    Gaps above max_pct are almost always a wrong match (pack sizes), not a deal.
    """
    spread, sales = [], []
    for p in products.values():
        prices = p.sorted_prices
        lo, hi = prices[0].effective, prices[-1].effective
        pct = round((hi - lo) / hi * 100) if hi else 0
        if len(prices) >= 3 and 5 <= pct <= max_pct:
            spread.append({"barcode": p.barcode, "name": p.name, "cheapest": prices[0].chain, "min": str(lo), "max": str(hi), "pct": pct})
        for cp in prices:
            if cp.sale is None:
                continue
            sp = round((cp.regular - cp.sale) / cp.regular * 100)
            if 5 <= sp <= max_pct:
                sales.append(
                    {
                        "barcode": p.barcode,
                        "name": p.name,
                        "chain": cp.chain,
                        "regular": str(cp.regular),
                        "sale": str(cp.sale),
                        "until": cp.sale_until.isoformat() if cp.sale_until else None,
                        "pct": sp,
                    }
                )
    spread.sort(key=lambda d: (-d["pct"], -(Decimal(d["max"]) - Decimal(d["min"]))))
    sales.sort(key=lambda d: -d["pct"])
    return {"spread": spread[:limit], "sales": sales[:limit], "chains": chain_names}
