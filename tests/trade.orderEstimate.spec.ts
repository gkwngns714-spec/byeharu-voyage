import { test, expect } from '@playwright/test'
import { openDetail, ready, reachable } from './appReady.fixture'
import { buyHere, findCarry, sailAndSell } from './deskMap.fixture'
import { hiddenAtLaunch } from './launchList.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// AN ORDER'S ROUTE AND ESTIMATE, WHERE IT IS CHOSEN (2026-12-03, the port renewal, the owner's law 4: a route is shown on a small map where
// it is chosen). The queued order is pressed inside the Orders fold; its small map and estimate stand under the queue, in the same fold.
// A second press on the order clears it, and a third restores it. Both sizes.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

const SIZES = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
] as const

for (const size of SIZES) {
  test.describe(`order page at ${size.width}×${size.height}`, () => {
    test.use({ viewport: size })

    test('the map is a summary page; a pressed order shows its route and estimate', async ({ page, request, baseURL }) => {
      hiddenAtLaunch('jobs')  // Trade's whole More fold, her orders in it, is hidden at launch (UX plan s.7 Trade: "the whole More fold")
      test.setTimeout(480_000)
      test.skip(
        !(await reachable(request, baseURL ?? '')),
        `nothing served at ${baseURL} — run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL) and re-run`,
      )
      await page.goto('command')
      await ready(page)
      const face = page.getByTestId('desk-trade')
      await expect(face).toBeVisible()

      const { code, city } = await findCarry(page)
      await buyHere(page, code)
      await sailAndSell(page, code, city)

      // SELECT THE QUEUED SELL IN THE ORDERS FOLD
      await openDetail(page, 'command-queue')
      const sell = page.getByTestId('queue-pick').last()
      await expect(sell).toBeVisible({ timeout: 30_000 })
      await sell.click()
      await expect(sell).toHaveAttribute('aria-pressed', 'true')

      /** THE ORDER'S SMALL MAP: the course and the estimate, under the chart, in the fold. */
      const assertEstimate = async () => {
        const map = page.getByTestId('command-queue-page').getByTestId('trade-map')
        const est = map.getByTestId('order-estimate')
        await expect(est).toBeVisible()
        await expect(map.getByTestId('map-plan-course').first()).toBeAttached({ timeout: 30_000 })
        await expect(est.getByTestId('est-route-stops')).toContainText('→')
        await expect(est.getByTestId('est-time')).toContainText(/\d/, { timeout: 60_000 })
        await expect(est.getByTestId('est-profit')).toBeVisible()
        for (const id of ['est-supplies', 'est-wages', 'est-tax', 'est-fee', 'est-dock', 'est-cost']) await expect(est.getByTestId(id)).toBeVisible()
        const chartBox = await map.getByTestId('small-chart').boundingBox()
        const estBox = await est.boundingBox()
        expect(estBox!.y).toBeGreaterThanOrEqual(chartBox!.y + chartBox!.height - 1)
        expect(estBox!.x + estBox!.width).toBeLessThanOrEqual(size.width + 0.5)
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
      }
      await assertEstimate()

      // PRESS THE ORDER AGAIN: cleared
      await page.getByTestId('queue-pick').last().click()
      await expect(page.getByTestId('command-queue-page').getByTestId('order-estimate')).toHaveCount(0)

      // PRESS IT AGAIN: the same estimate stands
      await page.getByTestId('queue-pick').last().click()
      await assertEstimate()
    })
  })
}
