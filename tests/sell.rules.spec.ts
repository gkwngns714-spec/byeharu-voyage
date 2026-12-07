import { expect, test } from '@playwright/test'
import { reachable, ready } from './appReady.fixture'
import { openHqPlace, tradeOnDesk } from './desk.fixture'
import { buyHere, findCarry, openGood, sailAndSell } from './deskMap.fixture'

// ════════════════════════════════════════════════════════════════════════════════════════════════════
// WHERE A GOOD IS SOLD (owner, 2026-12-07, row 401)
// ════════════════════════════════════════════════════════════════════════════════════════════════════
//
// "if it is carried on ship, it shouldn't have ability to sell, since it is outside city. if it is in storage, i should be able to
// sell this."
//
//   1. IN STORAGE: HQ's Production, a stored line's tray has Take on board and Sell. Sell shows the sale's own dry run (what it sells
//      for; what it cost only where it was bought) and one press sells that count at this city's market: the line holds that many
//      fewer, her purse that much more. No ship is asked by the sale (cmd.sell_stored, 0548).
//   2. AT SEA: a fleet under sail carrying a good has no Sell press on its bill; the bill says "At sea. Sell in port." and still names
//      the city's price. (In port she sells where she lies, as before: tests/command.buySell.spec.ts, tests/command.sellCargo.spec.ts.)

test.use({ locale: 'en-US', viewport: { width: 1440, height: 900 } })

const GOOD = 'silk-cloth'

test('a stored good is sold at its city from HQ Storage: the dry run, one press, the line and the count', async ({ page, request, baseURL }) => {
  test.setTimeout(480_000)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}: run a preview (or set PLAYWRIGHT_BASE_URL) and re-run`)
  // buy a lot at HQ's Market
  await page.goto('city')
  await ready(page)
  await openHqPlace(page, 'market')
  const card = page.locator(`[data-testid="trade-good"][data-good="${GOOD}"]`)
  await expect(card).toBeVisible({ timeout: 60_000 })
  await card.getByRole('button').filter({ hasText: /^buy/i }).first().click()
  await tradeOnDesk(page, 5)
  await page.goBack()
  await expect(page.getByTestId('good-detail')).toHaveCount(0, { timeout: 30_000 })

  // put 4 in storage (the one mover, STORE)
  await openHqPlace(page, 'production')
  await expect(page.getByTestId('port-production')).toBeVisible({ timeout: 60_000 })
  await expect(page.getByTestId('city-load-host')).toHaveCount(0, { timeout: 60_000 })
  await page.getByTestId(`storage-put-${GOOD}`).scrollIntoViewIfNeeded()
  await page.getByTestId(`storage-put-${GOOD}`).click()
  const tray = page.getByTestId('good-panel')
  await expect(tray).toBeVisible()
  await tray.getByTestId('storage-qty').getByTestId('stepper-figure').fill('4')
  await tray.getByTestId('storage-qty').getByTestId('stepper-figure').press('Enter')
  await expect(tray.getByTestId('storage-act')).toBeEnabled({ timeout: 20_000 })
  await tray.getByTestId('storage-act').click()
  await expect(tray).toHaveCount(0, { timeout: 30_000 })
  const line = page.getByTestId(`storage-take-${GOOD}`)
  await expect(line).toContainText(/4 unit/, { timeout: 30_000 })

  // THE STORED LINE: its press opens the one good panel (owner row 406, Leg 2); Sell is one of its four actions, the sale's own dry run
  await line.click()
  await expect(tray).toBeVisible()
  const actions = tray.getByTestId('good-actions')
  await expect(actions).toBeVisible()
  await actions.getByText('Sell', { exact: true }).click()
  const act = tray.getByTestId('storage-sell-act')
  await expect(act).toBeVisible()
  await tray.getByTestId('storage-qty').getByTestId('stepper-figure').fill('3')
  await tray.getByTestId('storage-qty').getByTestId('stepper-figure').press('Enter')
  await expect(act).toHaveText(/^Sell 3 units$/, { timeout: 30_000 })
  const total = tray.getByTestId('storage-sell-total')
  await expect(total).toHaveAttribute('data-total', /^\d/, { timeout: 30_000 })
  const sells = Number(await total.getAttribute('data-total'))
  expect(sells).toBeGreaterThan(0)
  // a bought line says what it cost
  await expect(tray.getByTestId('storage-sell-bought')).toContainText(/\d/)
  await expect(act).toBeEnabled({ timeout: 20_000 })

  // ONE PRESS sells that count here: said, and the line holds 3 fewer
  await act.click()
  const sold = tray.getByTestId('storage-sold')
  await expect(sold).toBeVisible({ timeout: 60_000 })
  await expect(sold).toHaveAttribute('data-units', '3')
  await expect(sold).toContainText(/^Sold 3 units /)
  await expect(tray.getByTestId('storage-sell-refusal')).toHaveCount(0)
  await expect(line).toContainText(/1 unit/, { timeout: 30_000 })
  await expect(tray.getByTestId('storage-sell-kept')).toContainText(/1 unit/)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
})

test('at sea her cargo has no Sell press: the bill says to sell in port', async ({ page, request, baseURL }) => {
  test.setTimeout(480_000)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}: run a preview (or set PLAYWRIGHT_BASE_URL) and re-run`)
  await page.goto('command')
  await ready(page)
  const face = page.getByTestId('desk-trade')
  const board = face.getByTestId('trade-board')
  // a good bought here that another harbour deals in, then the trip there with it aboard (in port she may: Sail & sell)
  const { code, city } = await findCarry(page)
  await buyHere(page, code)
  await sailAndSell(page, code, city)
  await expect(board).toHaveAttribute('data-docked', 'false', { timeout: 60_000 })

  // UNDER SAIL, the good's Sell side: the city's price is named, and there is no press that sells
  await face.locator(`[data-testid="city-chip"][data-port="${city}"]`).click()
  await expect(board).toHaveAttribute('data-city', city)
  await openGood(face, code, 'sell')
  // THE SELL FACE says so at its head, and has neither a tick nor the hold's one press (owner row 406, Leg 1: Sell all is a port's)
  await expect(page.getByTestId('sell-at-sea')).toHaveText('At sea. Sell in port.')
  await expect(page.getByTestId('sell-go')).toHaveCount(0)
  await expect(page.getByTestId('sell-tick')).toHaveCount(0)
  const bill = page.getByTestId('good-detail')
  await expect(bill).toHaveAttribute('data-side', 'sell')
  await expect(bill.getByTestId('trade-sell-in-port')).toHaveText('At sea. Sell in port.', { timeout: 60_000 })
  await expect(page.getByTestId('trade-act')).toHaveCount(0)
  await expect(bill.getByTestId('good-detail-price')).toContainText(/\d/, { timeout: 60_000 })
})
