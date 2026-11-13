# Cijenko

Grocery price comparison built on official, machine-readable retailer price lists.
Search a product or scan its barcode and see what it costs in every chain today,
whether it is on sale, how its price moved, and where your whole basket is cheapest.

**Live demo:** https://armincoder.github.io/cijenko/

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

## How it works

```
data.gov.rs API ──► importer (Node, TypeScript) ──► static JSON ──► React app (GitHub Pages)
   34 chains          parse · normalise · match        meta / index / deals / shards
                      by barcode · build deals
         ▲                                                        │
         └──────────── GitHub Actions, every day at 05:17 ◄────────┘
```

- **No server, no database.** A scheduled GitHub Action downloads every chain's newest price
  list, builds the catalog and deploys it. Hosting is free and traffic spikes are just static file requests.
- **Importer** (`importer/`): resolves each chain's newest CSV through the portal API, so file
  URL changes do not break it. The parser finds columns by name (Latin or Cyrillic headers,
  different dashes and column orders), handles UTF-8 and Windows-1250, both decimal styles,
  several date formats, store formats inside one chain, and broken barcodes. One chain failing
  never stops the import.
- **Data contract** (`shared/catalog.ts`): typed JSON shared by importer and app. The product
  details are sharded by barcode, so a product page loads one small file.
- **App** (`src/`): React 19, React Router, TypeScript, Vite. No UI or chart library; the price
  chart is hand-drawn SVG. All UI text lives in `src/i18n.ts`.

## Run it

```bash
npm install
npm run import:fixtures   # offline sample: 12 real products from 3 chains
npm run dev
```

`npm run import` downloads the full live data (about 200 MB, a few minutes).
`npm run import -- --discover` lists price datasets on the portal that are not configured yet.

```bash
npm test          # parser, matching, deals, basket and search
npm run lint
npm run build
```

## Roadmap

- [x] Web app with daily data refresh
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
