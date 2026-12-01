"""The pages to scrape, as a plain list you can edit by hand.

Add one `Target` per page you want a price from. Only pages that expose a
schema.org `Product` price as JSON-LD work with the built-in source; confirm a
site does before adding it (view-source, search for `application/ld+json`).

Example:
    Target(
        kind="ogrjev",
        item_code="pelet-tona",          # must match a ListingItem.code
        provider_name="Primjer d.o.o.",
        url="https://primjer.ba/pelet",
        city="Sarajevo",
        match="pelet",                    # optional: name must contain this
    )

Then:  python manage.py scrape_listings --dry-run     # preview
       python manage.py scrape_listings               # create pending offers
and approve them in /admin (Ponude -> Objavi izabrane cijene).
"""

from __future__ import annotations

from .jsonld import JsonLdSource, Target

# Empty by default: add real seller/clinic pages here. An empty list is a no-op.
TARGETS: list[Target] = []


def build_sources():
    """The sources the scrape_listings command runs."""
    return [JsonLdSource(TARGETS)]
