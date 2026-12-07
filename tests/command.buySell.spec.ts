import { test, expect } from '@playwright/test'
import { openDetail, ready, reachable } from './appReady.fixture'
import { openGood, toFace } from './deskMap.fixture'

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

      // A GOOD PRESSED: its bill, with the price's past under Details. It has no press that buys the good where she lies (owner row 408,
      // 2026-12-08, "Buy paths = basket only"): a trip's bill has its one press, Buy & sell; a good with no trip is its facts alone
      const code = (await goods.first().getAttribute('data-good'))!
      await openGood(face, code, 'buy')
      const bill = page.getByTestId('good-detail')
      await expect(bill).toHaveAttribute('data-side', 'buy')
      await expect(page.getByTestId('trade-act-here')).toHaveCount(0)
      await expect(page.locator('[data-testid="trade-act"][data-act="buy"]')).toHaveCount(0)
      if ((await bill.getByTestId('bill-more-fold').count()) === 0) await bill.getByTestId('bill-more').click()
      await expect(bill.getByTestId('span-picker')).toBeVisible()
      await expect(bill.getByTestId('price-chart').or(bill.getByTestId('trend-empty'))).toBeVisible({ timeout: 60_000 })

      // BUY: the good's Add press, its count with Max in the basket, the cost, and the basket's one press
      const add = face.locator(`[data-testid="basket-add"][data-good="${code}"]`)
      await add.evaluate((e) => e.scrollIntoView({ block: 'center' }))
      await expect(add).toHaveText('Add')
      await add.click()
      const inBasket = page.locator(`[data-testid="basket-line"][data-good="${code}"]`)
      await expect(inBasket.getByRole('button', { name: 'Max', exact: true })).toBeVisible({ timeout: 60_000 })
      await inBasket.getByTestId('stepper-figure').click()
      await inBasket.getByTestId('stepper-figure').fill('1')
      await inBasket.getByTestId('stepper-figure').press('Enter')
      await expect(inBasket.getByTestId('stepper-figure')).toHaveValue('1')
      await expect(add).toHaveText('×1')
      const act = page.getByTestId('basket-go')
      await expect(act).toHaveText('Buy 1 good')
      await expect(page.getByTestId('basket-cost').locator('[data-figure]')).toHaveText(/\d/, { timeout: 60_000 })
      await expect(act).toBeEnabled({ timeout: 60_000 })
      await act.click()
      await expect(page.getByTestId('trade-toast')).toContainText(/^Bought 1 /, { timeout: 60_000 })
      const row = board.locator(`[data-testid="trade-good"][data-good="${code}"]`)
      await expect(row).toHaveAttribute('data-units', '1', { timeout: 60_000 })

      // SELL: the Sell face opens on her hold, the good ticked at all of it; one press sells it and leaves none aboard
      await toFace(face, 'sell')
      const line = page.locator(`[data-testid="sell-line"][data-good="${code}"]`)
      await expect(line).toHaveAttribute('data-qty', '1', { timeout: 60_000 })
      const sellAct = page.getByTestId('sell-go')
      await expect(sellAct).toHaveText('Sell all')
      await expect(sellAct).toBeEnabled({ timeout: 60_000 })
      await sellAct.click()
      // a refused sale is named on its line (sell-line-refusal) or under the press (sell-refusal) and never toasts
      const refusal = page.getByTestId('sell-line-refusal').or(page.getByTestId('sell-refusal'))
      await expect(page.getByTestId('trade-toast').filter({ hasText: /^Sold 1 / }).or(refusal).first()).toBeVisible({ timeout: 60_000 })
      if ((await refusal.count()) > 0) throw new Error(`the sale was refused: ${await refusal.first().innerText()}`)
      // the hold is empty: she is back on Buy, and the good's row carries none
      await expect(page.getByTestId('trade-face')).toHaveAttribute('data-face', 'buy', { timeout: 60_000 })
      await expect(row).toHaveAttribute('data-units', '0', { timeout: 60_000 })

      // no sideways scroll
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
    })
  })
}
