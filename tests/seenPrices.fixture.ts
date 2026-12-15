// THE SHIPPED WORLD WITH THE PRICES TABLE LIT (0563, `seen_prices_enabled`; owner row 406, the convenience plan's Leg 3), and the presses
// a spec makes in it. The switch is dark in the shipped image until the owner lights it in production; a good's Prices
// press stands in its tray only while it is lit.

import { expect, type Locator, type Page } from '@playwright/test'
import { openGood } from './deskMap.fixture'
import { sendTray } from './sendTray.fixture'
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

/** Her hold open, and the good's tray (its count where she lies, and its Prices). */
export async function holdGood(page: Page, code: string): Promise<Locator> {
  return openGood(page.getByTestId('desk-trade'), code, 'sell')
}

/** The Prices table of a good in her hold, open and answered, nearest city first (where she lies, then the rest). */
export async function holdPrices(page: Page, code: string): Promise<Locator> {
  await (await holdGood(page, code)).getByTestId('good-tray-prices').click()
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

/** A CITY OF HER HOLD'S PRICES PRESSED, AND SAIL HERE: the good's Prices table, that city's row (`port`; absent: the nearest she does not
 *  lie in), and its Sail here. The one Send opens on the Map with that city as its stop. Returns the city. */
export async function sailFromHold(page: Page, code: string, port?: string): Promise<string> {
  const table = await holdPrices(page, code)
  const to = port ?? (await awayPorts(table))[0]
  expect(to, 'her hold knows no price in another city').toBeTruthy()
  await table.locator(`[data-testid="price-row"][data-port="${to}"]`).click()
  const place = table.getByTestId('price-place').getByTestId('place')
  await expect(place).toHaveAttribute('data-port', to)
  await place.getByTestId('place-sail').click()
  await expect(page.getByTestId('prices-panel')).toHaveCount(0)
  await expect(sendTray(page).getByTestId('week-stop').last()).toHaveAttribute('data-port', to, { timeout: 120_000 })
  return to
}
