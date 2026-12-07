// HQ, OPENED IN PLACE (renewal slice 3, 2026-12-05: the Office and its City face are gone). Invest and Report are HQ's sheets
// (app/HqSheet.tsx), and the city's buildings are HQ's doors (features/city/PlaceFace.tsx: hall, market, production, port, inn).
// A spec reaches them as a link does: the route changed in place (as the router would take it, never a reload), then the sheet or
// the fold it asks for. A place is returned only once it has drawn its first read (`settled`).
import { expect, type Page } from '@playwright/test'
import { settled, WORLD_BOOT_MS } from './appReady.fixture'

/** Change the route in place to `/city?<query>`, as a link inside the game does. */
async function toHq(page: Page, query: string): Promise<void> {
  await page.evaluate((q) => {
    history.pushState({}, '', `${location.pathname.replace(/\/[^/]*$/, '')}/city?${q}`)
    dispatchEvent(new PopStateEvent('popstate'))
  }, query)
}

/** One of HQ's books, as its sheet over HQ: Invest or Report. */
export async function openHqSheet(page: Page, sheet: 'invest' | 'report'): Promise<void> {
  await toHq(page, `sheet=${sheet}`)
  await expect(page.getByTestId(`hq-sheet-${sheet}`)).toBeVisible({ timeout: WORLD_BOOT_MS })
}

/** MY MONEY (owner row 405, 2026-12-07): the profit by section, by place and by day stood on HQ's Report until the Report became the
 *  voyage log; it is Stats > Me's card now (features/stats/MyMoney.tsx). Reached as a link reaches it: the route changed in place. */
export async function openMyMoney(page: Page): Promise<void> {
  await page.evaluate(() => {
    history.pushState({}, '', `${location.pathname.replace(/\/[^/]*$/, '')}/stats?face=me`)
    dispatchEvent(new PopStateEvent('popstate'))
  })
  await expect(page.getByTestId('stats-money')).toBeVisible({ timeout: WORLD_BOOT_MS })
}

/** One of HQ's doors, folded open under the picture, on the city in hand. */
export async function openHqPlace(page: Page, place: 'hall' | 'market' | 'production' | 'port' | 'inn'): Promise<void> {
  await toHq(page, `place=${place}`)
  const panel = page.locator(`[data-testid="city-open-panel"][data-place="${place}"]`)
  await expect(panel).toBeVisible({ timeout: WORLD_BOOT_MS })
  await settled(panel)
}

/** THE TRADE SHEET, IN PLACE (2026-11-24, simplify S1; src/app/HqSheet.tsx): a Buy or Sell pressed on the HQ Market opens THE trade sheet over the page it was pressed on, on that city, that good and that side — the URL does
 *  not move. This waits for the sheet and runs the trade there (`n` units), the press a player makes: the count, the one big button,
 *  the toast. The sheet stays open after a trade where she lies; the browser's back (or its ✕, or Escape) closes it.
 *  (The name is X1's, kept so S3's specs read it unchanged until S3 renames it.) */
export async function tradeOnDesk(page: Page, n = 1): Promise<void> {
  const before = page.url()
  const figure = page.getByTestId('good-detail').getByTestId('stepper-figure')
  await expect(figure).toBeVisible({ timeout: 60_000 })
  expect(page.url(), 'the Buy / Sell press left the page it was pressed on').toBe(before)
  await figure.fill(String(n))
  await figure.press('Enter')
  await expect(page.getByTestId('trade-act')).toBeEnabled({ timeout: 60_000 })
  // the toast stands 3.2 s: it is watched from BEFORE the press, in the page, so a busy tab (the world read back after the trade) cannot
  // show and drop it between two polls from here (seen once at 390 with two workers)
  const toast = page.getByTestId('trade-toast').waitFor({ state: 'visible', timeout: 60_000 })
  await page.getByTestId('trade-act').click()
  await toast
}
