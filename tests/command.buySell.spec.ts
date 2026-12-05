import { test, expect } from '@playwright/test'
import { openDetail, ready, reachable } from './appReady.fixture'
import { openGood } from './deskMap.fixture'

// 2026-12-03 (the port renewal, b-port.md): the goods are rows (phone) or crates (desk), and a good pressed opens its BILL — on paper, in
// the page. A trip's bill has two presses: the brass "Buy & sell" and the brass outline "Buy" (here only); a good she carries and this
// city buys has a Buy / Sell switch over its bill. The behaviour pinned is the same: buy 1 here, then sell it back.

test.use({ locale: 'en-US' })

const SIZES = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
] as const

for (const size of SIZES) {
  test.describe(`Trade at ${size.width}×${size.height}`, () => {
    test.use({ viewport: size })

    test("the docked city's goods: Buy 1 here, then Sell it back", async ({ page, request, baseURL }) => {
      test.setTimeout(480_000)
      test.skip(
        !(await reachable(request, baseURL ?? '')),
        `nothing served at ${baseURL} — run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL) and re-run`,
      )
      await page.goto('command')
      await ready(page)
      const face = page.getByTestId('desk-trade')
      await expect(face).toBeVisible()
      // THE SHIP stands in the Orders fold (row 233): cargo, crew, stores — from the readings FLEETS already draws
      await openDetail(page, 'command-queue')
      const ship = face.getByTestId('buy-ship')
      await expect(ship).toBeVisible()
      await expect(ship.getByTestId('buy-ship-crew')).toContainText(/\d+ · room \d+/)
      await expect(ship.getByTestId('buy-ship-stores')).toContainText(/\d/)
      await page.getByTestId('command-queue').click()
      await expect(page.getByTestId('command-queue-page')).toHaveCount(0)

      // THE GOODS: the docked city's, one row or crate per good, its price on it; no map, no cross-city list
      const board = face.getByTestId('trade-board')
      const goods = board.locator('[data-testid="trade-good"][data-buy]')
      await expect(goods.first()).toBeVisible({ timeout: 120_000 })
      expect(await goods.count()).toBeGreaterThan(2)
      await expect(goods.first()).toContainText(/Buy \d/)
      await expect(page.getByTestId('trade-map')).toHaveCount(0)

      // BUY: the good's bill — the amount with Max, the cost, and the plain Buy (a trip's outline, or the bill's one brass button)
      const code = (await goods.first().getAttribute('data-good'))!
      await openGood(face, code, 'buy')
      const bill = page.getByTestId('good-detail')
      await expect(bill).toHaveAttribute('data-side', 'buy')
      const act = (await page.getByTestId('trade-act-here').count()) > 0 ? page.getByTestId('trade-act-here') : page.getByTestId('trade-act')
      await expect(act).toHaveText('Buy')
      await expect(act).toHaveAttribute('data-act', 'buy')
      await expect(bill.getByRole('button', { name: 'Max', exact: true })).toBeVisible({ timeout: 60_000 })
      await bill.getByTestId('stepper-figure').fill('1')
      await bill.getByTestId('stepper-figure').press('Enter')
      await expect(bill.getByTestId('stepper-figure')).toHaveValue('1')
      await expect(bill.getByTestId('good-detail-total')).toContainText(/\d/, { timeout: 60_000 })
      // the price's past is under More
      await bill.getByTestId('bill-more').click()
      await expect(bill.getByTestId('span-picker')).toBeVisible()
      await expect(bill.getByTestId('price-chart').or(bill.getByTestId('trend-empty'))).toBeVisible({ timeout: 60_000 })
      await expect(act).toBeEnabled({ timeout: 60_000 })
      await act.click()
      await expect(page.getByTestId('trade-toast')).toContainText(/^Bought 1 /, { timeout: 60_000 })
      const row = board.locator(`[data-testid="trade-good"][data-good="${code}"]`)
      await expect(row).toHaveAttribute('data-units', '1', { timeout: 60_000 })

      // SELL: the same good, its Sell side; selling leaves none of it aboard
      await openGood(face, code, 'sell')
      const sell = page.getByTestId('good-detail')
      await expect(sell).toHaveAttribute('data-side', 'sell')
      await expect(sell.getByTestId('stepper-figure')).toHaveValue('1')
      const sellAct = page.getByTestId('trade-act')
      await expect(sellAct).toHaveText('Sell')
      await expect(sellAct).toBeEnabled({ timeout: 60_000 })
      await sellAct.click()
      // a refused sale is named by the bill (trade-tray-refusal) and never toasts: when it is, the failure says the server's words
      const refusal = page.getByTestId('trade-tray-refusal')
      await expect(page.getByTestId('trade-toast').filter({ hasText: /^Sold 1 / }).or(refusal)).toBeVisible({ timeout: 60_000 })
      if ((await refusal.count()) > 0) throw new Error(`the sale was refused: ${await refusal.first().innerText()}`)
      await expect(row).toHaveAttribute('data-units', '0', { timeout: 60_000 })

      // no sideways scroll
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
    })
  })
}
