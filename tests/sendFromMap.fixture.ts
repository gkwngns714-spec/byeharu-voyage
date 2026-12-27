import { expect, type Page } from '@playwright/test'
import { sail } from './sendTray.fixture'

/** SEND THE FLEET IN HAND TO SEA FROM THE MAP, to the harbour farthest from the chart's centre that stands clear of the chrome: the
 *  longest passage the glass offers, so she is still under way while a spec reads every screen. Fails when no city can be sailed to. */
export async function sendFarthest(page: Page): Promise<void> {
  await page.getByTestId('nav-cell-/map').first().click()
  await page.waitForSelector('[data-testid="map-chart"]', { timeout: 60_000 })
  // close her tray, so a tap on the chart is a tap on a city
  const tray = page.getByTestId('map-detail-tray')
  if (await tray.count()) await tray.getByTestId('tray-close').click()
  await expect(tray).toHaveCount(0)
  await page.waitForTimeout(1500)
  // the harbour FARTHEST from the chart's centre that stands clear of the chrome: the longest passage the glass offers
  const at = await page.evaluate(() => {
    const chart = document.querySelector('[data-testid="map-chart"]')?.getBoundingClientRect()
    if (!chart) return null
    const cx = chart.left + chart.width / 2
    const cy = chart.top + chart.height / 2
    const found: { x: number; y: number; d: number }[] = []
    for (const e of document.querySelectorAll('[data-testid="map-ports"] [data-port-code]')) {
      const r = e.getBoundingClientRect()
      const x = r.x + r.width / 2
      const y = r.y + r.height / 2
      if (r.width <= 0 || x < chart.left + 40 || x > chart.right - 40 || y < chart.top + 90 || y > chart.bottom - 70) continue
      if (!document.elementFromPoint(x, y)?.closest('[data-testid="map-view"]')) continue
      found.push({ x, y, d: Math.hypot(x - cx, y - cy) })
    }
    return found.sort((a, b) => b.d - a.d)
  })
  expect(at && at.length > 0, 'no harbour on the chart to sail to').toBe(true)
  let sent = false
  for (const p of at!) {
    await page.mouse.click(p.x, p.y)
    const press = page.getByTestId('map-send-fleet')
    if (!(await press.waitFor({ state: 'visible', timeout: 3000 }).then(() => true, () => false))) continue
    await press.click()
    const ok = await page
      .locator('[data-testid="send-sheet"] [data-testid="map-send-ratio-send"][data-ready]')
      .waitFor({ state: 'visible', timeout: 60_000 })
      .then(() => true, () => false)
    if (ok) {
      await sail(page)
      sent = true
      break
    }
    await page.goBack()
  }
  expect(sent, 'no city on the glass could be sailed to').toBe(true)
}
