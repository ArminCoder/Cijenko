"""Read retailer price lists into normalised rows.

Port of apps/web-legacy/importer/parse.ts. Retailers publish the same columns, but
spelling differs between files: Latin or Cyrillic, "-" or "–", with or without
diacritics, other column order. So columns are found by their normalised name,
never by position.
"""

from __future__ import annotations

import csv
import io
import re
import unicodedata
from dataclasses import dataclass
from datetime import date
from decimal import Decimal, InvalidOperation

CYRILLIC = {
    "а": "a", "б": "b", "в": "v", "г": "g", "д": "d", "ђ": "dj", "е": "e", "ж": "z", "з": "z", "и": "i", "ј": "j",
    "к": "k", "л": "l", "љ": "lj", "м": "m", "н": "n", "њ": "nj", "о": "o", "п": "p", "р": "r", "с": "s", "т": "t",
    "ћ": "c", "у": "u", "ф": "f", "х": "h", "ц": "c", "ч": "c", "џ": "dz", "ш": "s",
}  # fmt: skip


def fold(s: str) -> str:
    """Lower case, Cyrillic to Latin, no diacritics. Used for headers and for search."""
    s = "".join(CYRILLIC.get(ch, ch) for ch in s.lower())
    s = s.replace("đ", "dj")
    s = unicodedata.normalize("NFD", s)
    return "".join(ch for ch in s if not unicodedata.combining(ch))


def normalise_key(s: str) -> str:
    return re.sub(r"[\s\-–—_./]+", " ", fold(s)).strip()


# Checked in order; first match wins. "naziv kategorije" before "kategorija",
# "naziv proizvoda" before "naziv trgovca".
COLUMNS: list[tuple[str, callable]] = [
    ("category_name", lambda k: k.startswith("naziv kategorije")),
    ("category_code", lambda k: k in ("kategorija", "sifra kategorije")),
    ("name", lambda k: k.startswith("naziv proizvoda") or k == "naziv artikla"),
    ("format", lambda k: k.startswith("naziv trgovca")),
    ("brand", lambda k: k.startswith("robna marka") or k == "brend"),
    ("barcode", lambda k: k.startswith("barkod") or k in ("ean", "gtin")),
    ("unit", lambda k: k.startswith("jedinica mere") or k.startswith("jedinica mjere")),
    ("date", lambda k: k.startswith("datum cenovnika") or k.startswith("datum cjenovnika")),
    ("regular", lambda k: k.startswith(("redovna cena", "redovna cijena")) or k == "maloprodajna cena"),
    ("sale", lambda k: k.startswith(("snizena cena", "snizena cijena", "akcijska cena"))),
    ("sale_from", lambda k: k.startswith("datum pocetka")),
    ("sale_to", lambda k: k.startswith(("datum kraja", "datum zavrsetka"))),
    ("vat", lambda k: k.startswith("stopa pdv") or k == "pdv"),
    ("kind", lambda k: k.startswith(("vrsta cenovnika", "vrsta cjenovnika")) or k == "tip cenovnika"),
]
REQUIRED = ["barcode", "name", "regular"]


@dataclass(frozen=True, slots=True)
class PriceRow:
    chain: str
    format: str
    barcode: str
    name: str
    brand: str
    unit: str
    category_code: str
    category_name: str
    date: date | None
    regular: Decimal
    sale: Decimal | None
    sale_from: date | None
    sale_to: date | None
    vat: Decimal | None
    kind: str  # "current" (valid price list) or "snapshot" (monthly snapshot = history)


@dataclass
class ParseResult:
    rows: list[PriceRow]
    skipped: int
    missing_columns: list[str]


def map_header(header: list[str]) -> dict[str, int]:
    found: dict[str, int] = {}
    for i, h in enumerate(header):
        k = normalise_key(h)
        for field, test in COLUMNS:
            if field not in found and test(k):
                found[field] = i
                break
    return found


def parse_number(raw: str | None) -> Decimal | None:
    """'1.234,56' / '1234,56' / '1234.56' / ' ' -> Decimal | None"""
    if raw is None:
        return None
    s = re.sub(r"\s", "", raw)
    if not s:
        return None
    if "," in s and "." in s:
        s = s.replace(".", "").replace(",", ".") if s.rfind(",") > s.rfind(".") else s.replace(",", "")
    elif "," in s:
        s = s.replace(",", ".")
    try:
        n = Decimal(s)
    except InvalidOperation:
        return None
    return n if n.is_finite() else None


def parse_date(raw: str | None) -> date | None:
    """'13-11-2026', '13.11.2026.', '13/11/2026', '2026-11-13' -> date"""
    if not raw:
        return None
    s = raw.strip()
    try:
        if m := re.match(r"^(\d{4})-(\d{1,2})-(\d{1,2})", s):
            return date(int(m[1]), int(m[2]), int(m[3]))
        if m := re.match(r"^(\d{1,2})[-./](\d{1,2})[-./](\d{4})", s):
            return date(int(m[3]), int(m[2]), int(m[1]))
    except ValueError:
        return None
    return None


def normalise_barcode(raw: str | None) -> str | None:
    """Keep EAN-8, UPC-12, EAN-13, GTIN-14; drop internal codes. GTIN-14 with a leading 0 becomes EAN-13."""
    if not raw:
        return None
    s = re.sub(r"\.0+$", "", raw.strip())
    if re.search(r"e\+", s, re.I):
        return None  # saved by a spreadsheet as 8.6E+12: digits are lost
    s = re.sub(r"\D", "", s)
    if len(s) == 14 and s.startswith("0"):
        s = s[1:]
    if len(s) not in (8, 12, 13, 14) or set(s) == {"0"}:
        return None
    return s


def detect_delimiter(first_line: str) -> str:
    counts = sorted(((first_line.count(d), d) for d in (";", ",", "\t", "|")), reverse=True)
    return counts[0][1] if counts[0][0] > 0 else ";"


def decode(data: bytes) -> str:
    """Files come as UTF-8 (sometimes with BOM) or Windows-1250."""
    try:
        text = data.decode("utf-8")
    except UnicodeDecodeError:
        text = data.decode("cp1250", errors="replace")
    return text.removeprefix("﻿")


def parse_price_list(text: str, chain: str) -> ParseResult:
    first_line = text.split("\n", 1)[0]
    reader = csv.reader(io.StringIO(text), delimiter=detect_delimiter(first_line))
    records = [r for r in reader if any(c.strip() for c in r)]
    if not records:
        return ParseResult([], 0, list(REQUIRED))

    cols = map_header(records[0])
    missing = [f for f in REQUIRED if f not in cols]
    if missing:
        return ParseResult([], len(records) - 1, missing)

    def get(rec: list[str], field: str) -> str:
        i = cols.get(field)
        return rec[i].strip() if i is not None and i < len(rec) else ""

    rows: list[PriceRow] = []
    skipped = 0
    for rec in records[1:]:
        barcode = normalise_barcode(get(rec, "barcode"))
        regular = parse_number(get(rec, "regular"))
        name = re.sub(r"\s+", " ", get(rec, "name"))
        if not barcode or not regular or regular <= 0 or not name:
            skipped += 1
            continue
        sale = parse_number(get(rec, "sale"))
        kind_raw = normalise_key(get(rec, "kind"))
        rows.append(
            PriceRow(
                chain=chain,
                format=get(rec, "format"),
                barcode=barcode,
                name=name,
                brand=get(rec, "brand"),
                unit=get(rec, "unit").lower(),
                category_code=re.sub(r"\.0+$", "", get(rec, "category_code")),
                category_name=get(rec, "category_name"),
                date=parse_date(get(rec, "date")),
                regular=regular,
                sale=sale if sale and 0 < sale < regular else None,
                sale_from=parse_date(get(rec, "sale_from")),
                sale_to=parse_date(get(rec, "sale_to")),
                vat=parse_number(get(rec, "vat")),
                kind="snapshot" if re.search(r"mesec|presek|snapshot", kind_raw) else "current",
            )
        )
    return ParseResult(rows, skipped, missing)
