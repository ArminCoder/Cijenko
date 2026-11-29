import { expect, test } from '@playwright/test'

test('Ogrjev lists pellet and compares sellers per tonne, cheapest first', async ({ page }) => {
  await page.goto('/ogrjev')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ogrjev')
  await expect(page.getByText('po toni').first()).toBeVisible()

  await page.getByRole('link', { name: /Pelet, tona/ }).click()
  await expect(page).toHaveURL(/\/ogrjev\/pelet-tona$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Pelet, tona')

  const rows = page.locator('.price-row')
  await expect(rows.first()).toContainText('399,00')
})

test('Zdravlje shows the price disclaimer and a service comparison', async ({ page }) => {
  await page.goto('/zdravlje')
  await expect(page.getByText('Provjerite cijenu prije dolaska.')).toBeVisible()

  await page.goto('/zdravlje/kardioloski-pregled')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Kardiološki pregled')
  await expect(page.getByText('Poliklinika Srce Sarajeva')).toBeVisible()
})

test('reporting a price asks the visitor to sign in first', async ({ page }) => {
  await page.goto('/ogrjev/pelet-tona')
  await page.getByRole('button', { name: 'Prijavi cijenu' }).click()
  await expect(page.getByText('Prijavi se da prijaviš cijenu.')).toBeVisible()
})
