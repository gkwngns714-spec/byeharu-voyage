import { test, expect } from '@playwright/test'
import { openDetail, ready, reachable } from './appReady.fixture'
import { buyHere, findCarry } from './deskMap.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE TRIP'S ROUTE IS ON A SMALL MAP WHERE IT IS CHOSEN (2026-12-03, the port renewal, the owner's law 4: "a route is shown on a small map
// where it is chosen"). The Trade tab's own map and its pop-up page are gone: the bill (features/command/buysell/Bill.tsx) carries a small
// paper chart of the trip, from where she is to where it is sold, drawn with the trip's served course. A place pressed in her hold names
// a new trip on the same bill: the chart's frame keeps its size (a press only selects). The trip sent queues one SAIL per leg. Both sizes.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

const SIZES = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
] as const

for (const size of SIZES) {
  test.describe(`the trip's small map at ${size.width}×${size.height}`, () => {
    test.use({ viewport: size, locale: 'en-US' })

    test("the bill's small chart draws the trip; its frame keeps its size; the SAIL lines queue", async ({ page, request, baseURL }) => {
      test.setTimeout(600_000)
      test.skip(
        !(await reachable(request, baseURL ?? '')),
        `nothing served at ${baseURL} — run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL) and re-run`,
      )
      await page.goto('command')
      await ready(page)
      const face = page.getByTestId('desk-trade')

      // A GOOD ABOARD, bought where she lies
      const { code, home } = await findCarry(page)
      await buyHere(page, code)

      const openHold = async () => {
        const hold = face.getByTestId('trade-hold')
        if ((await hold.getAttribute('aria-expanded')) !== 'true' && (await hold.getAttribute('aria-pressed')) !== 'true') await hold.click()
        await expect(page.getByTestId('trade-hold-bill')).toBeVisible()
      }
      const places = () =>
        page.getByTestId('trade-hold-bill').locator(`[data-testid="cargo-good"][data-good="${code}"]`).locator(`[data-testid="cargo-place"]:not([data-port="${home}"])`)
      const bill = page.getByTestId('good-detail')
      const act = page.getByTestId('trade-act')

      // A PLACE IN HER HOLD: the bill names that sale, and its small chart draws the course there
      await openHold()
      await expect(places().first()).toBeVisible({ timeout: 120_000 })
      const to0 = (await places().first().getAttribute('data-port'))!
      await places().first().click()
      await expect(bill).toHaveAttribute('data-city', to0)
      const map = bill.getByTestId('bill-map')
      await expect(map).toBeVisible()
      await expect(map.locator('[data-paper-course] path, [data-paper-course] polyline').first()).toBeAttached({ timeout: 60_000 })
      await expect(map).toHaveAttribute('data-legs', /^[1-9]/, { timeout: 60_000 })
      const box0 = await map.boundingBox()

      // A SECOND PLACE: the same bill, a new trip; the chart's frame keeps its size
      await openHold()
      await expect(places().nth(1)).toBeVisible({ timeout: 60_000 })
      const to1 = (await places().nth(1).getAttribute('data-port'))!
      await places().nth(1).click()
      await expect(bill).toHaveAttribute('data-city', to1)
      const box1 = await bill.getByTestId('bill-map').boundingBox()
      expect({ w: Math.round(box1!.width), h: Math.round(box1!.height) }, 'the small chart resized between two trips').toEqual({
        w: Math.round(box0!.width),
        h: Math.round(box0!.height),
      })

      // A READY TRIP: the first place whose Sail & sell can be pressed
      let ready_ = false
      for (let i = 0; i < 6 && !ready_; i++) {
        await openHold()
        if ((await places().nth(i).count()) === 0) break
        await places().nth(i).click()
        await expect(act).toHaveText(/Sail & sell|Too far|Cargo full|Shut|No money/, { timeout: 60_000 })
        ready_ = (await act.innerText()).trim() === 'Sail & sell' && (await act.isEnabled())
      }
      expect(ready_, 'no place made a trip ready to sail').toBe(true)
      const legs = Number(await bill.getByTestId('bill-map').getAttribute('data-legs'))
      expect(legs, 'the trip has no leg').toBeGreaterThan(0)
      await act.click()
      await expect(page.getByTestId('trade-toast')).toContainText('Sailing to', { timeout: 60_000 })

      // THE ORDERS: the SAIL lines queued (queued SAILs + the passage under way) equal the legs
      await openDetail(page, 'command-queue')
      await expect
        .poll(
          async () =>
            (await page.getByTestId('queue-row').allInnerTexts()).filter((t) => /^\s*Sail\b/i.test(t)).length +
            (await page.getByTestId('queue-passage').count()),
          { timeout: 90_000, message: `${legs} legs, so ${legs} SAIL lines (queued SAILs + the passage under way)` },
        )
        .toBe(legs)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
    })
  })
}
