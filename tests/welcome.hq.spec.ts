import { test, expect } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'

// THE WELCOME ON HQ TOO (the phone review of 2026-12-06, finding 24: a new player who opened HQ never saw it; src/app/WelcomeCard.tsx).
// A fresh company that lands on HQ meets the same one card, once, under the same mark; on HQ its Start takes her to Trade, where the
// first press it names is. Every other spec starts with the mark set (playwright.config.ts); this one starts without it.

test.use({ locale: 'en-US', viewport: { width: 390, height: 844 }, storageState: { cookies: [], origins: [] } })

test('a new company landing on HQ is welcomed once; Start takes her to Trade and the card does not come back', async ({ page, request, baseURL }, info) => {
  test.setTimeout(480_000)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
  await page.goto('city')
  await ready(page)
  const card = page.getByTestId('welcome-card')
  await expect(card).toBeVisible({ timeout: 120_000 })
  await expect(card.getByTestId('welcome-who')).toHaveText(/^Your trading house · Lisbon, 1[5-6]\d\d$/)
  expect(await page.getByTestId('welcome-card-wrap').evaluate((el) => getComputedStyle(el).position)).toBe('fixed')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'the page scrolls sideways').toBe(true)
  await page.screenshot({ path: info.outputPath('welcome-hq-390.png') })

  await card.getByTestId('welcome-start').click()
  await expect(page).toHaveURL(/\/command$/)
  await expect(page.getByTestId('desk-trade')).toBeVisible({ timeout: 60_000 })
  await expect(page.getByTestId('welcome-card')).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('bv:welcome-seen'))).toBe('1')

  // the same mark on both tabs: HQ does not show it again
  await page.goto('city')
  await ready(page)
  await expect(page.getByTestId('city-picture')).toBeVisible({ timeout: 300_000 })
  await expect(page.getByTestId('welcome-card')).toHaveCount(0)
})
