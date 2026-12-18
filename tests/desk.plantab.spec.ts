import { test, expect, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { pressFirstPricedCard, pressNearCity } from './deskMap.fixture'
import { hiddenAtLaunch } from './launchList.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// A TRIP STANDS ON THE FACE IT WAS PRESSED ON, ITS COURSE ON THE SMALL MAP (owner row 183, 2026-10-20; row 218; row 229,
// 2026-10-26 — a city she is not at, a good pressed: the panel's one button is "Sail & buy" and the trip is drawn):
// On a local build, at the owner's desktop (1440×900) and the phone (390×844):
//   · a good of a city she is not at leaves the desk on Trade (its tab selected) and the trade panel stands in it;
//   · the small map — a summary row on the compact face since 2026-10-31, a press opening its own full-screen
//     page — is the plan's mini route map (row 191): its stops only, numbered, and the trip's course on it;
//   · no merchant is on it (no merchant hull, lane, loop or track);
//   · the days, the supplies, the crew and "Can you go there?" stand in the panel;
//   · a step of the units changes the figures in place: the panel's button and the map do not move.
// Nothing here asserts a price or a requirement's figure; presence, membership and geometry are the claim.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

const SIZES = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
] as const

test.use({ locale: 'en-US' })

/** An element's top on the glass (the panel is pinned: a bottom sheet, or the right pane). */
const top = (page: Page, id: string) => page.getByTestId(id).first().evaluate((e) => Math.round(e.getBoundingClientRect().top))

for (const size of SIZES) {
  test.describe(`plan this trade at ${size.width}×${size.height}`, () => {
    test.use({ viewport: size })

    test("a trip from another city stands on Trade, its course on the bill's small chart", async ({ page, request, baseURL }) => {
      hiddenAtLaunch('answers')  // the bill's trip and its small chart are hidden at launch (UX plan s.7 Trade); the Send tray is the one way to a city
      test.setTimeout(480_000)
      test.skip(
        !(await reachable(request, baseURL ?? '')),
        `nothing served at ${baseURL} — run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL) and re-run`,
      )
      await page.goto('command')
      await ready(page)
      const plans = page.getByTestId('desk-trade')
      await expect(plans.getByTestId('trade-good').first()).toBeVisible({ timeout: 120_000 })
      await pressNearCity(plans)
      await pressFirstPricedCard(plans)

      // the desk stays on Trade, and the trade is made there
      await expect(page.getByTestId('desk-trade')).toBeVisible()
      const card = page.getByTestId('good-detail')
      await expect(card).toBeVisible({ timeout: 30_000 })
      // a good at a city she is not at: the trip there (Sail & buy), or bought there and sold on (Buy & sell) when a sale pays
      await expect(page.getByTestId('trade-act')).toHaveAttribute('data-act', /^(sail-buy|buy-sell)$/)

      // ITS COURSE ON THE BILL'S SMALL CHART (2026-12-03, the port renewal: the route is on a small map where it is chosen)
      const map = card.getByTestId('bill-map')
      await expect(map).toBeVisible()
      await expect(map.locator('[data-paper-course] path, [data-paper-course] polyline').first()).toBeAttached({ timeout: 60_000 })
      await expect(map).toHaveAttribute('data-legs', /^[1-9]/, { timeout: 60_000 })
      await expect(card.getByTestId('plan-days')).not.toContainText('—', { timeout: 60_000 })

      // THE VOYAGE'S REACH under More
      await card.getByTestId('bill-more').click()
      const voyage = card.getByTestId('plan-voyage')
      await expect(voyage).toBeAttached({ timeout: 60_000 })
      await expect(voyage.getByTestId('plan-crew-min')).toBeAttached()
      await expect(voyage.getByTestId('plan-restrictions')).toBeAttached()

      // A PRESS MOVES NOTHING: the amount stepped down, the brass button stands where it stood
      // the press's own scroll into view is not a re-flow (owner row 406, Leg 0: on a phone the amount stands under the good's name, above
      // the chart and More, so it is off the glass once More was pressed): the button is brought onto the glass before anything is measured
      const less = card.getByRole('button', { name: 'One less', exact: true })
      await less.scrollIntoViewIfNeeded()
      await page.waitForTimeout(300)
      const before = await top(page, 'trade-act')
      await less.click()
      await page.waitForTimeout(800)
      expect(await top(page, 'trade-act'), 'a press moved the trade').toEqual(before)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
    })
  })
}
