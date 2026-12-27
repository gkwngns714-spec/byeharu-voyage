import { test, expect, type Page } from '@playwright/test'
import { reachable, ready, WORLD_BOOT_MS } from './appReady.fixture'
import { serveHqLit } from './hqLit.fixture'
import { citiesOnGlass, mapAtRest, still } from './sendTray.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'
import { KEEP_ALL, planDeals, planFigures, repeatJob, SELL_ALL, stopLines, type StopDeal } from '../src/domain/route/weekPlan'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// MY ROUTE, IN BEST MOVE'S PLACE ON HQ (owner row 411; docs/design/week-route-2026-12-08/PLAN.md)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// The game never gives the answer: the card shows only what she chose. Pure, the plan's grammar and its figures (domain/route/weekPlan.ts):
//   * at each stop her sales run before her buys; units are whole;
//   * the figures add up HER plan at the prices she knows; a sale whose cost or price is not known adds nothing and is counted;
//   * Repeat is offered only for one good bought at one stop and sold at a later one (the fleet job `fixed`).
// In the browser (the shipped world, seen prices lit; a fresh company, one barca at Lisbon), at 390 x 844 and 1440 x 900:
// THE ONE SEND (UX plan 2026-12-15, slice B3): HQ's Send opens the tray on the Map; a two-stop route is 4 presses (Send, tap, tap, Sail), the
//   Map stays in sight, and no press moves the page, the tray, Sail or the Map; a stop's lines, Add stop, Repeat and Undo stand in the tray.

test.use({ locale: 'en-US' })

const deal = (buy: Record<string, number>, sell: string[] = []): StopDeal => ({ buy, sell })

test('a stop sells before it buys, and a unit is whole', () => {
  expect(stopLines([deal({ wine: 12.7 }, ['salt']), deal({}, ['wine'])]).map((l) => l.map((x) => x.text))).toEqual([
    ['SELL salt ALL', 'BUY wine UPTO 12'],
    ['SELL wine ALL'],
  ])
  expect(stopLines([deal({ wine: 0 })])).toEqual([[]])
})

test('her plan added up at the prices she knows; an unknown price adds nothing and is counted', () => {
  const bulk = () => 1
  const prices = [{ wine: { buy: 10, sell: 8 } }, { wine: { buy: 30, sell: 25 } }]
  const f = planFigures([deal({ wine: 100 }), deal({}, ['wine'])], prices, {}, bulk)
  expect(f).toEqual({ cost: 1000, planned: 1500, tuns: 100, unknown: 0, unpriced: 0 })
  // aboard now at a recorded cost, sold at the first stop
  const g = planFigures([deal({}, ['salt'])], [{ salt: { buy: null, sell: 7 } }], { salt: { units: 10, paid: 5 } }, bulk)
  expect(g.planned).toBe(20)
  // no price seen where she sells: nothing planned for it, one sale unknown
  const h = planFigures([deal({ wine: 10 }), deal({}, ['wine'])], [prices[0], null], {}, bulk)
  expect([h.cost, h.planned, h.unknown]).toEqual([100, 0, 1])
})

test('Repeat is the fixed job only for one good bought at one stop and sold at a later one', () => {
  // 0601: the job carries the units she planned, so every run buys them; a plan for all the hold takes carries none (it stays "all")
  expect(repeatJob(['LIS', 'OPO', 'LON'], [deal({ wine: 50 }), deal({}), deal({}, ['wine'])])).toEqual({ good: 'wine', buy: 'LIS', sell: 'LON', stops: ['OPO'], units: 50 })
  expect(repeatJob(['LIS', 'OPO', 'LON'], [deal({ wine: 50 }), deal({}), deal({}, ['wine'])], (i, g, n) => i === 0 && g === 'wine' && n >= 50)).toEqual({ good: 'wine', buy: 'LIS', sell: 'LON', stops: ['OPO'] })
  // every other shape of plan is not one Repeat can set: a plan that buys nothing, a load sold where it was bought
  expect(repeatJob(['LIS', 'LON'], [deal({}), deal({}, ['wine'])])).toBeNull()
  expect(repeatJob(['LIS', 'LIS'], [deal({ wine: 5 }), deal({}, ['wine'])])).toBeNull()
  expect(repeatJob(['LIS', 'LON'], [deal({ wine: 50, salt: 5 }), deal({}, ['wine', 'salt'])])).toBeNull()
  expect(repeatJob(['LIS', 'LON'], [deal({}, ['wine']), deal({ wine: 5 })])).toBeNull()
})

test('a stop sells all she carries in, once: never a good sold before it, one she keeps, or one the city refuses', () => {
  const { deals, into } = planDeals([{ buy: { wine: 5 }, keep: 'all' }, SELL_ALL, SELL_ALL], { salt: 3 }, () => false)
  expect(deals.map((d) => d.sell)).toEqual([[], ['salt', 'wine'], []])
  expect(into).toEqual([{ salt: 3 }, { salt: 3, wine: 5 }, {}])
  // refused at the first stop, it is carried on and sold at the next
  expect(planDeals([SELL_ALL, SELL_ALL], { salt: 3 }, (i) => i === 0).deals.map((d) => d.sell)).toEqual([[], ['salt']])
  expect(planDeals([KEEP_ALL, { buy: {}, keep: ['salt'] }], { salt: 3, wine: 1 }, () => false).deals.map((d) => d.sell)).toEqual([[], ['wine']])
})

const SEEN_LIT = `update public.world_config set value = 'true'::jsonb where key = 'seen_prices_enabled';`

const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)

for (const glass of [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
])
  test(`Send @${glass.width}: from HQ a two-stop route in 4 presses on the Map, nothing moves, then a load bought at the quay`, async ({ page, request, baseURL }) => {
    test.setTimeout(600_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await page.setViewportSize(glass)
    await serveWorldImage(page, await patchedWorldImage('my-route-seen', async (pg) => void (await pg.exec(SEEN_LIT))))
    await page.goto('city')
    await ready(page)

    // THE CARD: one row, her name not said again
    const card = page.getByTestId('hq-route')
    await expect(card).toBeVisible({ timeout: WORLD_BOOT_MS })
    const row = card.getByTestId('hq-route-row')
    await expect(row).toHaveCount(1)
    const door = row.getByTestId('hq-route-plan')
    await expect(door).toHaveText('Send')
    const shots = process.env.HQ_SHOTS
    let presses = 0

    // PRESS 1: Send. The Map, its tray open, Lisbon where she lies
    await door.click()
    presses++
    const tray = page.getByTestId('send-sheet')
    await expect(tray).toBeVisible({ timeout: 120_000 })
    await expect(tray.locator('[data-testid="week-stop"][data-port="LIS"]')).toBeVisible()
    await expect(tray.getByTestId('map-send-ratio-send')).toBeDisabled()
    await expect(page.getByTestId('map-view')).toBeVisible()
    await mapAtRest(page)
    // THE MAP STAYS IN SIGHT: the tray leaves at least two fifths of its glass
    const chart = (await page.getByTestId('map-chart').boundingBox())!
    const box = (await tray.boundingBox())!
    expect((box.width * box.height) / (chart.width * chart.height)).toBeLessThan(0.6)
    // from `lg` it is the page's side column on the window's edge, and the zoom column gives way (tests/map.design.spec.ts holds the fleet's panel to the same)
    if (glass.width >= 1024) {
      expect([Math.round(box.width), Math.round(box.x + box.width)]).toEqual([416, glass.width])
      const zoom = (await page.getByTestId('map-view-controls').boundingBox())!
      expect(zoom.x + zoom.width).toBeLessThanOrEqual(box.x + 1)
    }
    const was = await still(page)
    if (shots) await page.screenshot({ path: `${shots}/send-open-${glass.width}.png` })

    // PRESSES 2 AND 3: two cities tapped on the Map are two stops; the server judges each leg
    const near = await citiesOnGlass(page)
    const lis = near.find((c) => c.code === 'LIS') ?? { x: chart.x + chart.width / 2, y: chart.y + 200 }
    const picks = near.filter((c) => c.code !== 'LIS').sort((a, b) => Math.hypot(a.x - lis.x, a.y - lis.y) - Math.hypot(b.x - lis.x, b.y - lis.y))
    expect(picks.length, 'fewer than two cities on the clear glass').toBeGreaterThanOrEqual(2)
    for (const [i, c] of picks.slice(0, 2).entries()) {
      await page.mouse.click(c.x, c.y)
      presses++
      await expect(tray.locator(`[data-testid="week-stop"][data-port="${c.code}"]`), `${c.code} is not stop ${i + 1}`).toBeVisible()
      await page.waitForTimeout(600)
      expect(await still(page), 'a tap moved something').toEqual(was)
    }
    const sail = tray.getByTestId('map-send-ratio-send')
    await expect(sail).toBeEnabled({ timeout: 120_000 })
    await expect(tray.getByTestId('week-stop').last()).toHaveAttribute('data-port', picks[1].code)
    expect(await still(page), 'the judgement moved something').toEqual(was)
    expect(await sideways(page)).toBe(false)
    if (shots) await page.screenshot({ path: `${shots}/send-two-${glass.width}.png` })

    // PRESS 4: Sail. The tray goes, the Map stays
    await sail.click()
    presses++
    await expect(tray).toHaveCount(0, { timeout: 120_000 })
    expect(presses).toBe(4)
    await expect(page.getByTestId('map-view')).toBeVisible()
    if (shots) await page.screenshot({ path: `${shots}/send-sailed-${glass.width}.png` })

    // HQ says the route she chose
    await page.goto('city')
    await ready(page)
    await expect(row.getByTestId('hq-route-stops')).toContainText('Lisbon', { timeout: WORLD_BOOT_MS })
    await expect(row).toHaveAttribute('data-planned', /^-?\d+$/)
    expect(await sideways(page), 'HQ scrolls sideways').toBe(false)

    // HER PLAN IS THE SERVER'S (UX plan 2026-12-15, step A1; migration 0584): nothing of it is kept on the device, so a browser that
    // holds only her session reads the same Planned and the same stops. (Two devices on one world is proof 278: this world lives in
    // the page, so a second profile here would be a second world.)
    const planned = await row.getAttribute('data-planned')
    const stops = await row.getByTestId('hq-route-stops').innerText()
    expect(await page.evaluate(() => Object.keys(localStorage).concat(Object.keys(sessionStorage)).filter((k) => /week|plan/i.test(k))), 'her plan is kept on the device').toEqual([])
    await page.reload()
    await ready(page)
    await expect(row.getByTestId('hq-route-stops')).toHaveText(stops, { timeout: WORLD_BOOT_MS })
    await expect(row).toHaveAttribute('data-planned', planned!)
  })

test('the tray @390: a stop opens its lines, the kit stepper buys, Repeat stands for one good bought and sold, Undo takes a stop back', async ({ page, request, baseURL }) => {
  test.setTimeout(600_000)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
  await page.setViewportSize({ width: 390, height: 844 })
  await serveHqLit(page, { jobs: true, also: { name: 'seen', sql: SEEN_LIT } })
  await page.goto('city')
  await ready(page)
  await page.getByTestId('hq-route-plan').first().click({ timeout: WORLD_BOOT_MS })
  const tray = page.getByTestId('send-sheet')
  await expect(tray).toBeVisible({ timeout: 120_000 })
  await mapAtRest(page)
  const shots = process.env.HQ_SHOTS
  const was = await still(page)

  // Add stop: a city by its name
  await tray.getByTestId('send-add').click()
  await tray.getByTestId('send-city-find').fill('Porto')
  if (shots) await page.screenshot({ path: `${shots}/send-add-390.png` })
  await tray.getByTestId('send-city-row').first().click()
  await expect(tray.getByTestId('week-stop')).toHaveCount(2)

  // WHAT PORTO BUYS IS KNOWN BEFORE ANYTHING IS READ OFF ITS ROW: until its prices answer, a stop is taken to sell all, and once they
  // have a good it does not trade is kept aboard (SendBody `refuses`). Its lines face draws them, so open it and wait.
  await tray.getByTestId('week-stop').last().click()
  await expect(tray.getByTestId('week-stop-buy'), "Porto's prices never answered").toBeVisible({ timeout: 60_000 })
  await tray.getByTestId('send-face-back').click()

  // NOW: what she carries stays aboard until she says so; a load bought with the stepper. The good is the first of Lisbon's that Porto
  // buys (which that is turns with the week's list), so the route is one the server repeats; with none, the last one stays bought.
  const repeat = tray.getByTestId('week-repeat')
  await tray.getByTestId('week-stop').first().click()
  const buys = tray.locator('[data-testid^="week-buy-"]')
  await expect(buys.first()).toBeVisible({ timeout: 60_000 })
  expect(await tray.locator('input[type="number"]').count(), 'a bare number box').toBe(0)
  const goods = await buys.count()
  let sold = false
  for (let i = 0; i < goods && !sold; i++) {
    if (i > 0) await tray.getByTestId('week-stop').first().click()
    const buy = buys.nth(i)
    await buy.locator('button', { hasText: '½' }).click({ timeout: 30_000 })
    if (shots && i === 0) await page.screenshot({ path: `${shots}/send-stop-390.png` })
    await tray.getByTestId('send-face-back').click()
    await expect(tray.getByTestId('week-figures')).not.toHaveAttribute('data-cost', '0')
    sold = (await tray.getByTestId('week-stop').last().innerText()).includes('Sell all')
    if (!sold && i < goods - 1) {
      await tray.getByTestId('week-stop').first().click()
      await buy.locator('input').fill('0')
      await tray.getByTestId('send-face-back').click()
      await expect(tray.getByTestId('week-figures')).toHaveAttribute('data-cost', '0')
    }
  }
  const after = await still(page)
  expect([after.tray, after.sail, after.view], 'the tray or the Map moved').toEqual([was.tray, was.sail, was.view])

  // one good bought here and sold there is a route the server repeats (Porto buys every good its culture does not refuse:
  // tests/send.sellRepeat.spec.ts)
  expect(sold, 'the load is not sold at Porto').toBe(true)
  await repeat.click()
  await expect(repeat).toHaveAttribute('aria-checked', 'true')
  await expect(tray.getByTestId('send-status')).not.toHaveAttribute('data-why', '')
  if (shots) await page.screenshot({ path: `${shots}/send-repeat-390.png` })
  await tray.getByTestId('send-undo').click()
  await expect(tray.getByTestId('week-stop')).toHaveCount(1)
  // Repeat stands for any plan: with no stop left it says what it takes
  await expect(repeat).toBeVisible()
  await expect(tray.getByTestId('send-status')).toHaveAttribute('data-why', '')
  // Back closes the tray and sends nothing; the Map stays
  await page.goBack()
  await expect(tray).toHaveCount(0)
  await expect(page.getByTestId('map-view')).toBeVisible()
})
