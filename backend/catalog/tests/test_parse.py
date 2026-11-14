from datetime import date
from decimal import Decimal

from django.conf import settings

from catalog.importer.parse import (
    decode,
    detect_delimiter,
    map_header,
    normalise_barcode,
    normalise_key,
    parse_date,
    parse_number,
    parse_price_list,
)


def fixture(slug: str) -> str:
    return decode((settings.CIJENKO_FIXTURES_DIR / "rs" / f"{slug}.csv").read_bytes())


def test_normalises_headers_in_latin_cyrillic_and_odd_dashes():
    assert normalise_key("Naziv trgovca – formata") == "naziv trgovca formata"
    assert normalise_key("Snižena cena") == "snizena cena"
    assert normalise_key("Редовна цена") == "redovna cena"
    assert normalise_key("VRSTA_CENOVNIKA") == "vrsta cenovnika"


def test_maps_columns_by_name_not_position():
    cols = map_header(["Barkod proizvoda", "Naziv kategorije", "KATEGORIJA", "Naziv proizvoda", "Redovna cena", "Naziv trgovca - formata"])
    assert cols == {"barcode": 0, "category_name": 1, "category_code": 2, "name": 3, "regular": 4, "format": 5}


def test_parses_prices_in_both_decimal_styles():
    assert parse_number("409.99") == Decimal("409.99")
    assert parse_number("84,00") == Decimal("84.00")
    assert parse_number("1.234,56") == Decimal("1234.56")
    assert parse_number("1,234.56") == Decimal("1234.56")
    assert parse_number(" ") is None
    assert parse_number("abc") is None


def test_parses_dates():
    assert parse_date("13-11-2026") == date(2026, 11, 13)
    assert parse_date("1.9.2026.") == date(2026, 9, 1)
    assert parse_date("2026-11-13") == date(2026, 11, 13)
    assert parse_date(" ") is None
    assert parse_date("31-02-2026") is None


def test_keeps_real_barcodes_and_drops_broken_ones():
    assert normalise_barcode("8600043039788") == "8600043039788"
    assert normalise_barcode("08600043039788") == "8600043039788"
    assert normalise_barcode("96123456") == "96123456"
    assert normalise_barcode("8.60004E+12") is None
    assert normalise_barcode("12345") is None


def test_detects_the_delimiter():
    assert detect_delimiter("a;b;c") == ";"
    assert detect_delimiter("a,b,c") == ","


def test_falls_back_to_windows_1250():
    assert decode(bytes([0x9A, 0x65, 0xE6, 0x65, 0x72])) == "šećer"


def test_reads_a_real_price_list():
    result = parse_price_list(fixture("ric"), "ric")
    assert result.missing_columns == []
    assert result.skipped == 0
    plazma = next(r for r in result.rows if r.barcode == "8600043039788" and r.kind == "current")
    assert plazma.regular == Decimal("409.99")
    assert plazma.sale == Decimal("349.99")
    assert plazma.sale_to == date(2026, 11, 30)
    assert plazma.date == date(2026, 11, 12)
    assert plazma.category_code == "11"
    # "0" in the sale column means no sale
    assert next(r for r in result.rows if r.barcode == "8601500128885").sale is None


def test_reports_missing_required_columns():
    assert parse_price_list("a;b\n1;2\n", "x").missing_columns == ["barcode", "name", "regular"]
