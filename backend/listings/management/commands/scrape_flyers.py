"""Discover grocery chains' current catalogs and record them as Flyers.

Finds the catalog links on each chain's index page (listings/scrapers/flyers.py)
and creates a Flyer per new link, active, with a title guessed from the file
name. Existing flyers are left untouched so admin edits survive. Tidy the title,
dates and region in /admin. Safe to run daily.
"""

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from catalog.models import Country
from listings.models import Flyer
from listings.scrapers.flyers import discover


class Command(BaseCommand):
    help = "Discover grocery chains' current catalogs into Flyer rows for the Akcije hub."

    def add_arguments(self, parser):
        parser.add_argument("--country", default=None, help="Listings country (default: CIJENKO_LISTINGS_COUNTRY)")
        parser.add_argument("--dry-run", action="store_true", help="Report what would be added; write nothing")

    def handle(self, *args, **opts):
        code = opts["country"] or settings.CIJENKO_LISTINGS_COUNTRY
        try:
            country = Country.objects.get(code=code)
        except Country.DoesNotExist:
            raise CommandError(f"Country {code!r} not found. Run `seed_listings` first.") from None

        created = existing = 0
        for link in discover():
            if opts["dry_run"]:
                self.stdout.write(f"[dry] {link.retailer}: {link.title} -> {link.url}")
                created += 1
                continue
            _, is_new = Flyer.objects.get_or_create(
                country=country,
                retailer=link.retailer,
                url=link.url,
                defaults=dict(title=link.title, region=link.region, source_url=link.source_url, active=True),
            )
            created += int(is_new)
            existing += int(not is_new)

        if opts["dry_run"]:
            self.stdout.write(self.style.SUCCESS(f"would add {created}"))
        else:
            self.stdout.write(self.style.SUCCESS(f"new {created}, already known {existing}"))
