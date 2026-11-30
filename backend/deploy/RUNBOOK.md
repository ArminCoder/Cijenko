# Cijenko deploy runbook (web-main droplet)

Puts the website at `https://<domain>` and the API at `https://api.<domain>` on Armin's
DigitalOcean droplet `web-main`, alongside Dutyboard. Every step is run over SSH by Armin.
Config templates live next to this file in `backend/deploy/`.

Replace `<domain>` with the real domain everywhere. Ports used: API `127.0.0.1:8100`,
web `127.0.0.1:3100` (behind nginx). Check these are free before starting.

## 0. Answers needed before starting

- **Domain** (web `<domain>`, api `api.<domain>`).
- **Email**: SMTP host, user, password, and the From address (sign-in codes + price alerts).
- **Google sign-in**: the web OAuth client id, or skip it for launch (email sign-in works alone).
- **Droplet memory / ports**: Dutyboard already runs here. Confirm free RAM for the Node build
  and gunicorn, and that 8100 and 3100 are free: `free -h`, `sudo ss -ltnp | grep -E ':8100|:3100'`.

## 1. System user and code

```bash
sudo adduser --system --group --home /srv/cijenko cijenko
sudo mkdir -p /srv/cijenko /etc/cijenko /var/log/cijenko /var/backups/cijenko
sudo chown -R cijenko:cijenko /srv/cijenko /var/log/cijenko /var/backups/cijenko
# deploy the repo into /srv/cijenko (git clone or rsync); result: /srv/cijenko/backend, /srv/cijenko/apps/web
```

## 2. PostgreSQL

```bash
sudo -u postgres psql -c "CREATE USER cijenko WITH PASSWORD 'CHOOSE-A-STRONG-ONE';"
sudo -u postgres psql -c "CREATE DATABASE cijenko OWNER cijenko;"
```

## 3. Backend env

Copy `backend/deploy/env.example` to `/etc/cijenko/backend.env`, fill in real values,
`chmod 600`. Generate the secret key:

```bash
python3 -c "import secrets; print(secrets.token_urlsafe(50))"
```

Set `DJANGO_ALLOWED_HOSTS=api.<domain>`, `DJANGO_CSRF_TRUSTED_ORIGINS=https://api.<domain>`,
`CORS_ALLOWED_ORIGINS=https://<domain>`, `CIJENKO_SITE_URL=https://<domain>`, the `DATABASE_URL`
password, email, and (if used) `GOOGLE_CLIENT_IDS`. Leave `CIJENKO_DEFAULT_COUNTRY=rs` and
`CIJENKO_LISTINGS_COUNTRY=ba`.

## 4. Backend install, migrate, static

Needs `python3-venv` and PostgreSQL client headers (`libpq-dev`) on the host — ask Armin before
installing OS packages. Python deps are only what `requirements.txt` already lists.

```bash
cd /srv/cijenko/backend
python3 -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
set -a && . /etc/cijenko/backend.env && set +a
python manage.py migrate
python manage.py collectstatic --noinput        # -> backend/staticfiles (nginx serves it)
python manage.py createsuperuser                 # for /admin
```

## 5. One-time listings setup (Ogrjev, Zdravlje)

The grocery import does not create these. Without this step `/ogrjev` and `/zdravlje` are empty.

```bash
cd /srv/cijenko/backend && . .venv/bin/activate && set -a && . /etc/cijenko/backend.env && set +a
python manage.py seed_listings      # creates the `ba` country + the Ogrjev/Zdravlje catalog
```

Do NOT pass `--demo` in production (it adds placeholder sellers and example prices for tests).
After this, Armin enters real sellers/clinics and their prices in `/admin`, and publishes the
user-reported ones from the moderation queue.

## 6. First grocery import

```bash
cd /srv/cijenko/backend && . .venv/bin/activate && set -a && . /etc/cijenko/backend.env && set +a
python manage.py import_prices --country rs      # the daily cron repeats this at 05:17
```

## 7. Build the website

Node 22. `npm ci` installs only what `package-lock.json` lists. The `NEXT_PUBLIC_*` values are
baked into the client bundle at build time, so build with the production values.

```bash
cd /srv/cijenko
cp backend/deploy/web.env.example /etc/cijenko/web.env   # fill in, chmod 600
npm ci
set -a && . /etc/cijenko/web.env && set +a
npm run build -w @cijenko/web
# Next standalone output needs static + public copied into the standalone tree:
cp -r apps/web/.next/static apps/web/.next/standalone/apps/web/.next/
cp -r apps/web/public       apps/web/.next/standalone/apps/web/
sudo chown -R cijenko:cijenko /srv/cijenko
```

## 8. systemd services

```bash
sudo cp backend/deploy/cijenko-api.service /etc/systemd/system/
sudo cp backend/deploy/cijenko-web.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now cijenko-api cijenko-web
sudo systemctl status cijenko-api cijenko-web
```

## 9. nginx + TLS

```bash
# copy the two server blocks from backend/deploy/nginx.conf into
# /etc/nginx/sites-available/cijenko-api and /etc/nginx/sites-available/cijenko-web,
# replacing the example hostnames, then:
sudo ln -s /etc/nginx/sites-available/cijenko-api /etc/nginx/sites-enabled/
sudo ln -s /etc/nginx/sites-available/cijenko-web /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d <domain> -d api.<domain>
```

## 10. Cron (import, alerts, backup)

Install `backend/deploy/crontab` for the `cijenko` user (`crontab -u cijenko -e`). The backup
line runs `pg_dump` as the `cijenko` user, which owns the DB. Confirm `/var/log/cijenko` and
`/var/backups/cijenko` exist (step 1).

## 11. Smoke test

- `curl -s https://api.<domain>/api/v1/config` → shows `country: rs`, `listings_country: ba`.
- `curl -s https://api.<domain>/api/v1/ba/ogrjev/catalog` → the Ogrjev catalog (empty offers until
  Armin adds prices, but the categories/items are present).
- Open `https://<domain>` (home), `/ogrjev`, `/zdravlje` (disclaimer shows), a product page.
- Request an email sign-in code and confirm it arrives.
- `/admin`: add a test Ogrjev provider + offer, publish it, see it on `/ogrjev`.

## Updating later

```bash
cd /srv/cijenko && git pull
# backend: . backend/.venv/bin/activate && pip install -r backend/requirements.txt && python backend/manage.py migrate && collectstatic
# web: npm ci && npm run build -w @cijenko/web + copy static/public (step 7)
sudo systemctl restart cijenko-api cijenko-web
```

Run new migrations (`manage.py migrate`) on every backend update; the listings tables ship as a
migration. Re-run `seed_listings` only when the catalog definitions change (it is idempotent).
