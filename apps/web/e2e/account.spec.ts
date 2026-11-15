import { expect, type Page, test } from '@playwright/test'
import { codeFor, uniqueEmail } from './mail'

const PLAZMA = '/proizvod/8600043039788-keks-plazma-400g'
const MILK = '/proizvod/8601500115908-mleko-dugotrajno-moja-kravica-1-5-tb-1l'

async function signIn(page: Page, tag: string, next = '') {
  const email = uniqueEmail(tag)
  await page.goto(`/prijava${next ? `?dalje=${encodeURIComponent(next)}` : ''}`)
  await page.getByLabel('Email adresa').fill(email)
  await page.getByRole('button', { name: 'Pošalji kod' }).click()
  await expect(page.getByText('Poslali smo 6-cifreni kod na')).toBeVisible()
  await page.getByLabel('Kod iz emaila').fill(await codeFor(email))
  await page.getByRole('button', { name: 'Prijava' }).click()
  return email
}

test('sign in with an emailed code, watch a price, see it in the profile', async ({ page }) => {
  // signed out: the bell leads to sign-in and back to the product
  await page.goto(PLAZMA)
  await page.getByRole('link', { name: 'Javi mi kad pojeftini' }).click()
  await expect(page).toHaveURL(/\/prijava\?dalje=/)

  const email = uniqueEmail('alert')
  await page.getByLabel('Email adresa').fill(email)
  await page.getByRole('button', { name: 'Pošalji kod' }).click()
  await page.getByLabel('Kod iz emaila').fill(await codeFor(email))
  await page.getByRole('button', { name: 'Prijava' }).click()
  await expect(page).toHaveURL(PLAZMA)

  await page.getByRole('button', { name: 'Javi mi kad pojeftini' }).click()
  await expect(page.getByRole('button', { name: 'Pratiš cijenu' })).toBeVisible()

  await page.goto('/profil')
  await expect(page.getByText(email)).toBeVisible()
  await expect(page.getByText('Besplatni plan')).toBeVisible()
  const alerts = page.getByRole('region', { name: 'Upozorenja o cijeni' })
  await expect(alerts.getByRole('link', { name: 'Keks Plazma 400g' })).toBeVisible()
  await alerts.getByRole('button', { name: 'Ukloni upozorenje: Keks Plazma 400g' }).click()
  await expect(alerts.getByText('Ne pratiš nijednu cijenu.', { exact: false })).toBeVisible()

  await page.getByRole('button', { name: 'Odjava' }).click()
  await expect(page).toHaveURL('/')
  await page.goto('/profil')
  await expect(page).toHaveURL(/\/prijava/)
})

test('a wrong code is refused', async ({ page }) => {
  const email = uniqueEmail('wrong')
  await page.goto('/prijava')
  await page.getByLabel('Email adresa').fill(email)
  await page.getByRole('button', { name: 'Pošalji kod' }).click()
  const real = await codeFor(email)
  await page.getByLabel('Kod iz emaila').fill(real === '000000' ? '111111' : '000000')
  await page.getByRole('button', { name: 'Prijava' }).click()
  await expect(page.locator('p[role="alert"]')).toContainText('Kod nije tačan')
})

test('save the basket as a list; the free plan keeps one list', async ({ page }) => {
  await signIn(page, 'list')
  await expect(page).toHaveURL('/profil')
  await page.goto(PLAZMA)
  await page.getByRole('button', { name: 'Dodaj u korpu' }).click()
  await page.goto(MILK)
  await page.getByRole('button', { name: 'Dodaj u korpu' }).click()

  await page.goto('/korpa')
  await page.getByRole('button', { name: 'Sačuvaj kao listu' }).click()
  await expect(page.getByText('Lista je sačuvana.')).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: 'Sačuvaj kao listu' }).click()
  await expect(page.getByText('Besplatni plan ima 1 listu.')).toBeVisible()

  await page.goto('/profil')
  await page.getByRole('link', { name: /Moja lista/ }).click()
  await expect(page.getByRole('heading', { name: 'Moja lista' })).toBeVisible()
  await page.getByRole('button', { name: 'Prebaci u korpu' }).click()
  await expect(page).toHaveURL('/korpa')
  await expect(page.getByRole('link', { name: 'Keks Plazma 400g' })).toBeVisible()
})

test('favourite stores: two on the free plan, basket only in my stores', async ({ page }) => {
  await signIn(page, 'fav')
  await expect(page).toHaveURL('/profil')
  const stores = page.getByRole('region', { name: 'Moje trgovine' })
  await stores.getByRole('button', { name: 'Metro' }).click()
  await expect(stores.getByRole('button', { name: 'Metro' })).toHaveAttribute('aria-pressed', 'true')
  await stores.getByRole('button', { name: 'RIČ' }).click()
  await expect(stores.getByRole('button', { name: 'RIČ' })).toHaveAttribute('aria-pressed', 'true')
  await stores.getByRole('button', { name: 'Aroma / City' }).click()
  await expect(page.getByText('Besplatni plan pamti do 2 trgovine.')).toBeVisible()

  await page.goto(PLAZMA)
  await page.getByRole('button', { name: 'Dodaj u korpu' }).click()
  await page.goto('/korpa')
  // all stores: Aroma / City and RIČ tie at 349,99
  await expect(page.locator('.hero-card-price')).toContainText('349,99')
  await page.getByLabel(/Samo moje trgovine/).check()
  await expect(page.locator('.hero-card')).not.toContainText('Aroma')
})
