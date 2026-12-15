import { test, expect } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { buyHere, closeGood, openGood, sellHere } from './deskMap.fixture'
import { awayPorts, closePrices, holdGood, holdPrices, serveSeenPrices } from './seenPrices.fixture'

// 2026-12-03 (the port renewal): HER CARGO IS THE "SELL" ROW / CRATE (her hold). 2026-12-07 (owner row 406, the convenience plan's Leg 3):
// a good in her hold has Sell (where she lies) and Prices, the ONE Prices table (live/prices/PriceTable.tsx; it replaced the hold's
// own list of places). A city pressed there has Sail here (the one Send); every near city bids for what she carries;
// selling where she lies is one press. The table is lit here (`seen_prices_enabled`, tests/seenPrices.fixture.ts).

test.use({ locale: 'en-US' })

const SIZES = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
] as const

for (const size of SIZES) {
  test.describe(`Sell cargo at ${size.width}×${size.height}`, () => {
    test.use({ viewport: size })

    test('Sell opens on her cargo, a place pressed has Sail here, every near city bids, and Here sells all in one press', async ({
      page,
      request,
      baseURL,
    }) => {
      test.setTimeout(480_000)
      test.skip(
        !(await reachable(request, baseURL ?? '')),
        `nothing served at ${baseURL} — run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL) and re-run`,
      )
      await serveSeenPrices(page)
      await page.goto('command')
      await ready(page)
      const face = page.getByTestId('desk-trade')
      const board = face.getByTestId('trade-board')
      await face.locator('[data-testid="city-chip"][data-port="LIS"]').click()
      await expect(board).toHaveAttribute('data-city', 'LIS')

      // BUY 1 here
      const good = face.locator('[data-testid="trade-good"][data-buy]').first()
      await expect(good).toBeVisible({ timeout: 120_000 })
      const code = (await good.getAttribute('data-good'))!
      await buyHere(page, code, 1)
      await expect(page.getByTestId('trade-toast')).toContainText(/^Bought 1 /, { timeout: 60_000 })

      // HER HOLD: the Sell face lists the good (its own line where she lies); opened, its Prices: every known city, each with what it pays
      await holdGood(page, code)
      await expect(page.locator(`[data-testid="sell-line"][data-good="${code}"]`)).toHaveAttribute('data-units', '1')
      const table = await holdPrices(page, code)
      await expect(table.locator('[data-testid="price-row"][data-port="LIS"]').getByTestId('price-row-away')).toContainText('Here')
      const prices = await table.getByTestId('price-row-sell').allInnerTexts()
      expect(prices.length).toBeGreaterThan(1)
      for (const p of prices) expect(p).toMatch(/\d/)
      // A PLACE PRESSED at a city she is not at: the one way there is Sail here (the one Send; UX plan 2026-12-15, slice B5)
      const others = await awayPorts(table)
      expect(others.length).toBeGreaterThan(0)
      await table.locator(`[data-testid="price-row"][data-port="${others[0]}"]`).click()
      await expect(table.getByTestId('price-place').getByTestId('place-sail')).toHaveText('Sail here')
      await expect(table.getByTestId('price-place-trade')).toHaveCount(0)
      await closePrices(page)
      await closeGood(page)

      // EVERY NEAR CITY BIDS for what she carries
      const chips = face.getByTestId('city-chip')
      const near = (await chips.evaluateAll((es) => es.map((e) => e.getAttribute('data-port') ?? ''))).filter((c) => c && c !== 'LIS')
      expect(near.length).toBeGreaterThan(2)
      for (const c of near.slice(0, 5)) {
        await face.locator(`[data-testid="city-chip"][data-port="${c}"]`).click()
        await expect(board).toHaveAttribute('data-city', c)
        await expect(board).toHaveAttribute('data-docked', 'false')
        // its tray on the Sell side names this city's bid (the quay's own, or world.price_why's for a good it does not list)
        const tray = await openGood(face, code, 'sell')
        await expect(tray.getByTestId('good-tray-price'), `${c} bids for ${code}`).toContainText(/Sell\s*\d/, { timeout: 60_000 })
        await closeGood(page)
      }

      // HERE: back at Lisbon, the Sell face sells it where she lies, in one press; the hold empty, she is turned to Buy
      await face.locator('[data-testid="city-chip"][data-port="LIS"]').click()
      await expect(board).toHaveAttribute('data-city', 'LIS')
      await sellHere(page, code)
      await expect(page.getByTestId('trade-toast')).toContainText(/^Sold 1 /, { timeout: 60_000 })
      await expect(page.getByTestId('trade-face')).toHaveAttribute('data-face', 'buy', { timeout: 60_000 })
      await expect(board.locator(`[data-testid="trade-good"][data-good="${code}"]`)).toHaveAttribute('data-units', '0', { timeout: 60_000 })

      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
    })
  })
}
