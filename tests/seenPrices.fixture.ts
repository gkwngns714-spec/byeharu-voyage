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

/** Her hold open (Trade's Sell row / crate). */
export async function openHold(page: Page): Promise<void> {
  const hold = page.getByTestId('desk-trade').getByTestId('trade-hold')
  if ((await hold.getAttribute('aria-expanded')) !== 'true' && (await hold.getAttribute('aria-pressed')) !== 'true') await hold.click()
  await expect(page.getByTestId('trade-hold-bill')).toBeVisible()
}

/** The Prices panel closed by its own close, and gone (its slide out has ended). */
export async function closePrices(page: Page): Promise<void> {
  await page.getByTestId('prices-panel').getByTestId('tray-close').click()
  await expect(page.getByTestId('prices-panel')).toHaveCount(0)
}

/** Her hold open, and the good's row in it. */
export async function holdGood(page: Page, code: string): Promise<Locator> {
  await openHold(page)
  const block = page.getByTestId('trade-hold-bill').locator(`[data-testid="cargo-good"][data-good="${code}"]`)
  await expect(block).toBeVisible({ timeout: 60_000 })
  return block
}

/** The Prices table of a good in her hold, open and answered, nearest city first (where she lies, then the rest). */
export async function holdPrices(page: Page, code: string): Promise<Locator> {
  const block = await holdGood(page, code)
  await block.getByTestId('cargo-prices').click()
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
