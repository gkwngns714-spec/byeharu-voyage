import { test, expect } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { openGood } from './deskMap.fixture'
import { awayPorts, closePrices, holdGood, holdPrices, openHold as openHoldOf, sellFromHold, serveSeenPrices } from './seenPrices.fixture'

// 2026-12-03 (the port renewal): HER CARGO IS THE "SELL" ROW / CRATE (her hold). 2026-12-07 (owner row 406, the convenience plan's Leg 3):
// a good in her hold has Sell (where she lies) and Prices, the ONE Prices table (live/prices/PriceTable.tsx; it replaced the hold's
// own list of places). A city pressed there is that city in hand and that good's sale; every near city bids for what she carries;
// selling where she lies is one press. The table is lit here (`seen_prices_enabled`, tests/seenPrices.fixture.ts).
// The map left Trade (a route is drawn on the bill's small chart), so the map's glide is no longer pinned here.

test.use({ locale: 'en-US' })

const SIZES = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
] as const

for (const size of SIZES) {
  test.describe(`Sell cargo at ${size.width}×${size.height}`, () => {
    test.use({ viewport: size })

    test('Sell opens on her cargo, a place pressed is that sale, every near city bids, and Here sells all in one press', async ({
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
      await openGood(face, code, 'buy')
      const bill = page.getByTestId('good-detail')
      await bill.getByTestId('stepper-figure').fill('1')
      await bill.getByTestId('stepper-figure').press('Enter')
      const here = (await page.getByTestId('trade-act-here').count()) > 0 ? page.getByTestId('trade-act-here') : page.getByTestId('trade-act')
      await expect(here).toBeEnabled({ timeout: 60_000 })
      await here.click()
      await expect(page.getByTestId('trade-toast')).toContainText(/^Bought 1 /, { timeout: 60_000 })

      // HER HOLD: the Sell row / crate lists the good, with Sell where she lies and its Prices: every known city, each with what it pays
      const openHold = () => openHoldOf(page)
      const block = await holdGood(page, code)
      await expect(block.getByTestId('cargo-sell')).toHaveAttribute('data-port', 'LIS')
      const table = await holdPrices(page, code)
      await expect(table.locator('[data-testid="price-row"][data-port="LIS"]').getByTestId('price-row-away')).toContainText('Here')
      const prices = await table.getByTestId('price-row-sell').allInnerTexts()
      expect(prices.length).toBeGreaterThan(1)
      for (const p of prices) expect(p).toMatch(/\d/)
      const others = await awayPorts(table)
      await closePrices(page)

      // A PLACE PRESSED: that city in hand, that good's sale (Sail & sell, or the word that says why not)
      if (others.length > 0) {
        const to = await sellFromHold(page, code, others[0])
        await expect(board).toHaveAttribute('data-city', to)
        await expect(bill).toHaveAttribute('data-city', to)
        await expect(bill).toHaveAttribute('data-good', code)
        await expect(bill).toHaveAttribute('data-side', 'sell')
        const act = page.getByTestId('trade-act')
        await expect(act).toHaveAttribute('data-act', 'sail-sell')
        await expect(act).toHaveText(/Sail & sell|Too far|Cargo full|Shut|No money/, { timeout: 60_000 })
        if (!(await act.isEnabled())) await expect(bill.getByTestId('trade-why').or(bill.getByRole('note'))).toBeVisible()
      }

      // EVERY NEAR CITY BIDS for what she carries
      const chips = face.getByTestId('city-chip')
      const near = (await chips.evaluateAll((es) => es.map((e) => e.getAttribute('data-port') ?? ''))).filter((c) => c && c !== 'LIS')
      expect(near.length).toBeGreaterThan(3)
      for (const c of near.slice(0, 5)) {
        await face.locator(`[data-testid="city-chip"][data-port="${c}"]`).click()
        await expect(board).toHaveAttribute('data-city', c)
        await expect(board).toHaveAttribute('data-docked', 'false')
        // its bill on the Sell side names this city's bid (the quay's own, or world.price_why's for a good it does not list)
        await openGood(face, code, 'sell')
        await expect(page.getByTestId('good-detail').getByTestId('good-detail-price'), `${c} bids for ${code}`).toContainText(/\d/, { timeout: 60_000 })
      }

      // HERE: back at Lisbon, the hold's Here place sells it where she lies, in one press
      await face.locator('[data-testid="city-chip"][data-port="LIS"]').click()
      await expect(board).toHaveAttribute('data-city', 'LIS')
      await openHold()
      await block.getByTestId('cargo-sell').click()
      await expect(bill).toHaveAttribute('data-city', 'LIS')
      const act = page.getByTestId('trade-act')
      await expect(act).toHaveAttribute('data-act', 'sell')
      await expect(bill.getByTestId('stepper-figure')).toHaveValue('1')
      await expect(act).toBeEnabled({ timeout: 60_000 })
      await act.click()
      await expect(page.getByTestId('trade-toast')).toContainText(/^Sold 1 /, { timeout: 60_000 })
      await openHold()
      await expect(page.getByTestId('trade-hold-bill').getByTestId('cargo-best-empty')).toBeVisible({ timeout: 60_000 })

      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
    })
  })
}
