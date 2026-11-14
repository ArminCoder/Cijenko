import { defineConfig, devices } from '@playwright/test'

// End-to-end: a Django API filled with the sample price lists, and the built site on top.
const API = 'http://127.0.0.1:8001/api/v1'
const PY = process.env.PYTHON ?? '.venv/bin/python'
const DB = 'sqlite:////tmp/cijenko-e2e.sqlite3'

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: 'http://127.0.0.1:3100', trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    {
      cwd: '../../backend',
      command: `rm -f /tmp/cijenko-e2e.sqlite3 && DATABASE_URL=${DB} ${PY} manage.py migrate -v0 && DATABASE_URL=${DB} ${PY} manage.py import_prices --fixtures --today 2026-11-13 && DATABASE_URL=${DB} DJANGO_ALLOWED_HOSTS=127.0.0.1,localhost CORS_ALLOWED_ORIGINS=http://127.0.0.1:3100 ${PY} manage.py runserver 127.0.0.1:8001 --noreload`,
      url: `${API}/config`,
      timeout: 120_000,
      reuseExistingServer: false,
    },
    {
      // the site is built against the test API, then served
      command: `API_URL=${API} NEXT_PUBLIC_API_URL=${API} NEXT_PUBLIC_SITE_URL=http://127.0.0.1:3100 sh -c 'until curl -sf ${API}/config >/dev/null; do sleep 1; done; npx next build && npx next start --port 3100'`,
      url: 'http://127.0.0.1:3100',
      timeout: 240_000,
      reuseExistingServer: false,
    },
  ],
})
