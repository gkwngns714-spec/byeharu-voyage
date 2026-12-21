// HQ, OPENED IN PLACE (renewal slice 3, 2026-12-05: the Office and its City face are gone). Invest and Report are HQ's sheets
// (app/HqSheet.tsx), and the city's buildings are HQ's doors (features/city/PlaceFace.tsx: hall, market, production, port, inn).
// A spec reaches them as a link does: the route changed in place (as the router would take it, never a reload), then the sheet or
// the fold it asks for. A place is returned only once it has drawn its first read (`settled`).
import { expect, type Page } from '@playwright/test'
import { settled, WORLD_BOOT_MS } from './appReady.fixture'
import { hiddenAtLaunch } from './launchList.fixture'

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
  // the doors are HQ's plates, hidden at launch (src/app/launchList.ts `plates`; the hall is `townHall` too): hidden, an address that
  // names one opens HQ itself, so a test that needs the place is skipped until the plates are shown
  hiddenAtLaunch('plates', ...(place === 'hall' ? (['townHall'] as const) : []))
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
  const bill = page.getByTestId('good-detail')
  await expect(bill).toBeVisible({ timeout: 60_000 })
  expect(page.url(), 'the Buy / Sell press left the page it was pressed on').toBe(before)
  const buying = (await bill.getAttribute('data-side')) === 'buy' && (await bill.getAttribute('data-sell-at')) === null
  // A BUY WHERE SHE LIES IS THE BASKET'S (owner row 408, 2026-12-08): the good pressed stands in her basket over its bill; its count,
  // then the basket's one press. A sale is the bill's own.
  const figure = buying ? page.locator(`[data-testid="basket-line"][data-good="${await bill.getAttribute('data-good')}"]`).getByTestId('stepper-figure') : bill.getByTestId('stepper-figure')
  const act = page.getByTestId(buying ? 'basket-go' : 'trade-act')
  await expect(figure).toBeVisible({ timeout: 60_000 })
  await figure.click()
  await figure.fill(String(n))
  await figure.press('Enter')
  await expect(act).toBeEnabled({ timeout: 60_000 })
  const toast = page.getByTestId('trade-toast').waitFor({ state: 'visible', timeout: 60_000 })
  await act.click()
  await toast
}
