import { test, expect, type Page } from '@playwright/test'
import { reachable, ready } from './appReady.fixture'
import { buyHere, closeGood } from './deskMap.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// TRADE'S PAGE AND ITS TRAY (UX plan 2026-12-15, slice B5: docs/design/ux-review-2026-12-15/PLAN.md §7 "Trade")
// ═══════════════════════════════════════════════════════════════════════════════════════════════
// The page is one list of rows; a good pressed opens its tray OVER it, and nothing on the page moves for it: on a phone the tray stands at
// the foot, on a desk over the place's column, never over the goods. The same row, Back, Escape and the ✕ close it; the tab stays.
// (It replaces the port renewal's unfolding bill and its third column, 2026-12-03.)

const SIZES = [
  { width: 390, height: 844 },
  { width: 1440, height: 731 },
] as const

async function open(page: Page) {
  await page.goto('command')
  await ready(page)
  await expect(page.locator('[data-testid="trade-good"][data-buy]').nth(3)).toBeVisible({ timeout: 120_000 })
  await page.waitForTimeout(500)
}

/** Where every row and the bill line stand on the glass, and how long the page is. */
const places = (page: Page) =>
  page.evaluate(() => ({
    rows: [...document.querySelectorAll('[data-testid="trade-good"], [data-testid="basket"], [data-testid="city-chips"], [data-testid="trade-face"]')].map((e) => {
      const r = e.getBoundingClientRect()
      return [r.x, r.y, r.width, r.height].map(Math.round).join()
    }),
    page: document.querySelector('[data-testid="desk-trade"]')!.scrollHeight,
  }))
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)

for (const size of SIZES) {
  const phone = size.width < 1024
  test.describe(`Trade at ${size.width}×${size.height}`, () => {
    test.use({ locale: 'en-US', viewport: size })

    test("a good's tray stands over the page: nothing moves; the row, Back, Escape and the ✕ close it", async ({ page, request, baseURL }) => {
      test.setTimeout(420_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await open(page)
      const face = page.getByTestId('desk-trade')
      const tray = page.getByTestId('good-tray')
      const rows = face.getByTestId('trade-good')

      // NO SCROLL BOX IN THE PAGE: the page (desk-trade) is the one thing that scrolls
      const boxes = await face.evaluate((root) =>
        [...root.querySelectorAll('*')]
          .filter((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 1)
          .map((e) => e.getAttribute('data-testid') ?? e.className.toString().slice(0, 40)),
      )
      expect(boxes, 'a box inside the Trade page scrolls by itself').toEqual([])
      expect(await sideways(page), 'sideways scroll').toBe(false)
      await expect(tray, 'a tray opened by itself').toHaveCount(0)

      const still = await places(page)
      const press = rows.nth(phone ? 0 : 2)
      const code = (await press.getAttribute('data-good'))!
      await press.click()
      await expect(tray).toHaveAttribute('data-good', code)
      await page.waitForTimeout(400) // the slide has ended
      expect(await places(page), 'a good pressed moved the page').toEqual(still)
      // at the foot on a phone, the bill line in sight over it; over the place's column on a desk, the goods all in sight
      const box = (await tray.boundingBox())!
      const bill = (await page.getByTestId('basket').boundingBox())!
      if (phone) expect(bill.y + bill.height, 'the tray covers the bill line').toBeLessThanOrEqual(box.y + 1)
      else {
        const goods = (await page.getByTestId('trade-board').boundingBox())!
        expect(goods.x + goods.width, 'the tray covers the goods').toBeLessThanOrEqual(box.x + 1)
      }
      // no press that buys or sells in it, and no other brass press
      await expect(tray.getByTestId('stepper-figure')).toBeVisible({ timeout: 60_000 })
      await expect(tray.locator('.bv-brass-face')).toHaveCount(0)

      // BACK, ESCAPE AND THE ✕ each close it, and the tab stays
      await page.goBack()
      await expect(tray).toHaveCount(0)
      await press.click()
      await expect(tray).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(tray).toHaveCount(0)
      await press.click()
      await closeGood(page)
      if (!phone) {
        // the rows stay in reach beside the tray: another row changes what it names, the same row closes it
        await press.click()
        await expect(tray).toHaveAttribute('data-good', code)
        const other = rows.nth(1)
        await other.click()
        await expect(tray).toHaveAttribute('data-good', (await other.getAttribute('data-good'))!)
        await other.click()
        await expect(tray).toHaveCount(0)
      }
      await expect(page).toHaveURL(/\/command$/)
      expect(await places(page), 'the page did not stand still').toEqual(still)
    })

    test('Trade opens on Buy with an empty hold and on Sell with cargo', async ({ page, request, baseURL }) => {
      test.setTimeout(420_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await open(page)
      const tabs = page.getByTestId('trade-face')
      await expect(tabs).toHaveAttribute('data-face', 'buy')
      await buyHere(page, (await page.locator('[data-testid="trade-good"][data-buy]').first().getAttribute('data-good'))!, 1)
      await expect(page.locator('[data-testid="trade-good"][data-units="1"]')).toHaveCount(1, { timeout: 60_000 })
      // a purchase leaves her on Buy; the next visit opens on her hold
      await expect(tabs).toHaveAttribute('data-face', 'buy')
      await page.getByTestId('nav-cell-/fleets').click()
      await page.getByTestId('nav-cell-/command').click()
      await expect(tabs).toHaveAttribute('data-face', 'sell', { timeout: 60_000 })
      await expect(page.getByTestId('sell-line')).toHaveCount(1)
    })
  })
}
