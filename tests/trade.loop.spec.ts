import { test, expect } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { buyHere, findCarry, sailAndSell } from './deskMap.fixture'
import { LANDING_TEST_TIMEOUT_MS, arrivalCard } from './arrivalWait.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE TRADE LOOP FROM THE DESK (owner row 194's acceptance, docs/COMMAND_REDESIGN.md R1; the face is ONE screen
// since owner 2026-10-30): a new company at Lisbon makes a whole buy → sail → sell trip, at the owner's desktop
// (1440×900) and the phone (390×844):
//   Trade → Add on a good of Lisbon → Buy (the bill line's one press) → Fleets, Send, a city → Sail (UX plan 2026-12-15, B3 and B5)
// and her cargo is sold where she lands: the arrival says so, and Trade, after it, stands on Buy with her hold empty.
// Nothing here asserts a price; the words on the page are 1–2 words (row 202), and that is asserted.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

const SIZES = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
] as const

for (const size of SIZES) {
  test.describe(`the trade loop at ${size.width}×${size.height}`, () => {
    test.use({ viewport: size })

    test('buy → sail → sell, and after the arrival Trade stands on Buy', async ({ page, request, baseURL }) => {
      test.setTimeout(LANDING_TEST_TIMEOUT_MS)
      test.skip(
        !(await reachable(request, baseURL ?? '')),
        `nothing served at ${baseURL} — run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL) and re-run`,
      )
      await page.goto('command')
      await ready(page)
      const face = page.getByTestId('desk-trade')
      await expect(face).toBeVisible()

      // a good Lisbon sells that a harbour near her deals in — found by pressing cities (owner row 229)
      const { code, city } = await findCarry(page)
      // BUY: Add, then the bill line's one press
      await buyHere(page, code)
      // SELL: the one Send to that city, where every good aboard is sold
      await sailAndSell(page, code, city)
      const board = page.getByTestId('trade-board')
      // under way: the board is her destination's, its prices to read, the press's place says so
      await expect(board).toHaveAttribute('data-city', city, { timeout: 60_000 })
      await expect(board).toHaveAttribute('data-docked', 'false')
      await expect(page.getByTestId('trade-prices-only')).toHaveText('At sea')
      await expect(page.getByTestId('basket-add')).toHaveCount(0)

      // she lands, and the cargo is sold: no cargo, so Trade stands on Buy, in that city, at once
      const card = await arrivalCard(page, `${code} to ${city}`)
      await expect(card.getByTestId('arrival-sale').first()).toContainText(/^Sold \d/)
      await page.getByTestId('arrival-close').click()
      await expect(board).toHaveAttribute('data-docked', 'true', { timeout: 60_000 })
      await expect(page.getByTestId('trade-face')).toHaveAttribute('data-face', 'buy', { timeout: 60_000 })
      await expect(page.getByTestId('basket-go')).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
    })
  })
}
