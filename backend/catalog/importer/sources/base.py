"""What a country's price source must provide. BiH gets its own module next to rs_data_gov.py."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass, field
from pathlib import Path


@dataclass(frozen=True)
class ChainSource:
    slug: str
    name: str
    # where this chain's price list lives at the source (a dataset id, a URL...)
    source_ref: str


@dataclass(frozen=True)
class CountrySource:
    code: str
    name: str
    currency: str
    locale: str
    source_name: str
    source_url: str
    licence: str
    exclude_categories: list[str]
    chains: list[ChainSource]
    # downloads one chain's newest price list
    fetch: Callable[[ChainSource], bytes]
    # optional: lists price lists at the source that are not configured yet
    discover: Callable[[], list[tuple[str, str, float]]] | None = None
    # sample files named <slug>.csv, for tests and offline work
    fixtures_dir: Path | None = None
    extra: dict = field(default_factory=dict)

    def fetch_fixture(self, chain: ChainSource) -> bytes | None:
        if not self.fixtures_dir:
            return None
        p = self.fixtures_dir / f"{chain.slug}.csv"
        return p.read_bytes() if p.exists() else None
