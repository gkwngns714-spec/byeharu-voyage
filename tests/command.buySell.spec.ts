import { test, expect } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { closeGood, openGood, toFace, typeCount } from './deskMap.fixture'

// BUY 1 WHERE SHE LIES, THEN SELL IT BACK (UX plan 2026-12-15, slice B5): the goods are rows; Add, the count in the good's tray, the bill
// line's one Buy; then Sell all.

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
      // THE GOODS: the docked city's, one row or crate per good, its price on it; no map, no cross-city list
      const board = face.getByTestId('trade-board')
      const goods = board.locator('[data-testid="trade-good"][data-buy]')
      await expect(goods.first()).toBeVisible({ timeout: 120_000 })
      expect(await goods.count()).toBeGreaterThan(2)
      await expect(goods.first()).toContainText(/Buy \d/)
      await expect(page.getByTestId('trade-map')).toHaveCount(0)

      const code = (await goods.first().getAttribute('data-good'))!

      // BUY: the good's Add press, its count with Max in its tray, the cost, and the basket's one press
      const add = face.locator(`[data-testid="basket-add"][data-good="${code}"]`)
      await add.evaluate((e) => e.scrollIntoView({ block: 'center' }))
      await expect(add).toHaveText('Add')
      await add.click()
      const tray = await openGood(face, code, 'buy')
      await expect(tray.getByRole('button', { name: 'Max', exact: true })).toBeVisible({ timeout: 60_000 })
      await typeCount(page, 1)
      await expect(tray.getByTestId('stepper-figure')).toHaveValue('1')
      await expect(add).toHaveText('×1')
      await closeGood(page)
      const act = page.getByTestId('basket-go')
      await expect(act).toHaveText('Buy')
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
      // a refused sale is named on its line (sell-line-refusal) or on the bill line (bill-refusal) and never toasts
      const refusal = page.getByTestId('sell-line-refusal').or(page.getByTestId('bill-refusal'))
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
