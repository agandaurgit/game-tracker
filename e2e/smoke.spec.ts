import { expect, test } from '@playwright/test'

test('collection state persists across reloads', async ({ page }) => {
  await page.goto('#/warframe/collection?cat=Warframes')
  await page.getByPlaceholder('Search name or type…').fill('Ash Prime')
  const owned = page.getByLabel('Ash Prime owned')
  await owned.check()
  await page.reload()
  await page.getByPlaceholder('Search name or type…').fill('Ash Prime')
  await expect(page.getByLabel('Ash Prime owned')).toBeChecked()
})

test('wishlist shows missing resources', async ({ page }) => {
  await page.goto('#/warframe/collection?cat=Warframes')
  await page.getByPlaceholder('Search name or type…').fill('Ash Prime')
  await page.getByLabel('Ash Prime wishlist').click()
  await page.goto('#/warframe/wishlist')
  await expect(page.getByTestId('wish-row')).toHaveCount(1)
  await expect(page.getByTestId('missing-resources')).toContainText('Rubedo')
  await expect(page.getByTestId('missing-resources')).toContainText('Neural Sensors')
})

test('item page records parts and updates needs', async ({ page }) => {
  await page.goto('#/warframe/collection?cat=Warframes')
  await page.getByPlaceholder('Search name or type…').fill('Ash Prime')
  await page.getByRole('link', { name: 'Ash Prime' }).click()
  await expect(page.getByRole('heading', { name: /Ash Prime/ })).toBeVisible()
  await expect(page.getByText('Still needed')).toBeVisible()
  await page.getByRole('button', { name: 'increase Ash Prime Neuroptics built' }).click()
  await expect(page.getByLabel('Ash Prime Neuroptics built', { exact: true })).toHaveValue('1')
})

test('builder computes formas', async ({ page }) => {
  await page.goto('#/warframe/builder')
  await page.getByPlaceholder('Search a warframe or weapon…').fill('Braton Prime')
  await page.getByRole('button', { name: /Braton Prime/ }).first().click()
  await expect(page.getByTestId('forma-count')).toHaveText('0')
  const mods = ['Serration', 'Split Chamber', 'Point Strike', 'Vital Sense', 'Hammer Shot', 'Heavy Caliber', 'Vigilante Armaments', 'Galvanized Aptitude']
  for (const [i, name] of mods.entries()) {
    await page.getByLabel(`Slot ${i + 1} mod`).fill(name)
  }
  await expect(page.getByTestId('forma-count')).not.toHaveText('0')
  await expect(page.getByTestId('forma-result')).toContainText('Capacity')
})

test('export then import restores data', async ({ page }) => {
  await page.goto('#/warframe/collection?cat=Primary')
  await page.getByPlaceholder('Search name or type…').fill('Braton Prime')
  await page.getByLabel('Braton Prime mastered').check()
  await page.goto('#/settings')
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Export all data/ }).click()])
  const path = await download.path()
  await page.evaluate(() => localStorage.clear())
  await page.getByTestId('import-file').setInputFiles(path!)
  await expect(page.getByText(/Imported/)).toBeVisible()
  await page.waitForTimeout(1200)
  await page.goto('#/warframe/collection?cat=Primary')
  await page.getByPlaceholder('Search name or type…').fill('Braton Prime')
  await expect(page.getByLabel('Braton Prime mastered')).toBeChecked()
})

test('shows prices from the snapshot', async ({ page }) => {
  await page.route('**/prices/warframe-prices.json', (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ v: 1, at: new Date().toISOString(), platform: 'pc', ids: {}, p: { ash_prime_set: [49, 31, 51.4, 59.8] } }),
    }),
  )
  await page.goto('#/warframe/item/' + encodeURIComponent('/Lotus/Powersuits/Ninja/AshPrime'))
  await expect(page.getByText('49 p').first()).toBeVisible()
  await expect(page.getByText(/updated less than an hour ago/)).toBeVisible()
})

test('prices show everywhere even with a broken proxy saved', async ({ page }) => {
  await page.route('**/prices/warframe-prices.json', (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ v: 1, at: new Date().toISOString(), platform: 'pc', ids: {}, p: { ash_prime_set: [49, 31, 51.4, 59.8], ash_prime_chassis_blueprint: [7, 5, 6.5, 8] } }),
    }),
  )
  await page.route('https://broken-proxy.example/**', (route) => route.fulfill({ status: 403, body: 'blocked' }))
  await page.addInitScript(() => {
    localStorage.setItem('gt:warframe:v1', JSON.stringify({ state: { settings: { proxyUrl: 'https://broken-proxy.example' } }, version: 1 }))
  })
  await page.goto('#/warframe/item/' + encodeURIComponent('/Lotus/Powersuits/Ninja/AshPrime'))
  await expect(page.getByText('49 p').first()).toBeVisible()
  await expect(page.getByText(/avg 48h 51.4 · 90d 59.8/).first()).toBeVisible()
  await expect(page.getByText('7 p').first()).toBeVisible()
  await page.goto('#/warframe/market')
  await page.getByPlaceholder(/Search any tradable item/).fill('ash prime set')
  await expect(page.getByText('49 p').first()).toBeVisible()
})
