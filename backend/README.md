# Cijenko backend

Django 5 + Django REST Framework + PostgreSQL. Stores every chain's prices and
their history, and serves the API for the web and the apps.

## Run it locally

```bash
cd backend
python3 -m venv .venv && . .venv/bin/activate
pip install -r requirements-dev.txt
python manage.py migrate
python manage.py import_prices --fixtures   # 12 real products, 3 chains, offline
python manage.py createsuperuser            # for /admin
python manage.py runserver                  # http://localhost:8000/api/v1/rs/meta
```

SQLite is used unless `DATABASE_URL` is set. Production uses PostgreSQL.

## Daily import

```bash
python manage.py import_prices --country rs              # download all configured chains
python manage.py import_prices --country rs --discover   # price lists on the portal not configured yet
```

- Columns are found by name (Latin or Cyrillic headers), files can be UTF-8 or Windows-1250.
- One chain failing never stops the import. If most chains fail, the run is marked failed
  and yesterday's prices stay. Every run is listed in admin under Import runs.
- History: a row is stored only when a chain's price changes, plus the chains' own monthly
  snapshots. That is what Cijenko Pro sells later.
- A new country is one module in `catalog/importer/sources/` (see `base.py`).

## API (`/api/v1/`)

| Endpoint                                                 | Purpose                                                                    |
| -------------------------------------------------------- | -------------------------------------------------------------------------- |
| `GET config`                                             | Which country the web and apps should show                                 |
| `GET {country}/meta`                                     | Currency, chains with price list dates, categories, last update            |
| `GET {country}/search?q=&cat=&sale=1&min_chains=2&page=` | Search; every word must match name, brand or barcode                       |
| `GET {country}/products/{barcode}`                       | Prices per chain (cheapest first) and price history (free plan: 30 days)   |
| `GET {country}/deals`                                    | Biggest gaps between chains, biggest sales                                 |
| `POST {country}/basket/plan`                             | `{"items":[{"barcode","qty"}]}` → cheapest single store and cheapest split |

## Tests

```bash
python -m pytest        # 30 tests: parser, import, history, API
ruff check . && ruff format --check .
```

## Server

`deploy/` has the systemd unit, nginx site, crontab and an example environment file for
the DigitalOcean droplet.
