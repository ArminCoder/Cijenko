"""Seed the Ogrjev and Zdravlje catalogs (categories and items).

Idempotent: safe to run again. Offers (actual prices) are entered by hand in the admin.
`--demo` also adds a few example providers and prices so the compare views are not empty.
"""

from __future__ import annotations

from datetime import date
from decimal import Decimal

from django.conf import settings
from django.core.management.base import BaseCommand
from django.db import transaction

from catalog.models import Country
from listings.models import Kind, ListingCategory, ListingItem, Offer, Provider

# code, name, unit, compare_basis, base_quantity (sale unit expressed in the compare unit)
OGRJEV: dict[str, tuple[str, int, list[tuple]]] = {
    "pelet": (
        "Pelet",
        1,
        [
            ("pelet-vreca-15kg", "Pelet, vreća 15 kg", "vreća 15 kg", "tonne", "0.015"),
            ("pelet-tona", "Pelet, tona", "tona", "tonne", "1"),
        ],
    ),
    "drva": (
        "Drva za ogrjev",
        2,
        [
            ("drva-bukva-m3", "Drva bukva, m³", "m³", "m3", "1"),
            ("drva-grab-m3", "Drva grab, m³", "m³", "m3", "1"),
            ("drva-mjesano-m3", "Drva mješano, m³", "m³", "m3", "1"),
        ],
    ),
    "ugalj": (
        "Ugalj",
        3,
        [
            ("ugalj-tona", "Ugalj, tona", "tona", "tonne", "1"),
            ("ugalj-kocka-tona", "Ugalj kocka, tona", "tona", "tonne", "1"),
        ],
    ),
}

# every Zdravlje item is compared per service ("each"), base_quantity 1
ZDRAVLJE: dict[str, tuple[str, int, list[tuple[str, str]]]] = {
    "kardiologija": (
        "Kardiologija",
        1,
        [
            ("kardioloski-pregled", "Kardiološki pregled"),
            ("uzv-srca", "Ultrazvuk srca"),
            ("ekg", "EKG"),
            ("holter-ritma", "Holter ritma (24h)"),
            ("holter-pritiska", "Holter krvnog pritiska (24h)"),
        ],
    ),
    "ultrazvuk": (
        "Ultrazvuk",
        2,
        [
            ("uzv-abdomena", "Ultrazvuk abdomena"),
            ("uzv-stitne", "Ultrazvuk štitne žlijezde"),
            ("uzv-dojki", "Ultrazvuk dojki"),
            ("uzv-urotrakta", "Ultrazvuk urotrakta"),
            ("uzv-vrata", "Ultrazvuk krvnih sudova vrata"),
            ("uzv-zdjelice", "Ultrazvuk male zdjelice"),
            ("uzv-testisa", "Ultrazvuk testisa"),
        ],
    ),
    "radiologija": (
        "Radiologija",
        3,
        [
            ("rtg-pluca", "RTG pluća"),
            ("rtg-kostiju", "RTG kostiju (jedna regija)"),
            ("ct-glave", "CT glave"),
            ("ct-abdomena", "CT abdomena"),
            ("mr-glave", "MR glave"),
            ("mr-kicme", "MR kičme (jedna regija)"),
            ("mr-koljena", "MR koljena"),
            ("mamografija", "Mamografija"),
        ],
    ),
    "laboratorija": (
        "Laboratorija",
        4,
        [
            ("kks", "Kompletna krvna slika (KKS)"),
            ("glukoza", "Glukoza"),
            ("lipidogram", "Lipidni status"),
            ("jetreni-enzimi", "Jetreni enzimi (AST, ALT)"),
            ("urea-kreatinin", "Urea i kreatinin"),
            ("tsh", "TSH"),
            ("ft4", "FT4"),
            ("vitamin-d", "Vitamin D"),
            ("vitamin-b12", "Vitamin B12"),
            ("zeljezo", "Željezo"),
            ("crp", "CRP"),
            ("sedimentacija", "Sedimentacija"),
            ("urin", "Urin (opšti pregled)"),
            ("hba1c", "HbA1c"),
            ("psa", "PSA"),
            ("beta-hcg", "Beta HCG"),
        ],
    ),
    "pregledi": (
        "Specijalistički pregledi",
        5,
        [
            ("internisticki-pregled", "Internistički pregled"),
            ("ginekoloski-pregled", "Ginekološki pregled"),
            ("dermatoloski-pregled", "Dermatološki pregled"),
            ("orl-pregled", "ORL pregled"),
            ("neuroloski-pregled", "Neurološki pregled"),
            ("oftalmoloski-pregled", "Oftalmološki pregled"),
            ("uroloski-pregled", "Urološki pregled"),
            ("ortopedski-pregled", "Ortopedski pregled"),
            ("endokrinoloski-pregled", "Endokrinološki pregled"),
            ("pulmoloski-pregled", "Pulmološki pregled"),
        ],
    ),
}

# --demo: real clinics (public price lists), with the example prices from the brief
DEMO_CLINICS = [
    (
        "dr-nabil",
        "Poliklinika Dr Nabil",
        "Sarajevo",
        "https://nabil.ba/cjenovnik/",
        {"kardioloski-pregled": "100", "uzv-srca": "105", "uzv-abdomena": "65", "uzv-stitne": "50"},
    ),
    (
        "puls",
        "Poliklinika Puls",
        "Sarajevo",
        "https://internista.ba/cjenovnik-poliklinika-puls/",
        {"kardioloski-pregled": "100", "uzv-srca": "100", "uzv-abdomena": "70", "uzv-stitne": "50"},
    ),
    (
        "srce-sarajeva",
        "Poliklinika Srce Sarajeva",
        "Sarajevo",
        "https://pzusrcesarajeva.ba/cjenovnik-usluga/",
        {"kardioloski-pregled": "80", "uzv-srca": "100", "uzv-abdomena": "70", "uzv-stitne": "50"},
    ),
]

# --demo: placeholder sellers (not real businesses), prices in the brief's 360-450 KM/t range
DEMO_SELLERS = [
    (
        "demo-prodavac-1",
        "Demo prodavac 1",
        "Sarajevo",
        True,
        {"pelet-tona": "420", "pelet-vreca-15kg": "7.00", "drva-bukva-m3": "90", "ugalj-tona": "300"},
    ),
    ("demo-prodavac-2", "Demo prodavac 2", "Ilidža", True, {"pelet-tona": "399", "pelet-vreca-15kg": "6.50", "drva-bukva-m3": "95"}),
    ("demo-prodavac-3", "Demo prodavac 3", "Vogošća", False, {"pelet-tona": "440", "drva-grab-m3": "100", "ugalj-tona": "320"}),
]

DEMO_DATE = date(2026, 11, 29)


class Command(BaseCommand):
    help = "Seed the Ogrjev and Zdravlje catalogs. --demo adds example providers and prices."

    def add_arguments(self, parser):
        parser.add_argument("--demo", action="store_true", help="also add example providers and prices")

    @transaction.atomic
    def handle(self, *args, **opts):
        country = self._country()
        self._seed_ogrjev(country)
        self._seed_zdravlje(country)
        self.stdout.write(self.style.SUCCESS(f"Catalogs seeded for {country.code}."))
        if opts["demo"]:
            self._seed_demo(country)
            self.stdout.write(self.style.SUCCESS("Demo providers and prices added."))

    def _country(self) -> Country:
        code = settings.CIJENKO_LISTINGS_COUNTRY
        country, _ = Country.objects.get_or_create(
            code=code,
            defaults={"name": "Bosna i Hercegovina", "currency": "BAM", "locale": "bs-BA"},
        )
        return country

    def _seed_ogrjev(self, country: Country):
        for cat_code, (cat_name, sort, items) in OGRJEV.items():
            cat, _ = ListingCategory.objects.update_or_create(
                country=country, kind=Kind.OGRJEV, code=cat_code, defaults={"name": cat_name, "sort": sort}
            )
            for i, (code, name, unit, basis, base_qty) in enumerate(items):
                ListingItem.objects.update_or_create(
                    category=cat,
                    code=code,
                    defaults={"name": name, "unit": unit, "compare_basis": basis, "base_quantity": Decimal(base_qty), "sort": i},
                )

    def _seed_zdravlje(self, country: Country):
        for cat_code, (cat_name, sort, items) in ZDRAVLJE.items():
            cat, _ = ListingCategory.objects.update_or_create(
                country=country, kind=Kind.ZDRAVLJE, code=cat_code, defaults={"name": cat_name, "sort": sort}
            )
            for i, (code, name) in enumerate(items):
                ListingItem.objects.update_or_create(
                    category=cat,
                    code=code,
                    defaults={"name": name, "unit": "pregled", "compare_basis": "each", "base_quantity": Decimal("1"), "sort": i},
                )

    def _item(self, country: Country, kind: str, code: str) -> ListingItem:
        return ListingItem.objects.get(category__country=country, category__kind=kind, code=code)

    def _seed_demo(self, country: Country):
        for slug, name, city, url, prices in DEMO_CLINICS:
            provider, _ = Provider.objects.update_or_create(
                country=country,
                kind=Kind.ZDRAVLJE,
                slug=slug,
                defaults={"name": name, "city": city, "website": url, "price_list_url": url, "active": True},
            )
            provider.offers.all().delete()
            for code, price in prices.items():
                Offer.objects.create(
                    item=self._item(country, Kind.ZDRAVLJE, code),
                    provider=provider,
                    price=Decimal(price),
                    date_seen=DEMO_DATE,
                    source_type=Offer.Source.CLINIC_SITE,
                    source_url=url,
                    status=Offer.Status.PUBLISHED,
                )
        for slug, name, city, delivery, prices in DEMO_SELLERS:
            provider, _ = Provider.objects.update_or_create(
                country=country,
                kind=Kind.OGRJEV,
                slug=slug,
                defaults={"name": name, "city": city, "delivery": delivery, "active": True},
            )
            provider.offers.all().delete()
            for code, price in prices.items():
                Offer.objects.create(
                    item=self._item(country, Kind.OGRJEV, code),
                    provider=provider,
                    price=Decimal(price),
                    date_seen=DEMO_DATE,
                    source_type=Offer.Source.SELLER_SITE,
                    note="demo podaci",
                    status=Offer.Status.PUBLISHED,
                )
