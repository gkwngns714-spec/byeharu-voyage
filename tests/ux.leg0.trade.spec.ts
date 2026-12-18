import { test, expect, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { serveHqLit } from './hqLit.fixture'
import { SECOND_FLEET_SQL } from './twoFleets.fixture'
import { buyHere, closeGood, openGood, typeCount } from './deskMap.fixture'
import { formatArrival, formatArrivalIn, formatTripTime, formatRealShort, voyageDaysToRealMs } from '../src/lib/format'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// OWNER ROW 406, LEG 0 "REPAIR THE LOOP": TRADE (docs/design/ux-convenience-2026-12-07/PLAN.md)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
// The faults seen in the running game, each held here on the world they were seen on (the lit HQ world with a second fleet), on a
// phone (390×844) and a desk (1440×900):
//   T0  ONE TIME-TO-ARRIVE TEXT (pure): "12s", "11m", "1h 4m"; "due" once her hour has come, never "0s"; "soon" with no hour served.
//   Q1  A TYPED COUNT REACHES THE BILL AT ONCE: no Enter (typed 5, the bill showed the cost of 40).
//   Q2  A CLAMP SAYS SO: 99999 stops at the most, with its reason; 0 takes the good out of the basket.
//   Q3  A COUNT TYPED DOWN CAN BE RAISED AGAIN: Max goes back to the served most.
//   Q4  THE LAST CHOICE IS KEPT: after a buy the count is hers again, not Max.
//   F1  ANOTHER FLEET CHOSEN, THE BOARD IS HERS: a city pressed for one fleet does not stay in hand for the next.
//   P1  (phone) THE COUNT IS IN THE GOOD'S TRAY AND THE ONE BUTTON ON THE BILL LINE OVER IT, both on the glass (UX plan 2026-12-15, B5).
//   P2  (phone) SELL OPENS ON HER HOLD, its one press on the glass (Leg 1: the hold's "Here" row became the Sell face).
//   P3  (phone) NO DEAD END AFTER A SALE: no "No cargo" bill with a dead Sell.
// Nothing here compares a price with a number: only words, boxes, order, and a figure with itself.

const SIZES = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
] as const

const BUYABLE = '[data-testid="trade-good"][data-buy]'
const num = (s: string) => Number(s.replace(/\D/g, ''))

/** The first good of the city, in the basket, its tray open on its first count. */
async function openFirstGood(page: Page): Promise<string> {
  const face = page.getByTestId('desk-trade')
  const good = face.locator(BUYABLE).first()
  await expect(good).toBeVisible({ timeout: 120_000 })
  const code = (await good.getAttribute('data-good'))!
  const add = page.locator(`[data-testid="basket-add"][data-good="${code}"]`)
  await add.click()
  await expect(add).toHaveAttribute('data-qty', /[1-9]/, { timeout: 60_000 })
  await openGood(face, code, 'buy')
  await expect(page.getByTestId('basket-go')).toBeEnabled({ timeout: 60_000 })
  return code
}

test('T0 (pure): the one time-to-arrive text', () => {
  const now = 1_000_000
  expect(formatArrival(now + 12_000, now)).toBe('12s')
  expect(formatArrival(now + 660_000, now)).toBe('11m')
  expect(formatArrival(now + 3_840_000, now)).toBe('1h 4m')
  // her hour has come and the read that lands her has not: never "0s", never a minus
  expect(formatArrival(now + 400, now)).toBe('due')
  expect(formatArrival(now - 5_000, now)).toBe('due')
  expect(formatArrival(null, now)).toBe('soon')
  // inside a sentence
  expect(formatArrivalIn(now + 660_000, now)).toBe('in 11m')
  expect(formatArrivalIn(now - 1, now)).toBe('now')
  expect(formatArrivalIn(undefined, now)).toBe('soon')
  // a trip's time is the same text
  for (const d of [0.1, 0.7, 1, 40.8]) expect(formatTripTime(d)).toBe(formatRealShort(voyageDaysToRealMs(d)))
})

for (const size of SIZES) {
  const phone = size.width < 1024
  test.describe(`Leg 0, Trade at ${size.width}×${size.height}`, () => {
    test.use({ viewport: size })

    test('the count: typed live, clamps said, raised again, remembered after a buy', async ({ page, request, baseURL }) => {
      test.setTimeout(300_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await serveHqLit(page, { jobs: true, also: { name: 'two-fleets', sql: SECOND_FLEET_SQL } })
      await page.goto('command')
      await ready(page)
      const code = await openFirstGood(page)
      const tray = page.getByTestId('good-tray')
      const figure = tray.getByTestId('stepper-figure')
      const stepper = tray.locator('[data-stepper]').first()
      const total = page.getByTestId('basket-cost').locator('[data-figure]')
      const why = tray.getByTestId('stepper-why')
      const add = page.locator(`[data-testid="basket-add"][data-good="${code}"]`)
      // the most, as served: the chip's count
      await tray.locator('[data-stepper-jump="most"]').click()
      const most = num(await figure.inputValue())
      expect(most, 'the basket may take more than 5').toBeGreaterThan(5)
      // the bill's first figures have landed and stand still
      let before = ''
      await expect.poll(async () => { const was = before; before = await total.innerText(); return was === before }, { intervals: [1500], timeout: 60_000 }).toBe(true)

      // Q1: typed, no Enter
      await figure.click()
      await figure.fill('5')
      await expect(total, 'the bill did not follow the typed count').not.toHaveText(before, { timeout: 30_000 })
      await expect(stepper).toHaveAttribute('data-value', '5')

      // Q2: clamps say so
      await figure.fill('99999')
      await expect(why).toHaveAttribute('data-cut', 'high')
      await expect(why).toHaveText(new RegExp(`^Max ${most.toLocaleString('en-US')}`))
      await figure.press('Enter')
      await expect(figure, 'the figure tidies to the most').toHaveValue(most.toLocaleString('en-US'))
      await figure.click()
      await figure.fill('0')
      await figure.press('Enter')
      await expect(add, 'a count of 0 is out of the basket').toHaveText('Add')
      await expect(page.getByTestId('basket-go')).toBeDisabled()

      // Q3: raised again by the chip, to the served most; its reason stands under the chips
      await tray.locator('[data-stepper-jump="most"]').click()
      await expect(figure).toHaveValue(most.toLocaleString('en-US'))
      await expect(why).toHaveText(new RegExp(`^Max ${most.toLocaleString('en-US')}: .+\\.$`))
      await tray.locator('[data-stepper-jump="half"]').click()
      await expect(figure).toHaveValue(Math.floor(most / 2).toLocaleString('en-US'))
      await expect(tray.locator('[data-stepper-jump="half"]')).toHaveAttribute('aria-pressed', 'true')

      // Q4: a count set by hand is kept through a buy
      await tray.locator('[data-stepper-jump="most"]').click()
      await typeCount(page, 5)
      await expect(stepper).toHaveAttribute('data-value', '5')
      await expect(stepper).toHaveAttribute('data-mode', '5')
      await expect(add).toHaveText('×5')
      await closeGood(page)
      await expect(page.getByTestId('basket-go')).toBeEnabled({ timeout: 60_000 })
      await page.getByTestId('basket-go').click()
      await expect(page.getByTestId('trade-toast')).toContainText(/^Bought 5 /, { timeout: 60_000 })
      await expect(page.locator(`[data-testid="trade-good"][data-good="${code}"]`), 'the five were not bought').toHaveAttribute('data-units', '5', { timeout: 60_000 })
      // the good bought has left the basket; her five is still her count: added again, it stands at five, not at the most
      await expect(add).toHaveText('Add')
      await add.click()
      await expect(add, 'the count went back to Max after the buy').toHaveText('×5', { timeout: 60_000 })
      await add.click()
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'the page scrolls sideways').toBe(true)
    })

    test('another fleet chosen: the board is the city she lies in', async ({ page, request, baseURL }) => {
      test.setTimeout(300_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await serveHqLit(page, { jobs: true, also: { name: 'two-fleets', sql: SECOND_FLEET_SQL } })
      await page.goto('command')
      await ready(page)
      const face = page.getByTestId('desk-trade')
      const board = face.getByTestId('trade-board')
      await expect(face.locator(BUYABLE).first()).toBeVisible({ timeout: 120_000 })
      const home = (await page.getByTestId('trade-place').getAttribute('data-port'))!
      const chip = face.getByTestId('city-chip').nth(1)
      const other = (await chip.getAttribute('data-port'))!
      await chip.click()
      await expect(board).toHaveAttribute('data-city', other)
      await page.getByTestId('fleet-head').first().click()
      await page.getByTestId('fleet-row').filter({ hasText: 'Segunda' }).click()
      await expect(page.getByTestId('fleet-head').first()).toContainText('Segunda')
      await expect(board, 'the board stayed on the city pressed for the other fleet').toHaveAttribute('data-city', home)
      await expect(board).toHaveAttribute('data-docked', 'true')
    })

    if (phone) {
      test('phone: the amount in the tray, the button over it; Sell opens on her hold; no dead end after a sale', async ({ page, request, baseURL }) => {
        test.setTimeout(300_000)
        test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
        await serveHqLit(page, { jobs: true, also: { name: 'two-fleets', sql: SECOND_FLEET_SQL } })
        await page.goto('command')
        await ready(page)
        const face = page.getByTestId('desk-trade')
        const code = await openFirstGood(page)
        const tray = page.getByTestId('good-tray')
        const nav = (await page.getByTestId('nav-bar').boundingBox())!
        const row = face.locator(`[data-testid="trade-good"][data-good="${code}"]`)

        // P1: the bill line and its one button, then the tray with the amount, all on the glass
        const top = async (l: import('@playwright/test').Locator) => (await l.boundingBox())!
        const stepper = await top(tray.locator('[data-stepper]').first())
        const act = await top(page.getByTestId('basket-go'))
        expect(stepper.y, 'the amount is not under the button').toBeGreaterThan(act.y + act.height)
        expect(stepper.y + stepper.height, 'the amount is under the tab bar').toBeLessThanOrEqual(nav.y)
        await closeGood(page)

        // buy two here, then her hold
        await buyHere(page, code, 2)
        await expect(row).toHaveAttribute('data-units', '2', { timeout: 60_000 })
        // P2 (2026-12-07, Leg 1: the hold's "Here" row became the Sell face): Sell opens on her hold, its one press on the glass
        await page.getByTestId('trade-face').evaluate((e) => e.scrollIntoView({ block: 'start' }))
        await page.getByTestId('trade-face').getByRole('tab', { name: 'Sell', exact: true }).click()
        const line = page.locator(`[data-testid="sell-line"][data-good="${code}"]`)
        await expect(line).toHaveAttribute('data-qty', '2', { timeout: 60_000 })
        const sell = page.getByTestId('sell-go')
        const sellBox = await top(sell)
        expect(sellBox.y + sellBox.height, 'Sell is under the tab bar').toBeLessThanOrEqual(nav.y)
        expect(sellBox.y, 'Sell is not above the lines of her hold').toBeLessThan((await top(line)).y)

        // P3: sell it all; she is not left on "No cargo" with a dead Sell: the hold empty, the face turns to Buy
        await expect(sell).toHaveText('Sell all')
        await expect(sell).toBeEnabled({ timeout: 60_000 })
        await sell.click()
        await expect(page.getByTestId('trade-face'), 'the face stayed on an empty Sell').toHaveAttribute('data-face', 'buy', { timeout: 60_000 })
        await expect(row, 'the sale did not land').toHaveAttribute('data-units', '0', { timeout: 60_000 })
        await expect(page.getByTestId('trade-units-none')).toHaveCount(0)
        await expect(page.getByTestId('sell-empty')).toHaveCount(0)
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'the page scrolls sideways').toBe(true)
      })
    }
  })
}
