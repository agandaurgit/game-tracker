import { expect, test } from '@playwright/test'

test('tracking a character fills the to-do, calendar and resin plan', async ({ page }) => {
  await page.goto('#/genshin/characters')
  await page.getByPlaceholder('Search…').fill('Furina')
  await page.getByLabel('Furina owned').check()
  await page.getByLabel('Furina level').fill('80')
  await page.getByLabel('Furina status').selectOption('tracked')
  await page.reload()
  await page.getByPlaceholder('Search…').fill('Furina')
  await expect(page.getByLabel('Furina owned')).toBeChecked()

  await page.goto('#/genshin/todo')
  await expect(page.getByTestId('todo-item').filter({ hasText: 'Pale Forgotten Glory' })).toContainText(/Philosophies of Justice ×\d+/)
  await page.getByLabel('new task').fill('Buy fragile resin')
  await page.getByRole('button', { name: 'Add' }).click()
  await expect(page.getByTestId('todo-item').first().getByLabel('task text')).toHaveValue('Buy fragile resin')

  await page.goto('#/genshin/calendar')
  await expect(page.getByTestId('calendar')).toContainText('Justice')

  await page.goto('#/genshin/resin')
  await expect(page.getByTestId('resin-option').filter({ hasText: 'Denouement of Sin' })).toContainText('Golden Troupe')
})

test('inventory reduces what is missing', async ({ page }) => {
  await page.goto('#/genshin/character/furina')
  await page.getByLabel('owned').first().check()
  await page.getByRole('combobox', { name: 'status' }).selectOption('tracked')
  const row = page.locator('tr', { hasText: 'Lakelight Lily' })
  await expect(row).toContainText('168')
  await page.goto('#/genshin/inventory')
  await page.getByRole('button', { name: 'Local specialties' }).click()
  await page.getByRole('spinbutton', { name: 'Lakelight Lily' }).fill('100')
  await page.goto('#/genshin/character/furina')
  await expect(page.locator('tr', { hasText: 'Lakelight Lily' }).locator('td').nth(2)).toHaveText('68')
})

test('choosing an artifact set changes the resin ranking', async ({ page }) => {
  await page.goto('#/genshin/character/neuvillette')
  await page.getByRole('combobox', { name: 'status' }).selectOption('tracked')
  await page.goto('#/genshin/resin')
  await expect(page.getByTestId('resin-option').filter({ hasText: 'Peak of Vindagnyr' })).toHaveCount(0)
  await page.goto('#/genshin/character/neuvillette')
  await page.getByLabel('add artifact set').selectOption({ label: 'Heart of Depth' })
  await page.goto('#/genshin/resin')
  await expect(page.getByTestId('resin-option').filter({ hasText: 'Peak of Vindagnyr' })).toHaveCount(1)
})

test('genshin data is included in the backup', async ({ page }) => {
  await page.goto('#/genshin/character/xiangling')
  await page.getByLabel('owned').first().check()
  const backup = await page.evaluate(() => localStorage.getItem('gt:genshin:v1'))
  expect(backup).toContain('xiangling')
})

test('mobile layout of the characters page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('#/genshin/characters')
  await expect(page.getByTestId('char-furina')).toBeVisible()
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(1)
})
