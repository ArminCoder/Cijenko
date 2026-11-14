"""Serbia: retailers with yearly revenue over 3 billion RSD publish machine-readable
price lists (Pravilnik, Sl. glasnik RS 76/2026, from 1 Sep 2026). Each chain has a
dataset on data.gov.rs; we ask the portal API for the dataset's newest CSV, so changed
file URLs do not break the import.

Food and drugstore chains only. `manage.py import_prices --discover` lists price
datasets on the portal that are not in CHAINS yet.
"""

from __future__ import annotations

import time
from pathlib import Path

import httpx

from .base import ChainSource, CountrySource

API = "https://data.gov.rs/api/1"
USER_AGENT = "cijenko-importer (+https://github.com/ArminCoder/Cijenko)"

CHAINS = [
    ("maxi", "Maxi", "68f203a18b8ba3a1d826fa77"),
    ("idea", "Idea", "68f61c62dc53a8c8410427f1"),
    ("lidl", "Lidl", "68f61917f9daecc02d803b84"),
    ("univerexport", "Univerexport", "6a995df0dd81fa516823b4d2"),
    ("aroma", "Aroma / City", "68f64811016706e99b09ebaa"),
    ("gomex", "Gomex", "68f76ce9f9a700f329626af1"),
    ("persu", "PerSu", "68f0bd4bc3bf9b275a23b63d"),
    ("supervero", "Super Vero", "68f0d59ff413b4011f0f9e12"),
    ("metro", "Metro", "6a96d3a0338fe94f9cc9a03f"),
    ("plus", "Plus Cash & Carry", "68f60e5795661d480090fcc7"),
    ("aman", "Aman", "68f5fbaf18e768ba3e8ccc41"),
    ("dm", "dm", "6a9582c4651dee3015336a5c"),
    ("ric", "RIČ", "6a95ed3adf0d645f96b6f3de"),
    ("trlic", "Trlić", "6a966879df96e5f1eddf8d08"),
    ("trnava", "Trnava", "6a966df9df96e5f1eddf8d0a"),
    ("eurosam", "Euro Ša M", "6a96d0735e7226a81822c10a"),
    ("medius", "Medius", "68f1e9c9bf0b963346b3ec67"),
    ("fortuna", "Fortuna", "68f0d21516cc6e3ab2f67feb"),
    ("transkom", "Transkom 94", "6ab64f4f3de7520f1f4b65a0"),
    ("mikromarket", "Mikromarket", "6a91479eb4a953ef65792ebb"),
    ("qvattro", "Qvattro", "68f8cbfd1d835c729727825d"),
    ("europrom", "Europrom", "68f0ba5a5bd9994ca7303f3a"),
    ("dima", "Dima", "6a95aa4568bb7d8ad44b1e7d"),
    ("primanova", "Prima Nova", "68f1494cd6490c4b117147a8"),
    ("sumadija", "Šumadija market", "68f5e4299d6fcc3cc9908790"),
    ("sentapromet", "Senta-promet", "68f0dc6db3f7fb17ff95ca18"),
    ("luki", "Luki komerc", "6a91d391dfc7b0e00c8ba69c"),
    ("podunavlje", "Podunavlje", "68f10c2ce1b40f83414f6189"),
    ("vum", "Vum", "68f0cb4c473fd5be39741c8a"),
    ("tekijanka", "Tekijanka", "68f5d1099d6fcc3cc990878f"),
    ("zam", "ZAM", "6a95786c969fd18a398df81b"),
    ("cutura", "Čutura plus", "6a95778e969fd18a398df81a"),
    ("morava", "Morava", "6a95a581ae8e3148428344fa"),
    ("soulfood", "Soulfood", "6a96d3b8dae37c041253526c"),
]


def _get(url: str, tries: int = 3, timeout: float = 120.0) -> httpx.Response:
    last: Exception | None = None
    for i in range(tries):
        try:
            r = httpx.get(url, timeout=timeout, follow_redirects=True, headers={"user-agent": USER_AGENT})
            r.raise_for_status()
            return r
        except httpx.HTTPError as e:
            last = e
            time.sleep(2 * (i + 1))
    raise RuntimeError(f"GET {url} failed: {last}")


def _is_csv(res: dict) -> bool:
    return "csv" in (res.get("format") or "").lower() or res.get("url", "").lower().split("?")[0].endswith(".csv")


def resolve_csv_url(dataset_id: str) -> str:
    """The dataset's main CSV: biggest file, newest on a tie."""
    ds = _get(f"{API}/datasets/{dataset_id}/").json()
    csvs = [r for r in ds.get("resources", []) if _is_csv(r)]
    if not csvs:
        raise RuntimeError(f"dataset {dataset_id} has no CSV resource")
    csvs.sort(key=lambda r: (r.get("filesize") or 0, r.get("last_modified") or ""), reverse=True)
    return csvs[0]["url"]


def fetch(chain: ChainSource) -> bytes:
    return _get(resolve_csv_url(chain.source_ref)).content


def discover() -> list[tuple[str, str, float]]:
    """(dataset id, publisher, size in MB) for price-list datasets on the portal."""
    out: dict[str, tuple[str, str, float]] = {}
    for q in ("cenovnici proizvoda prema pravilniku", "cenovnik", "ценовници"):
        for page in range(1, 11):
            body = _get(f"{API}/datasets/?q={q}&page_size=100&page={page}").json()
            for ds in body["data"]:
                csvs = sorted((r for r in ds.get("resources", []) if _is_csv(r)), key=lambda r: r.get("filesize") or 0, reverse=True)
                if csvs:
                    org = (ds.get("organization") or {}).get("name") or ds["title"]
                    out[ds["id"]] = (ds["id"], org, round((csvs[0].get("filesize") or 0) / 1e6, 1))
            if not body.get("next_page"):
                break
    return sorted(out.values(), key=lambda d: -d[2])


SOURCE = CountrySource(
    code="rs",
    name="Srbija",
    currency="RSD",
    locale="sr-Latn-RS",
    source_name="Portal otvorenih podataka (data.gov.rs)",
    source_url="https://data.gov.rs/sr/datasets/?q=Cenovnici",
    licence="Licenca otvorenih podataka Republike Srbije",
    # category names as defined by the rulebook; left out of the catalog
    exclude_categories=["Alkoholna pića", "Duvan i duvanski proizvodi"],
    chains=[ChainSource(slug, name, ref) for slug, name, ref in CHAINS],
    fetch=fetch,
    discover=discover,
    fixtures_dir=Path(__file__).resolve().parents[4] / "fixtures" / "rs",
)
