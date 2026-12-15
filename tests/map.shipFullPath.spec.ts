import { test, expect } from '@playwright/test'
import { openDetail, ready, reachable } from './appReady.fixture'
import { buyHere, findCarry, openGood, sailAndSell, toFace } from './deskMap.fixture'
import { shown } from '../src/app/launchList'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// PRESS MY SHIP, SEE HER WHOLE PATH (owner row 225, 2026-10-26: *"i want to see the full paths when i press my
// ship, not the current going city"*). The canary: queue two trips (Sell › a city › Sail & sell, owner row 229), open the Map, press her
// fleet — the leg she is on AND the queued stop after it are drawn as the planned course, each stop numbered
// (1, 2 …) with its days; pressing her again clears it. In the in-tab (PGlite) world, desktop and phone.
// The two trips more are queued by the trip's own press on Trade (`answers`, hidden at launch: UX plan s.7 Trade): with it hidden, the one
// trip she is sent on is drawn and cleared, and the stop after it is not asked for.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

/** Trade's own trip press (Sail & buy, Sail & sell) queues a trip behind the one she is on. */
const MORE_TRIPS = shown('answers')

const SIZES = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
] as const

for (const size of SIZES) {
  test.describe(`a pressed ship shows her whole path at ${size.width}×${size.height}`, () => {
    test.use({ viewport: size })

    test('her legs and the stop numbers are drawn; pressed again, gone', async ({ page, request, baseURL }) => {
      test.setTimeout(600_000)
      test.skip(
        !(await reachable(request, baseURL ?? '')),
        `nothing served at ${baseURL} — run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL) and re-run`,
      )
      await page.goto('command')
      await ready(page)
      // THREE TRIPS (owner row 229, cities pressed): buy a good here, Sail & sell it at a city that deals in it, then
      // Sail & buy at two more. The cities are near (a leg is minutes), so the first trip may be done by the time the
      // Map is open; two more keep a leg under way AND a stop after it.
      const { code, city, home } = await findCarry(page)
      await buyHere(page, code)
      await sailAndSell(page, code, city)
      const face = page.getByTestId('desk-trade')
      const board = face.getByTestId('trade-board')
      const chips = face.getByTestId('city-chip')
      const codes = await chips.evaluateAll((es) => es.map((e) => e.getAttribute('data-port') ?? ''))
      let queuedMore = 0
      if (MORE_TRIPS)
      for (const other of codes.slice(1)) {
        if (queuedMore >= 2) break
        if (other === city || other === home) continue
        await face.locator(`[data-testid="city-chip"][data-port="${other}"]`).click()
        await expect(board).toHaveAttribute('data-city', other)
        // (owner row 406, Leg 1) the board has two faces: the trip just sent left it on Sell, and the goods a city sells are its Buy face
        await toFace(face, 'buy')
        // a good the city sells, opened as a trip there (Sail & buy, or Buy & sell when a sale pays: 2026-12-03, the port renewal)
        const buyable = face.locator('[data-testid="trade-good"][data-buy]')
        await expect(buyable.first().or(face.getByTestId('trade-board-empty'))).toBeVisible({ timeout: 60_000 })
        if (!(await buyable.first().isVisible())) continue
        await openGood(face, (await buyable.first().getAttribute('data-good'))!, 'buy')
        const act = page.getByTestId('trade-act')
        await expect(act).toHaveAttribute('data-act', /^(sail-buy|buy-sell)$/)
        await expect(act).toBeEnabled({ timeout: 30_000 }).catch(() => {})
        if (!(await act.isEnabled())) {
          console.log(`no trip to ${other}: ${await act.innerText()}`)
          continue
        }
        // the trip's toast says it is queued (the desk's bill stays open in its column; a phone's row folds)
        const toast = page.getByTestId('trade-toast').waitFor({ state: 'visible', timeout: 60_000 })
        await act.click()
        await toast
        queuedMore++
      }
      if (MORE_TRIPS) {
        expect(queuedMore, 'two more trips could not be queued').toBe(2)
        // the queue is inside the folded Orders on a phone (the one-page law)
        await openDetail(page, 'command-queue')
        await expect.poll(() => page.getByTestId('queue-row').count(), { timeout: 30_000 }).toBeGreaterThanOrEqual(3)
      }

      // the Map: press her in the fleets list
      await page.goto('map')
      await ready(page)
      await page.waitForSelector('[data-testid="map-ports"] > g', { timeout: 300_000 })
      await page.getByTestId('map-fleets-corner').locator('button[aria-expanded]').click()
      await page.getByTestId('map-fleet-row').first().click()

      const path = page.getByTestId('map-ship-path')
      await expect(path).toBeAttached({ timeout: 60_000 })
      // the leg she is on + the queued stops after it, in order
      await expect(page.getByTestId('map-path-stop').first()).toHaveAttribute('data-stop', '1')
      if (MORE_TRIPS) {
        await expect.poll(() => page.getByTestId('map-path-stop').count(), { timeout: 30_000 }).toBeGreaterThanOrEqual(2)
        await expect(page.locator('[data-testid="map-path-stop"][data-stop="2"]').first()).toBeAttached()
        // the planned course (the dashed path) is drawn past the current leg
        await expect(page.getByTestId('map-plan-course').first()).toBeAttached()
      }
      await expect(page.getByTestId('map-path-days').first()).toContainText(/\d/)

      // her tray closed (the press ends): cleared
      await page.getByTestId('map-detail-tray').getByRole('button', { name: /close/i }).first().click()
      await expect(page.getByTestId('map-path-stop')).toHaveCount(0, { timeout: 30_000 })
    })
  })
}
