# Cijenko

Grocery price comparison built on official, machine-readable retailer price lists.
Search a product or scan its barcode and see what it costs in every chain today,
whether it is on sale, how its price moved, and where your whole basket is cheapest.

**Live demo:** https://armincoder.github.io/Cijenko/

The demo uses Serbia's open price data, where large retailers must publish their full
price lists since 1 September 2026. The app is built for Bosnia and Herzegovina, which
is preparing the same kind of data; switching country means adding one importer config,
not changing the app.

## What it does

- **Same barcode, every chain.** Products are matched by EAN, so a price comparison
  never mixes up pack sizes or similar-looking products.
- **Real shelf prices, not just flyers.** Regular price, running sale and sale end date
  per chain, straight from the retailers' own published lists.
- **Biggest gaps and biggest sales** across chains, updated every morning.
- **Price history** from the monthly snapshots retailers have to keep.
- **Basket planner:** cheapest single store for the whole list, and the cheapest way to
  split it across stores.
- **Barcode scanner** in the browser where supported (Chrome on Android), manual entry elsewhere.
- Installable as a PWA, works in light and dark mode.

## Repository

```
backend/            Django + DRF + PostgreSQL: daily price import, history, API, admin
packages/core/      shared TypeScript for web and apps: types, basket, search, formatting,
                    design tokens, UI text, free and premium limits
apps/web/           website (Next.js) on the API: search, product pages for Google, basket
apps/web-legacy/    first web app (Vite, static JSON on GitHub Pages), the live demo until apps/web is deployed
fixtures/           real sample price lists used by the tests on both sides
```

Coming next: `apps/mobile` (Expo) on the same API and shared core.

- **Importer** (`backend/catalog/importer/`): asks the open data portal API for each chain's
  newest CSV, finds columns by name (Latin or Cyrillic headers, any column order), handles
  UTF-8 and Windows-1250, both decimal styles, store formats inside one chain and broken
  barcodes. One chain failing never stops the import; most chains failing keeps yesterday's data.
- **Price history** is stored only when a price changes, plus the chains' monthly snapshots.
- **API** (`/api/v1/`): config, meta, search, product, deals, basket plan; sign-in and the user's
  lists, alerts and favourite stores. See `backend/README.md`.
- **Sign-in** without passwords: a 6-digit code by email (hashed, 10 minutes, 5 tries) or Google.
  The website keeps tokens in httpOnly cookies behind its own server; the apps use bearer tokens.
- **Shared core** keeps web and apps on the same rules: the basket planner, search, price
  formatting and the free/premium limits exist once.

## Run it

```bash
# backend
cd backend && python3 -m venv .venv && . .venv/bin/activate
pip install -r requirements-dev.txt
python manage.py migrate && python manage.py import_prices --fixtures
python manage.py runserver

# website (from the repo root, with the backend running on :8000)
npm install
cp apps/web/.env.example apps/web/.env.local
npm run dev:web             # http://localhost:3000

# tests
npm test                    # shared core and legacy importer
npm run e2e                 # browser tests: starts the API on sample data, builds and tests the site
```

## Roadmap

- [x] Web app with daily data refresh
- [x] Shared core package for web and apps
- [x] Django backend: import with price history, public API, admin
- [x] Next.js web app on the new API, with browser tests on desktop and phone
- [x] Accounts (email code or Google), shopping lists, favourite stores and price-drop emails, with free plan limits
- [ ] Android and iOS apps (Expo / React Native) reading the same JSON
- [ ] Price drop alerts for saved products
- [ ] Store locations and opening hours
- [ ] Bosnia and Herzegovina importer as soon as retailers' price data is published

## Data

Prices come from the retailers' official price lists on the
[Serbian open data portal](https://data.gov.rs/sr/datasets/?q=Cenovnici), published under the
Rulebook on publishing price lists (Sl. glasnik RS 76/2026) and the Open Data Licence of the
Republic of Serbia. Prices are informational; the price at the till is the one that applies.
Cijenko is not affiliated with any retailer.

---

© 2026 Armin Balija. All rights reserved. The source is public for review; please ask before reusing it.
