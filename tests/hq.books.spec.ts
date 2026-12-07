import { test, expect } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { openHqSheet, openMyMoney } from './desk.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// HQ'S BOOKS, DRIVEN (on a local build, at the phone): Invest and Report, the Office's faces until renewal slice 3 (2026-12-05),
// open as HQ's sheets. The Office's City face and its board went with the Office; the city's buildings are HQ's doors
// (tests/hq.inplace.spec.ts, tests/city.phone.spec.ts).
// ═══════════════════════════════════════════════════════════════════════════════════════════════

test.use({ viewport: { width: 390, height: 844 } })

test('the Invest face: your holdings, and the Town Hall of the city the fleet is at', async ({ page, request, baseURL }) => {
  test.setTimeout(420_000)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
  await page.goto('city')
  await ready(page)
  await openHqSheet(page, 'invest')
  await expect(page.getByTestId('invest-holdings')).toBeVisible()
  await expect(page.getByTestId('invest-holdings')).toContainText(/shares|Held/, { timeout: 30_000 })
  await expect(page.getByTestId('invest-hall')).toBeVisible({ timeout: 30_000 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
})

test('the Report sheet is the voyage log, and its statistics stand on Stats > Me: spans, the total, eight section rows and the places', async ({ page, request, baseURL }) => {
  test.setTimeout(420_000)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
  await page.goto('city')
  await ready(page)
  await openHqSheet(page, 'report')
  await expect(page.getByTestId('desk-report')).toBeVisible()
  // a new company has sailed nowhere: the log says so, and holds no statistics (owner row 405)
  await expect(page.getByTestId('report-log')).toContainText('No stops yet.', { timeout: 30_000 })
  await expect(page.getByTestId('report-spans')).toHaveCount(0)
  await openMyMoney(page)
  await expect(page.getByTestId('report-spans')).toBeVisible({ timeout: 30_000 })
  for (const id of ['trade', 'crew', 'supplies', 'repairs', 'insurance', 'invest', 'ships', 'other'])
    await expect(page.getByTestId(`report-section-${id}`)).toHaveAttribute('data-summary-row', '')
  // a pressed section opens its own page (the pop-up mechanism), and the back press returns
  await page.getByTestId('report-section-trade').click()
  await expect(page.getByTestId('report-section-trade-page')).toBeVisible()
  await page.locator('[data-detail-back]').last().click()
  await expect(page.getByTestId('report-section-trade-page')).toHaveCount(0)
  // a new company has made nothing yet (its starting money is capital, not profit): the report says so
  await expect(page.getByTestId('report-places')).toContainText(/Nothing in or out|수입/, { timeout: 30_000 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
})
