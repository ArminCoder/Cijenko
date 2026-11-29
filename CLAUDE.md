# Cijenko: brief for the coding agent

Read this whole file before you change anything. It explains what Cijenko is, what is
already built, where every file is, how to run and test it, and what to build next.

## 1. What Cijenko is

A grocery price comparison app for Bosnia and Herzegovina (and the region). It compares
the shelf price of the same product (matched by barcode) across supermarket chains, using
official price lists that retailers must publish. BiH has no such public data yet, so the
working demo uses Serbia's open data (data.gov.rs, 34 chains). On the day BiH data becomes
public, we add a BiH importer and switch the country on the server.

Business model: free for shoppers; light ads; Premium at 3,99 KM a month or 29,99 KM a year
(price alerts without limit, full price history, unlimited lists, no ads); later a paid
"Cijenko Pro" dashboard for brands and retailers.

Free plan limits (enforced by the backend, mirrored in `packages/core/src/limits.ts`):
1 shopping list, 3 price alerts, 2 favourite stores, 30 days of price history.

## 2. Where things are

The owner is Armin (GitHub: ArminCoder). The code lives in one git repository.

| What | Where |
| --- | --- |
| The project folder | Wherever Armin unzipped `Cijenko.zip` (suggested: `~/Projects/Sites/Cijenko`). It is the complete repo including the `.git` folder with full history. Start the session inside this folder. |
| GitHub repo | https://github.com/ArminCoder/Cijenko (may still be empty or behind, see step 3.1) |
| Same repo as a git bundle (backup) | `~/Downloads/cijenko.bundle`. Armin downloaded several versions; macOS names later ones `cijenko (1).bundle`, `cijenko (2).bundle` and so on. Use the newest file. |
| Old first version (ignore) | `~/Downloads/cijenko.zip` |
| Screenshots (reference only) | `~/Downloads/cijenko-*.png` |

The newest commit should be `f1d8a1e Accounts, shopping lists, favourite stores and price alerts`.
The full history (oldest first):

1. `171b607` first web app (Vite) with the TypeScript importer
2. `95e1c2a` relative base path, links to ArminCoder/Cijenko
3. `039d493` monorepo with the shared core package (milestone 1)
4. `081d352` Django backend: import, price history, public API (milestone 2)
5. `0913fcb` Next.js website on the API (milestone 3)
6. `f1d8a1e` accounts, lists, favourite stores, price alerts (milestone 4)

Planning documents (Claude Docs, open in Armin's browser):

- Coding plan with milestone checkboxes: https://claude.ai/artifact/HLGpaVDCr7oj4cskbRZWZt
- Product and design plan: https://claude.ai/artifact/U2xKgmyh1jyBZfmzA4N8kc
- Business model: https://claude.ai/artifact/EDEV5gT7JUZ1CM2jrPhKQp
- Screen designs (phone and web): https://claude.ai/artifact/6f2wiuvAqzV65W1DCCJTZP

## 3. Getting the code ready

### 3.1 Restore the repo

If Armin unzipped `Cijenko.zip`, the folder is already a complete git repo. Check it with
`git log --oneline -1` inside it (expect `f1d8a1e`), set the remote if needed
(`git remote set-url origin https://github.com/ArminCoder/Cijenko.git`, or `git remote add origin ...`
when there is none) and push with Armin's OK. Otherwise, first check what is already there:

```bash
git -C ~/Projects/Sites/Cijenko log --oneline -1
```

- Shows `f1d8a1e`: the local copy is current. Skip to the push check below.
- Shows an older commit: `cd ~/Projects/Sites/Cijenko && git pull ~/Downloads/<newest>.bundle main`
- Folder does not exist:
  ```bash
  cd ~/Projects/Sites && git clone ~/Downloads/<newest>.bundle Cijenko && cd Cijenko
  git remote set-url origin https://github.com/ArminCoder/Cijenko.git
  ```

Then make sure GitHub has it: `git push -u origin main` (Armin's own credentials).

The bundle is Armin's own repository, not a third-party repo, so restoring it is fine.

### 3.2 Security rule from Armin (important)

Armin does not want packages installed or repos cloned without his say, because that is a
common way to get hacked. Before running `npm ci` or `pip install`, tell him exactly what
will be installed (it is only what the project already lists in `package-lock.json`,
`backend/requirements.txt` and `backend/requirements-dev.txt`) and wait for his OK. Never add
a new dependency without asking first and explaining why it is needed. Never install global
CLIs or clone other repositories.

### 3.3 Run it locally

Backend (Python 3.12+, Django 5.2):

```bash
cd backend
python3 -m venv .venv && . .venv/bin/activate
pip install -r requirements-dev.txt          # ask Armin first
python manage.py migrate
python manage.py import_prices --fixtures    # 12 real products, 3 chains, no network needed
python manage.py createsuperuser             # for /admin
python manage.py runserver                   # http://localhost:8000/api/v1/rs/meta
```

SQLite is used unless `DATABASE_URL` is set. Production is PostgreSQL. Sign-in codes are
printed in the runserver console in development.

Website (Node 22, from the repo root):

```bash
npm ci                                       # ask Armin first
cp apps/web/.env.example apps/web/.env.local
npm run dev:web                              # http://localhost:3000, needs the backend on :8000
```

### 3.4 Tests (all must pass before every commit)

```bash
# backend: 54 tests (parser, import, history, API, sign-in, lists, alerts, emails)
cd backend && . .venv/bin/activate && python -m pytest && ruff check . && ruff format --check .

# frontend, from the repo root
npm test               # shared core (13) and legacy importer (18)
npm run typecheck
npm run lint
npm run format:check   # prettier
npm run e2e            # 21 Playwright tests on desktop and phone; starts its own API and site
```

`npm run e2e` needs a Playwright Chromium. If none is installed, ask Armin before running
`npx playwright install chromium`.

GitHub Actions (`.github/workflows/ci.yml`) runs all of this on every push, with the backend
tests on PostgreSQL. `deploy.yml` still builds the old Vite demo to GitHub Pages every morning.

## 4. Repository layout

```
Cijenko/
  backend/                      Django + Django REST Framework
    cijenko/settings.py         all settings from environment variables
    catalog/                    countries, chains, products, prices, history, import, public API
      importer/parse.py         reads price list CSVs (columns found by name, Latin/Cyrillic, UTF-8/cp1250)
      importer/aggregate.py     one entry per barcode, names, sales, deals
      importer/run.py           daily import into the database; history only when a price changes
      importer/sources/         one module per country; rs_data_gov.py now, BiH later (see base.py)
      management/commands/import_prices.py
    accounts/                   email-login user, 6-digit email codes, Google sign-in, JWT, limits.py
    lists/                      shopping lists
    alerts/                     price alerts + management/commands/send_price_alerts.py
    deploy/                     systemd units, nginx sites, crontab, env.example for the server
    conftest.py                 shared test fixtures (sample data import, users, clients)
  packages/core/src/            shared TypeScript for web AND the future apps
    api.ts                      typed public API client, productSlug / barcodeFromSlug
    account.ts                  typed sign-in, lists, alerts, favourites client; AccountError.limitReached
    basket.ts                   basket planner (cheapest store, cheapest split)
    search.ts, format.ts        search folding, money and date formatting
    tokens.ts                   design colours, fonts, sizes (light and dark)
    i18n.ts                     ALL user-facing text (Bosnian, ijekavica)
    limits.ts                   free/premium limits and premium prices
  apps/web/                     Next.js 16 App Router website
    app/                        pages: /, /trazi, /kategorija/[code], /proizvod/[slug], /korpa,
                                /trgovine, /skener, /premium, /o-projektu, /prijava, /profil, /liste/[id]
    app/api/                    server routes: sign-in, logout, /api/me/* proxy to Django
    lib/session.ts              tokens in httpOnly cookies, refresh on 401
    lib/account.ts, lib/basket.ts   browser-side user and basket stores
    components/                 UI components
    e2e/                        Playwright tests; e2e/mail.ts reads sign-in codes from files
  apps/web-legacy/              first Vite app + TypeScript importer (live demo on GitHub Pages)
  fixtures/rs/                  real sample price lists used by tests on both sides
```

### API summary (`/api/v1/`)

Public: `config`, `{country}/meta`, `{country}/search`, `{country}/products/{barcode}`,
`{country}/deals`, `{country}/sitemap`, `POST {country}/basket/plan` (optional `chains`).

Account: `auth/email/start`, `auth/email/verify`, `auth/google`, `auth/refresh`,
`auth/logout`, `me` (GET, DELETE), `me/favourites` (PUT), `me/lists...`, `me/alerts...`.
A plan limit returns `403 {"code": "limit_reached", "limit": "...", "max": N}`.

`GET config` returns the country to show. Web and apps read it, so switching to BiH is a
server setting (`CIJENKO_DEFAULT_COUNTRY`), not a new app release.

## 5. Status of the milestones

| # | Milestone | Status |
| --- | --- | --- |
| 1 | Monorepo and shared core | Done |
| 2 | Django backend with import and API | Done, except deploying to the server |
| 3 | Next.js website | Done, except replacing the GitHub Pages demo (needs the server and a domain) |
| 4 | Accounts, lists, alerts | Done. Real email and Google sign-in need server settings. |
| 5 | Android and iPhone apps (Expo) | Not started. Next. |
| 6 | Premium (RevenueCat, trial, ads) | Not started |
| 7 | Cijenko Pro for brands and retailers | Not started |
| 8 | BiH launch | Waiting for BiH price data |

Never verified yet: the full Serbian download (`python manage.py import_prices --country rs`
without `--fixtures`). Earlier sessions could not reach data.gov.rs. Run it once early and fix
any chain that fails to parse; the import reports each chain separately.

## 6. What to build next: milestone 5, the mobile app

Goal: one Expo (React Native) app for Android and iPhone, using `packages/core` and the
existing Django API. Follow the phone designs (link in section 2).

Before you start, ask Armin to confirm the new dependencies (Expo SDK, expo-router,
expo-camera, expo-secure-store, expo-notifications). Do not install them without his OK.

1. **Create `apps/mobile`** as an npm workspace with Expo and expo-router. Configure Metro so
   it resolves `@cijenko/core` from `packages/core` (TypeScript source, `.ts` imports).
2. **Five tabs** like the designs and the website's phone tab bar: Početna, Traži, Skener,
   Korpa, Profil. Plus Product and Premium screens.
3. **Use the shared core for everything that is not a view:** `createApi` for public data,
   `createAccountApi` with `getToken` for the signed-in user, `planBasket`, `moneyFormatter`,
   `t` for all text, `tokens` for colours and sizes, `limits` for plan rules.
   Do not copy logic or text into the app.
4. **Country:** read `GET /api/v1/config` on start; never hard-code `rs`.
5. **Scanner:** `expo-camera` barcode scanning (EAN-13, EAN-8, UPC). Open the product screen
   for the scanned barcode; show "not found" with a search box when the API returns 404.
6. **Sign-in:** email code flow (`auth/email/start` and `auth/email/verify`). Store the
   access and refresh tokens in `expo-secure-store`; refresh on 401 with `auth/refresh`;
   `auth/logout` on sign-out. Google and Apple sign-in come later.
7. **Offline:** keep the basket on the phone (same shape as the web's `StoredItem`), and
   cache the last search results and product pages, so the app is usable with weak signal in
   a shop.
8. **Push alerts:** add a backend model `PushDevice` (user, Expo push token, platform) with
   `POST/DELETE me/devices`, and make `send_price_alerts` also send Expo push messages next
   to the email. Add backend tests for both.
9. **Limits:** when `AccountError.limitReached` is set, show the premium offer (the Premium
   screen shows 3,99 KM and 29,99 KM and "coming soon"; no purchases yet).
10. **Tests:** unit tests for any app-only logic, and keep all existing tests passing.

Then, with Armin: EAS Build, Google Play closed testing (12 testers for 14 days for a new
personal account), TestFlight on iPhone, and app versions held for manual release. Armin opens
the Apple (99 USD a year) and Google (25 USD once) accounts when he is ready.

## 7. The other open task: putting it live on Armin's server

Armin's DigitalOcean droplet is called `web-main` (nginx and systemd, it already runs his
Dutyboard app). Files for this are in `backend/deploy/`. Steps: PostgreSQL database and user,
`/etc/cijenko/backend.env` from `env.example`, gunicorn service `cijenko-api`, Next.js
standalone service `cijenko-web`, nginx sites with Let's Encrypt, crontab (import 05:17,
alerts 05:45, backup 03:00). Open questions for Armin: the domain, the email service and
sender address, the Google client id, and whether the droplet has enough memory.
Anything on the server needs Armin's approval and his SSH access.

## 8. Rules for working on this repo

- All user-facing text goes in `packages/core/src/i18n.ts` (Bosnian, ijekavica). Plain,
  short words. Avoid em dashes in UI text.
- Prices are matched by barcode only. Never merge products by name.
- Keep web and apps on the same rules: logic goes in `packages/core` first.
- Free plan limits are enforced in the backend; the front ends only explain them.
- Every feature gets tests; all checks in section 3.4 pass before a commit.
- Small commits with clear messages. Push only when Armin asks.
- Ask Armin before installing anything or adding any dependency (section 3.2).
- Alcohol and tobacco are excluded from the catalog (`exclude_categories` in the source config).
- Armin prefers short, plain explanations; English is not his first language.
