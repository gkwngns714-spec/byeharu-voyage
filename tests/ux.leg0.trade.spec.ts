import { test, expect, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { serveHqLit } from './hqLit.fixture'
import { SECOND_FLEET_SQL } from './twoFleets.fixture'
import { buyHere } from './deskMap.fixture'
import { formatArrival, formatArrivalIn, formatTripTime, formatRealShort, voyageDaysToRealMs } from '../src/lib/format'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// OWNER ROW 406, LEG 0 "REPAIR THE LOOP": TRADE (docs/design/ux-convenience-2026-12-07/PLAN.md)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
// The faults seen in the running game, each held here on the world they were seen on (the lit HQ world with a second fleet), on a
// phone (390×844) and a desk (1440×900):
//   T0  ONE TIME-TO-ARRIVE TEXT (pure): "12s", "11m", "1h04m"; "due" once her hour has come, never "0s"; "soon" with no hour served.
//   Q1  A TYPED COUNT REACHES THE BILL AT ONCE: no Enter (typed 5, the bill showed the cost of 40).
//   Q2  A CLAMP SAYS SO: 99999 stops at the most, with its reason; 0 becomes 1 and says "At least 1".
//   Q3  A COUNT TYPED DOWN CAN BE RAISED AGAIN: Max goes back to the served most (a trip's stepper took the count for its ceiling).
//   Q4  THE LAST CHOICE IS KEPT: after a buy the count is hers again, not Max.
//   F1  ANOTHER FLEET CHOSEN, THE BOARD IS HERS: a city pressed for one fleet does not stay in hand for the next.
//   P1  (phone) THE AMOUNT AND THE BUTTON STAND UNDER THE GOOD'S NAME, the chart below them, and the button is on the glass.
//   P2  (phone) SELL OPENS ON HER HOLD, its one press on the glass (Leg 1: the hold's "Here" row became the Sell face).
//   P3  (phone) NO DEAD END AFTER A SALE: no "No cargo" bill with a dead Sell.
// Nothing here compares a price with a number: only words, boxes, order, and a figure with itself.

const SIZES = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
] as const

const BUYABLE = '[data-testid="trade-good"][data-buy]'
const num = (s: string) => Number(s.replace(/\D/g, ''))

async function openFirstGood(page: Page): Promise<string> {
  const face = page.getByTestId('desk-trade')
  const good = face.locator(BUYABLE).first()
  await expect(good).toBeVisible({ timeout: 120_000 })
  const code = (await good.getAttribute('data-good'))!
  await good.evaluate((e) => e.scrollIntoView({ block: 'start' }))
  if ((await good.getAttribute('data-on')) === null) await good.click()
  await expect(page.getByTestId('good-detail')).toHaveAttribute('data-good', code, { timeout: 60_000 })
  await expect(page.getByTestId('trade-act')).toBeEnabled({ timeout: 60_000 })
  return code
}

test('T0 (pure): the one time-to-arrive text', () => {
  const now = 1_000_000
  expect(formatArrival(now + 12_000, now)).toBe('12s')
  expect(formatArrival(now + 660_000, now)).toBe('11m')
  expect(formatArrival(now + 3_840_000, now)).toBe('1h04m')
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
      await serveHqLit(page, { served: true, jobs: true, also: { name: 'two-fleets', sql: SECOND_FLEET_SQL } })
      await page.goto('command')
      await ready(page)
      const code = await openFirstGood(page)
      const bill = page.getByTestId('good-detail')
      const figure = bill.getByTestId('stepper-figure')
      const total = bill.getByTestId('good-detail-total')
      const why = bill.getByTestId('stepper-why')
      const most = num(await figure.inputValue())
      expect(most, 'the trip opens on a count above 5').toBeGreaterThan(5)
      await expect(total).not.toHaveText(/—/, { timeout: 60_000 })
      // the bill's first figures have landed and stand still
      let before = ''
      await expect.poll(async () => { const was = before; before = await total.innerText(); return was === before }, { intervals: [1500], timeout: 60_000 }).toBe(true)

      // Q1: typed, no Enter
      await figure.click()
      await figure.fill('5')
      await expect(total, 'the bill did not follow the typed count').not.toHaveText(before, { timeout: 30_000 })
      await expect(page.locator('[data-stepper]').first()).toHaveAttribute('data-value', '5')

      // Q2: clamps say so
      await figure.fill('99999')
      await expect(why).toHaveAttribute('data-cut', 'high')
      await expect(why).toHaveText(new RegExp(`^Max ${most.toLocaleString('en-US')}`))
      await figure.press('Enter')
      await expect(figure, 'the figure tidies to the most').toHaveValue(most.toLocaleString('en-US'))
      await figure.click()
      await figure.fill('0')
      await expect(why).toHaveAttribute('data-cut', 'low')
      await expect(why).toHaveText('At least 1')
      await figure.press('Enter')
      await expect(figure).toHaveValue('1')

      // Q3: raised again by the chip, to the served most; its reason stands under the chips
      await bill.locator('[data-stepper-jump="most"]').click()
      await expect(figure).toHaveValue(most.toLocaleString('en-US'))
      await expect(why).toHaveText(new RegExp(`^Max ${most.toLocaleString('en-US')}: .+\\.$`))
      await bill.locator('[data-stepper-jump="half"]').click()
      await expect(figure).toHaveValue(Math.floor(most / 2).toLocaleString('en-US'))
      await expect(bill.locator('[data-stepper-jump="half"]')).toHaveAttribute('aria-pressed', 'true')

      // Q4: a count set by hand is kept through a buy
      // (from the most, so that 5 is a new figure in the box even where the half is 5)
      await bill.locator('[data-stepper-jump="most"]').click()
      await figure.click()
      await figure.fill('5')
      await figure.press('Enter')
      await expect(page.locator('[data-stepper]').first()).toHaveAttribute('data-value', '5')
      await expect(page.locator('[data-stepper]').first()).toHaveAttribute('data-mode', '5')
      await page.waitForTimeout(2500)
      // (2026-12-08, owner row 408: buying where she lies is the basket's) the good added to the basket opens on her last choice, the
      // five, and the basket's one press buys them
      const add = page.locator(`[data-testid="basket-add"][data-good="${code}"]`)
      await add.evaluate((e) => e.scrollIntoView({ block: 'center' }))
      await add.click()
      const inBasket = page.locator(`[data-testid="basket-line"][data-good="${code}"]`)
      await expect(inBasket.getByTestId('stepper-figure'), 'the basket did not open on her last choice').toHaveValue('5', { timeout: 60_000 })
      await expect(page.getByTestId('basket-go')).toBeEnabled({ timeout: 60_000 })
      await page.getByTestId('basket-go').click()
      await expect(page.getByTestId('trade-toast')).toBeVisible({ timeout: 60_000 })
      await expect(bill.getByTestId('good-detail-aboard'), 'the five were not bought').toHaveText(/5$/, { timeout: 60_000 })
      await page.waitForTimeout(3000)
      // the good bought has left the basket; her five is still her count: added again, it opens on five, not on Max (and a bill that has an
      // amount of its own, a trip's, stands on five too)
      if ((await bill.getByTestId('stepper-figure').count()) > 0) await expect(bill.getByTestId('stepper-figure'), 'the count went back to Max after the buy').toHaveValue('5')
      await expect(add).not.toHaveAttribute('data-on', /.*/, { timeout: 60_000 })
      await add.evaluate((e) => e.scrollIntoView({ block: 'center' }))
      await add.click()
      await expect(inBasket.getByTestId('stepper-figure'), 'the count went back to Max after the buy').toHaveValue('5', { timeout: 60_000 })
      await add.click()
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'the page scrolls sideways').toBe(true)
    })

    test('another fleet chosen: the board is the city she lies in', async ({ page, request, baseURL }) => {
      test.setTimeout(300_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await serveHqLit(page, { served: true, jobs: true, also: { name: 'two-fleets', sql: SECOND_FLEET_SQL } })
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
      test('phone: amount and button under the name; Sell opens on her hold; no dead end after a sale', async ({ page, request, baseURL }) => {
        test.setTimeout(300_000)
        test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
        await serveHqLit(page, { served: true, jobs: true, also: { name: 'two-fleets', sql: SECOND_FLEET_SQL } })
        await page.goto('command')
        await ready(page)
        const face = page.getByTestId('desk-trade')
        const code = await openFirstGood(page)
        const bill = page.getByTestId('good-detail')
        const nav = (await page.getByTestId('nav-bar').boundingBox())!
        const row = face.locator(`[data-testid="trade-good"][data-good="${code}"]`)

        // P1: the row, then the amount, then the button, all on the glass; the chart under the button
        const top = async (l: import('@playwright/test').Locator) => (await l.boundingBox())!
        const stepper = await top(bill.locator('[data-stepper]'))
        const act = await top(page.getByTestId('trade-act'))
        const rowBox = await top(row)
        expect(stepper.y, 'the amount is not under the name').toBeGreaterThan(rowBox.y)
        expect(act.y, 'the button is not under the amount').toBeGreaterThan(stepper.y)
        expect(act.y + act.height, 'the button is under the tab bar').toBeLessThanOrEqual(nav.y)
        if ((await bill.getByTestId('bill-map').count()) > 0) expect((await top(bill.getByTestId('bill-map'))).y, 'the chart is over the button').toBeGreaterThan(act.y)

        // buy two here, then the hold's "Here"
        await buyHere(page, code, 2)
        await expect(bill.getByTestId('good-detail-aboard')).toHaveText(/2$/, { timeout: 60_000 })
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
