# Cijenko website

Next.js (App Router) on top of the Django API, with logic and text from `packages/core`.

- **Pages:** home (`/`), search (`/trazi`), category (`/kategorija/[code]`), product
  (`/proizvod/[barcode]-[name]`), basket (`/korpa`), stores (`/trgovine`), scanner (`/skener`),
  premium (`/premium`), about (`/o-projektu`).
- **Google:** product and category pages are server-rendered with real titles, descriptions,
  canonical URLs and product structured data; `sitemap.xml` lists every compared product.
  Product pages are built on their first visit and refreshed at most once an hour.
- **Works without JavaScript** for search, filters and product pages; the basket and scanner need it.
- **Country** comes from the API (`/api/v1/config`), so switching to BiH needs no redeploy.
- **Phones** get the same five tabs at the bottom as the apps will have.
- **Accounts:** `/prijava` (email code, Google when `NEXT_PUBLIC_GOOGLE_CLIENT_ID` is set), `/profil`,
  `/liste/[id]`. Tokens stay in httpOnly cookies; `app/api/*` forwards to Django and refreshes them.

```bash
cp .env.example .env.local   # API_URL, NEXT_PUBLIC_API_URL, NEXT_PUBLIC_SITE_URL
npm run dev                  # needs the backend on :8000
npm run e2e                  # 21 browser tests on desktop and phone (starts its own API and site)
```
