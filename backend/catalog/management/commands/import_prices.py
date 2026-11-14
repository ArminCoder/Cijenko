from datetime import date

from django.core.management.base import BaseCommand, CommandError

from catalog.importer.run import run_import
from catalog.importer.sources import SOURCES
from catalog.models import ImportRun


class Command(BaseCommand):
    help = "Download every chain's newest price list and update prices and history. Runs daily from cron."

    def add_arguments(self, parser):
        parser.add_argument("--country", default="rs", choices=sorted(SOURCES))
        parser.add_argument("--fixtures", action="store_true", help="use the sample files in fixtures/ instead of downloading")
        parser.add_argument("--today", type=date.fromisoformat, help="pretend it is this day (YYYY-MM-DD), decides which sales are running")
        parser.add_argument("--discover", action="store_true", help="list price lists at the source that are not configured yet")

    def handle(self, *args, country, fixtures, today, discover, **opts):
        src = SOURCES[country]
        if discover:
            if not src.discover:
                raise CommandError(f"{country} has no discovery")
            known = {c.source_ref for c in src.chains}
            for ref, org, mb in src.discover():
                self.stdout.write(f"{'  ' if ref in known else '+ '}{ref}  {mb:6.1f} MB  {org}")
            self.stdout.write("\n+ = not configured yet, check if it is a food or drugstore chain")
            return

        self.stdout.write(f"Importing {len(src.chains)} chains ({src.name}){' from fixtures' if fixtures else ''}")
        run = run_import(country, use_fixtures=fixtures, today=today, log=self.stdout.write)
        if run.status == ImportRun.Status.FAILED:
            raise CommandError("Import failed, previous prices kept")
