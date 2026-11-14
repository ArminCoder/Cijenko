import { expect, test } from '@playwright/test'

const PLAZMA = '/proizvod/8600043039788-keks-plazma-400g'

test('home shows the biggest price gaps and the categories', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ista korpa. Niža cijena.')
  await expect(page.getByText('12 proizvoda')).toBeVisible()
  const gaps = page.getByRole('region', { name: 'Najveće razlike između trgovina' })
  await expect(gaps.getByRole('link').first()).toContainText('−37%')
  await page.getByRole('link', { name: /Ulja i masti/ }).click()
  await expect(page).toHaveURL(/\/kategorija\/15$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ulja i masti')
  await expect(page.getByRole('link', { name: /Ulje Dijamant/ })).toBeVisible()
})

test('search finds a product and its page shows prices cheapest first', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('searchbox').fill('plazma 400')
  await page.getByRole('searchbox').press('Enter')
  await expect(page).toHaveURL(/\/trazi\?q=plazma\+400/)
  await expect(page.getByText('1 rezultata')).toBeVisible()
  await page.getByRole('link', { name: /Keks Plazma 400g/ }).click()

  await expect(page).toHaveURL(PLAZMA)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Keks Plazma 400g')
  await expect(page.getByText('Najjeftinije danas')).toBeVisible()
  const rows = page.locator('.price-row')
  await expect(rows).toHaveCount(3)
  await expect(rows.last()).toContainText('Metro')
  await expect(page.getByText('Akcija do 25.11.')).toBeVisible()
  await expect(page).toHaveTitle(/Keks Plazma 400g: najniža cijena/)
})

test('a scanned barcode lands on the product page under its readable URL', async ({ page }) => {
  await page.goto('/proizvod/8600043039788')
  await expect(page).toHaveURL(PLAZMA)
})

test('an unknown product shows a helpful not-found page', async ({ page }) => {
  const res = await page.goto('/proizvod/1234567890123')
  expect(res?.status()).toBe(404)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Proizvod nije pronađen.')
})

test('the basket finds the cheapest store and the cheapest split', async ({ page }) => {
  await page.goto(PLAZMA)
  await page.getByRole('button', { name: 'Dodaj u korpu' }).click()
  await page.getByRole('button', { name: /U korpi \(1\)/ }).click()
  await page.goto('/proizvod/8601500115908-mleko-dugotrajno-moja-kravica-1-5-tb-1l')
  await page.getByRole('button', { name: 'Dodaj u korpu' }).click()

  await page.goto('/korpa')
  await expect(page.getByText('Sve u jednoj trgovini')).toBeVisible()
  // 2 x Plazma + 1 x milk: RIČ 2 x 349,99 + 119,99 = 819,97
  await expect(page.locator('.hero-card')).toContainText('RIČ')
  await expect(page.locator('.hero-card-price')).toContainText('819,97')
  await expect(page.getByText(/Ako kupuješ po trgovinama/)).toBeVisible()

  await page.getByRole('button', { name: 'Isprazni korpu' }).click()
  await expect(page.getByText('Korpa je prazna.', { exact: false })).toBeVisible()
})

test('search engines get a sitemap with product pages and a robots file', async ({ request }) => {
  const sitemap = await (await request.get('/sitemap.xml')).text()
  expect(sitemap).toContain('/proizvod/8600043039788-keks-plazma-400g')
  const robots = await (await request.get('/robots.txt')).text()
  expect(robots).toContain('Disallow: /korpa')
})

test('phones get the bottom tab bar', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone layout only')
  await page.goto('/')
  const tabs = page.getByRole('navigation', { name: 'Meni' })
  await expect(tabs).toBeVisible()
  await tabs.getByRole('link', { name: 'Korpa' }).click()
  await expect(page).toHaveURL(/\/korpa$/)
})
