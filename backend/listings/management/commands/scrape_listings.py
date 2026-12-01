"""Scrape configured seller/clinic pages into pending Offers for moderation.

Reads the targets in listings/scrapers/targets.py, fetches each page, and
records any price it finds as a `pending` Offer. Nothing is published: a human
approves offers in the admin. Safe to run on a schedule.
"""

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from catalog.models import Country
from listings.scrapers import build_sources, ingest


class Command(BaseCommand):
    help = "Scrape configured seller/clinic pages into pending Offers for moderation."

    def add_arguments(self, parser):
        parser.add_argument("--country", default=None, help="Listings country code (default: CIJENKO_LISTINGS_COUNTRY)")
        parser.add_argument("--dry-run", action="store_true", help="Report what would be imported; write nothing")

    def handle(self, *args, **opts):
        code = opts["country"] or settings.CIJENKO_LISTINGS_COUNTRY
        try:
            country = Country.objects.get(code=code)
        except Country.DoesNotExist:
            raise CommandError(f"Country {code!r} not found. Run `seed_listings` first.") from None

        created = updated = skipped = 0
        for source in build_sources():
            offers = list(source.fetch())
            c, u, s = ingest(country, offers, dry_run=opts["dry_run"])
            created, updated, skipped = created + c, updated + u, skipped + s
            self.stdout.write(f"{source.name}: fetched {len(offers)} offer(s)")

        if opts["dry_run"]:
            self.stdout.write(self.style.SUCCESS(f"would import {created}, skipped {skipped} (no matching item)"))
        else:
            self.stdout.write(self.style.SUCCESS(f"created {created}, updated {updated}, skipped {skipped} (no matching item)"))
