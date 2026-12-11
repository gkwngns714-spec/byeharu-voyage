import { test, expect, type Page } from '@playwright/test'
import { reachable, ready, WORLD_BOOT_MS } from './appReady.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'
import { planFigures, repeatJob, stopLines, type StopDeal } from '../src/domain/route/weekPlan'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// MY ROUTE, IN BEST MOVE'S PLACE ON HQ (owner row 411; docs/design/week-route-2026-12-08/PLAN.md)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// The game never gives the answer: the card shows only what she chose. Pure, the plan's grammar and its figures (domain/route/weekPlan.ts):
//   * at each stop her sales run before her buys; units are whole;
//   * the figures add up HER plan at the prices she knows; a sale whose cost or price is not known adds nothing and is counted;
//   * Repeat is offered only for one good bought at one stop and sold at a later one (the fleet job `fixed`).
// In the browser (the shipped world, seen prices lit; a fresh company, one barca at Lisbon), at 390 x 844 and 1280 x 800:
//   * HQ's paper is My route: one row, her fleet not named again (one fleet's name stands once, in her worker row), and Plan week;
//   * Plan week opens IN PLACE (a fold, HQ kept); Lisbon is stop "Now" with its prices as she sees them, live;
//   * a buy at Lisbon, a city tapped on the small chart and confirmed (the server judges the leg), the cost added up; Sail queues the
//     trip all or none, the fold closes, her fleet works and her row says the stops and the planned figure;
//   * nothing scrolls sideways.

test.use({ locale: 'en-US' })

const deal = (buy: Record<string, number>, sell: string[] = []): StopDeal => ({ buy, sell })

test('a stop sells before it buys, and a unit is whole', () => {
  expect(stopLines([deal({ wine: 12.7 }, ['salt']), deal({}, ['wine'])]).map((l) => l.map((x) => x.text))).toEqual([
    ['SELL salt ALL', 'BUY wine 12'],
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
  expect(repeatJob(['LIS', 'OPO', 'LON'], [deal({ wine: 50 }), deal({}), deal({}, ['wine'])])).toEqual({ good: 'wine', buy: 'LIS', sell: 'LON', stops: ['OPO'] })
  expect(repeatJob(['LIS', 'LON'], [deal({ wine: 50, salt: 5 }), deal({}, ['wine', 'salt'])])).toBeNull()
  expect(repeatJob(['LIS', 'LON'], [deal({}, ['wine']), deal({ wine: 5 })])).toBeNull()
})

const SEEN_LIT = `update public.world_config set value = 'true'::jsonb where key = 'seen_prices_enabled';`

const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)

/** The harbours drawn on the plan's small chart (not Lisbon), each at its mark on the glass, nearest the chart's middle first. */
const marks = (page: Page) =>
  page.evaluate(() => {
    const chart = document.querySelector('[data-testid="week-map"] [data-testid="small-chart"]')!.getBoundingClientRect()
    const mid = { x: chart.x + chart.width / 2, y: chart.y + chart.height / 2 }
    return [...document.querySelectorAll('[data-testid="week-map"] g[data-port-x][data-port-code]')]
      .map((g) => {
        const p = new DOMPoint(Number(g.getAttribute('data-port-x')), Number(g.getAttribute('data-port-y'))).matrixTransform((g as SVGGraphicsElement).getScreenCTM()!)
        return { code: g.getAttribute('data-port-code') ?? '', x: p.x, y: p.y }
      })
      .filter((c) => c.code !== 'LIS' && c.x > chart.x + 24 && c.x < chart.right - 24 && c.y > chart.y + 24 && c.y < chart.bottom - 24)
      .sort((a, b) => Math.hypot(a.x - mid.x, a.y - mid.y) - Math.hypot(b.x - mid.x, b.y - mid.y))
  })

for (const glass of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
])
  test(`HQ @${glass.width}: My route plans her week in place, and Sail queues it`, async ({ page, request, baseURL }) => {
    test.setTimeout(600_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await page.setViewportSize(glass)
    await serveWorldImage(page, await patchedWorldImage('my-route-seen', async (pg) => void (await pg.exec(SEEN_LIT))))
    await page.goto('city')
    await ready(page)

    // THE CARD: one row, her name not said again, and Plan week
    const card = page.getByTestId('hq-route')
    await expect(card).toBeVisible({ timeout: WORLD_BOOT_MS })
    const row = card.getByTestId('hq-route-row')
    await expect(row).toHaveCount(1)
    const fleetName = (await page.locator('[data-testid="corp-worker"][data-kind="fleet"]').first().getByTestId('corp-worker-name').innerText()).trim()
    await expect(row).not.toContainText(fleetName)
    const url = page.url()

    // PLAN WEEK: in place, under the card
    await row.getByTestId('hq-route-plan').click()
    const fold = page.getByTestId('hq-sheet-route')
    await expect(fold).toBeVisible()
    await expect(fold).toHaveAttribute('data-detail-fold', '')
    expect(page.url().split('?')[0]).toBe(url.split('?')[0])

    // WHERE SHE LIES: Lisbon, its prices as she sees them now
    const lisbon = fold.locator('[data-testid="week-stop"][data-port="LIS"]')
    await expect(lisbon).toBeVisible({ timeout: 120_000 })
    const buy = lisbon.locator('[data-testid^="week-buy-"]').first()
    await expect(buy).toBeVisible({ timeout: 120_000 })
    await expect(lisbon.getByTestId('week-stop-buy')).toContainText('Now')
    await buy.fill('5')
    await expect(fold.getByTestId('week-figures')).not.toHaveAttribute('data-cost', '0')

    // A CITY TAPPED, the server's verdict, Confirm
    const confirm = fold.getByTestId('week-confirm')
    let kept: string | null = null
    for (const c of (await marks(page)).slice(0, 8)) {
      await page.mouse.click(c.x, c.y)
      await expect(confirm).not.toHaveAttribute('data-reason', 'checking', { timeout: 60_000 })
      if ((await confirm.getAttribute('data-reason')) === 'open') {
        await confirm.click()
        kept = c.code
        break
      }
    }
    expect(kept, 'no harbour near Lisbon has an open leg').not.toBeNull()
    await expect(fold.locator(`[data-testid="week-stop"][data-port="${kept}"]`)).toBeVisible()
    expect(await sideways(page), 'the plan scrolls sideways').toBe(false)
    if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/route-plan-${glass.width}.png`, fullPage: true })

    // SAIL: the trip queued all or none; the fold closes, she works, and her row says the plan
    await fold.getByTestId('week-sail').click()
    await expect(fold).toHaveCount(0, { timeout: 120_000 })
    await expect(page.locator('[data-testid="corp-worker"][data-kind="fleet"]').first()).not.toHaveAttribute('data-state', 'idle', { timeout: 120_000 })
    await expect(row.getByTestId('hq-route-stops')).toContainText('Lisbon')
    await expect(row).toHaveAttribute('data-planned', /^-?\d+$/)
    // EARNED is her ledger's by fleet this week (world.week_prices): the buy at Lisbon is in it
    await expect.poll(async () => Number(await row.getAttribute('data-earned')), { timeout: 120_000 }).toBeLessThan(0)
    expect(await sideways(page), 'HQ scrolls sideways').toBe(false)
    if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/route-card-${glass.width}.png`, fullPage: true })
  })
