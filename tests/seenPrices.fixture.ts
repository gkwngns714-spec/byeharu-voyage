// THE SHIPPED WORLD WITH THE PRICES TABLE LIT (0563, `seen_prices_enabled`; owner row 406, the convenience plan's Leg 3), and the presses
// a spec makes in it. The switch is dark in the shipped image until the owner lights it in production; the hold's places (where a good
// sells, Sail & sell there) are the Prices table's rows, so a spec that sells her cargo in another city needs it lit.

import { expect, type Locator, type Page } from '@playwright/test'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'

/** The patch itself, for a world that needs it beside another patch. */
export const SEEN_PRICES_SQL = `update public.world_config set value = 'true'::jsonb where key = 'seen_prices_enabled';`

/** Serve the shipped world with the Prices table lit to `page`. */
export async function serveSeenPrices(page: Page): Promise<void> {
  await serveWorldImage(page, await patchedWorldImage('seen-prices', async (pg) => void (await pg.exec(SEEN_PRICES_SQL))))
}

/** Her hold open: Trade's Sell face (owner row 406, Leg 1: where she lies her hold is one bill over its ticked lines; at another city, its rows). */
export async function openHold(page: Page): Promise<void> {
  const tabs = page.getByTestId('trade-face')
  await expect(tabs).toBeVisible({ timeout: 60_000 })
  if ((await tabs.getAttribute('data-face')) !== 'sell') await tabs.getByRole('tab', { name: 'Sell', exact: true }).click()
  await expect(tabs).toHaveAttribute('data-face', 'sell')
}

/** The Prices panel closed by its own close, and gone (its slide out has ended). */
export async function closePrices(page: Page): Promise<void> {
  await page.getByTestId('prices-panel').getByTestId('tray-close').click()
  await expect(page.getByTestId('prices-panel')).toHaveCount(0)
}

/** Her hold open, and the good's line in it, opened (its count, its bargain, where it sells best and its Prices press under it). Where
 *  she lies only: at another city her hold is the Sell face's rows, each opening its sale's bill (`holdPrices` presses the bill's). */
export async function holdGood(page: Page, code: string): Promise<Locator> {
  await openHold(page)
  const line = page.locator(`[data-testid="sell-line"][data-good="${code}"]`)
  await expect(line).toBeVisible({ timeout: 60_000 })
  const open = line.getByTestId('sell-line-open')
  if ((await open.getAttribute('aria-expanded')) !== 'true') await open.click()
  await expect(line.getByTestId('sell-line-amount')).toBeVisible()
  return line
}

/** The good's Prices press on her hold: its line's where she lies; at another city (her hold is the Sell face's rows) the bill's of
 *  the good's row, opened. */
async function holdPricesPress(page: Page, code: string): Promise<Locator> {
  await openHold(page)
  const board = page.getByTestId('desk-trade').getByTestId('trade-board')
  if ((await board.getAttribute('data-docked')) === 'true') return (await holdGood(page, code)).getByTestId('cargo-prices')
  const row = page.getByTestId('desk-trade').locator(`[data-testid="trade-good"][data-good="${code}"]`)
  await expect(row).toBeVisible({ timeout: 60_000 })
  if ((await row.getAttribute('data-on')) === null) await row.click()
  await expect(page.getByTestId('good-detail')).toHaveAttribute('data-good', code, { timeout: 60_000 })
  return page.getByTestId('bill-prices')
}

/** The Prices table of a good in her hold, open and answered, nearest city first (where she lies, then the rest). */
export async function holdPrices(page: Page, code: string): Promise<Locator> {
  await (await holdPricesPress(page, code)).click()
  const table = page.getByTestId('prices-panel').getByTestId('price-table')
  await expect(table).toHaveAttribute('data-ready', 'true', { timeout: 120_000 })
  await expect(table).toHaveAttribute('data-good', code)
  await table.getByTestId('price-sort-near').click()
  await expect(table).toHaveAttribute('data-sort', 'near')
  return table
}

/** The cities of an open Prices table she does not lie in, in the table's order. */
export async function awayPorts(table: Locator): Promise<string[]> {
  return table.locator('[data-testid="price-row"]:not([data-here])').evaluateAll((es) => es.map((e) => e.getAttribute('data-port') ?? ''))
}

/** A CITY OF HER HOLD'S PRICES PRESSED FOR A SALE: the good's Prices table, that city's row (`port`; absent: the nearest she does not lie
 *  in), and its Sell / Sail & sell. The panel closes and the good's sale at that city is the bill. Returns the city. */
export async function sellFromHold(page: Page, code: string, port?: string): Promise<string> {
  const table = await holdPrices(page, code)
  const to = port ?? (await awayPorts(table))[0]
  expect(to, 'her hold knows no price in another city').toBeTruthy()
  await table.locator(`[data-testid="price-row"][data-port="${to}"]`).click()
  await expect(table.getByTestId('price-place').getByTestId('place')).toHaveAttribute('data-port', to)
  await table.getByTestId('price-place-trade').click()
  await expect(page.getByTestId('prices-panel')).toHaveCount(0)
  await expect(page.getByTestId('good-detail')).toHaveAttribute('data-city', to, { timeout: 60_000 })
  return to
}
