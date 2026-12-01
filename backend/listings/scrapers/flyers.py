"""Discover grocery chains' current promo catalogs (flyers) from index pages.

BiH grocers publish promo catalogs, mostly as PDFs, and expose no per-item web
prices. This finds the catalog *links* on each chain's index page and guesses a
title from the file name. New links become Flyer rows a human tidies in admin
(title, dates, region); existing rows are left alone so edits survive re-runs.
It never touches per-item prices or barcodes.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from urllib.parse import unquote

from .base import get


@dataclass(frozen=True)
class FlyerLink:
    retailer: str
    title: str
    url: str
    source_url: str
    region: str = ""


@dataclass(frozen=True)
class RetailerSite:
    retailer: str
    index_url: str
    link_re: str  # matches the flyer URLs on the index page
    region: str = ""


# Chains whose index page exposes catalog links in static HTML. Chains that only
# render via JS (e.g. Bingo) are added by hand in the admin instead.
SITES: list[RetailerSite] = [
    RetailerSite("Konzum", "https://konzum.co.ba/katalozi", r'https://static\.konzum\.co\.ba/[^"\s\\]+\.pdf'),
    RetailerSite("Hoše", "https://hose.ba/akcije/", r'https://hose\.ba/wp-content/uploads/[^"\s\\]+\.pdf'),
]


def title_from_url(url: str) -> str:
    """A readable-ish title from a flyer file name (no metadata is available)."""
    name = unquote(url.rsplit("/", 1)[-1])
    name = re.sub(r"\.pdf$", "", name, flags=re.IGNORECASE)
    name = re.sub(r"^\d{6,}[_\-]*", "", name)  # strip a leading timestamp id
    name = re.sub(r"[_]+", " ", name).strip(" -")
    return name or "Katalog"


def discover(sites: list[RetailerSite] | None = None) -> list[FlyerLink]:
    """Fetch each index page and return the flyer links found, de-duplicated."""
    found: list[FlyerLink] = []
    seen: set[str] = set()
    for site in sites or SITES:
        try:
            html = get(site.index_url)
        except Exception:  # noqa: BLE001 - one dead site must not stop the rest
            continue
        for url in re.findall(site.link_re, html):
            if url in seen:
                continue
            seen.add(url)
            found.append(
                FlyerLink(
                    retailer=site.retailer,
                    title=title_from_url(url),
                    url=url,
                    source_url=site.index_url,
                    region=site.region,
                )
            )
    return found
