import { expect, test, type Page } from '@playwright/test'

const SNAPSHOT = {
  v: 1,
  at: new Date().toISOString(),
  platform: 'pc',
  ids: {},
  p: {
    ash_prime_set: [40, 31, 41, 57],
    ash_prime_blueprint: [10, 8, 11, 12],
    ash_prime_neuroptics_blueprint: [15, 10, 14, 16],
    ash_prime_chassis_blueprint: [12, 9, 12, 13],
    ash_prime_systems_blueprint: [8, 6, 9, 10],
    arcane_energize: [5, 4, 7, 7.4, 120, 118],
  },
  c: {
    ash_prime_set: ['Ash Prime Set', 0, 'set'],
    arcane_energize: ['Arcane Energize', 5, 'arcane'],
  },
}

async function mockSnapshot(page: Page) {
  await page.route('**/prices/warframe-prices.json', (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify(SNAPSHOT) }))
}

test('to-do: daily task unchecks itself at the reset; hide and restore', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-16T23:59:40Z') })
  await mockSnapshot(page)
  await page.goto('#/warframe/todo')
  await expect(page.getByTestId('timer-daily')).toHaveText('00:00:20')
  const sortie = page.getByRole('checkbox', { name: 'Sortie' })
  await sortie.check()
  await expect(sortie).toBeChecked()
  const nightwave = page.getByRole('checkbox', { name: 'Nightwave' })
  await nightwave.check()
  await page.clock.fastForward('00:30')
  await expect(sortie).not.toBeChecked()
  // weekly reset is on Monday: still checked
  await expect(nightwave).toBeChecked()

  await page.getByRole('button', { name: 'hide Bird 3 (Cavia)' }).click()
  await expect(page.getByText('Bird 3 (Cavia)')).toHaveCount(0)
  await page.getByLabel(/Show hidden tasks/).check()
  await page.getByRole('button', { name: 'show Bird 3 (Cavia)' }).click()
  await expect(page.getByText('Bird 3 (Cavia)')).toBeVisible()
})

test('buy list: wishlist parts vs set, arcanes by rank, bought goes to the collection', async ({ page }) => {
  await mockSnapshot(page)
  await page.goto('#/warframe/wishlist')
  await page.evaluate(() => localStorage.setItem('gt:warframe:v1', JSON.stringify({ state: { wishlist: ['/Lotus/Powersuits/Ninja/AshPrime'] }, version: 1 })))
  await page.reload()
  await page.getByRole('button', { name: 'add to buy list' }).click()
  const choice = page.getByTestId('wish-buy')
  await expect(choice).toContainText('Missing parts (4)')
  await expect(choice).toContainText('45 p')
  await expect(choice.getByRole('button', { name: /Full set/ })).toHaveClass(/btn-primary/)
  await choice.getByRole('button', { name: /Missing parts/ }).click()
  await expect(page.getByText('✓ In buy list')).toBeVisible()

  await page.goto('#/warframe/buy')
  await expect(page.getByTestId('buy-line')).toHaveCount(4)
  await expect(page.getByTestId('total-sell')).toHaveText('45 p')

  await page.getByLabel('search tradable items').fill('energize')
  await page.getByLabel('quantity Arcane Energize').fill('21')
  await page.getByRole('button', { name: 'add Arcane Energize to buy list' }).click()
  await page.getByLabel('quantity Arcane Energize').first().fill('1')
  await page.getByLabel('rank Arcane Energize').first().selectOption('max')
  await page.getByRole('button', { name: 'add Arcane Energize to buy list' }).click()
  await expect(page.getByTestId('buy-line')).toHaveCount(6)
  await expect(page.getByTestId('total-sell')).toHaveText(`${45 + 21 * 5 + 120} p`)

  await page.getByRole('button', { name: 'bought Ash Prime Chassis Blueprint' }).click()
  await expect(page.getByTestId('buy-line')).toHaveCount(5)
  await page.goto('#/warframe/item/' + encodeURIComponent('/Lotus/Powersuits/Ninja/AshPrime'))
  await expect(page.getByLabel('Ash Prime Chassis blueprint', { exact: true })).toHaveValue('1')
})

test('mobile layout of the new pages', async ({ page }) => {
  await mockSnapshot(page)
  await page.setViewportSize({ width: 390, height: 844 })
  for (const path of ['#/warframe/todo', '#/warframe/buy']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow, path).toBeLessThanOrEqual(1)
  }
})
