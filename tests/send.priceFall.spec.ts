import { test, expect } from '@playwright/test'
import { reachable, ready, WORLD_BOOT_MS } from './appReady.fixture'
import { serveHqLit } from './hqLit.fixture'
import { mapAtRest } from './sendTray.fixture'
import { planDeals, planFigures, planSales, SELL_ALL, KEEP_ALL, type KnownPrice, type StopChoice } from '../src/domain/route/weekPlan'

// ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
// PLANNED IS WHAT THE SALE PAYS (migration 0590; the owner's launch decision 1, "Prices")
// ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
//
// THE SERVER'S RULE (public.price_fall_at): a city pays less for a good the more of it was sold there this week, so a lot is not
// units x the listed price. The Send tray adds no rule of its own: it names its plan's sales (domain/route `planSales`), the server
// answers what each pays (world.sale_totals: world.quote's total, the figure cmd.do_sell pays) and Planned uses that total.
//   P1 (pure)  planSales names each sale with the units she carries in; planFigures uses the server's total for a sale and units x the
//              seen price where the server has not answered; a sale with no figure at all stays unknown.
//   P2 (the browser, the shipped world with seen prices and the week's fall lit; a fresh company, one barca at Lisbon; 390 and 1440)
//              a load bought at Lisbon and sold at Porto: the server answers the sale, and Planned is under units x Porto's listed
//              price less the cost (the lot is paid down the fall), never over it.

test.use({ locale: 'en-US' })

const LIT = `update public.world_config set value = 'true'::jsonb where key in ('seen_prices_enabled', 'price_fall_enabled');`

test('the plan names its sales, and a sale the server answered is counted at the server\'s total', () => {
  const choices: StopChoice[] = [{ buy: { wine: 100 }, keep: 'all' }, SELL_ALL, KEEP_ALL]
  const { deals, into } = planDeals(choices, { salt: 5 }, () => false)
  const sales = planSales(['LIS', 'OPO', 'VIG'], deals, into)
  expect(sales).toEqual([
    { stop: 1, port: 'OPO', good: 'salt', units: 5 },
    { stop: 1, port: 'OPO', good: 'wine', units: 100 },
  ])
  const prices: (Record<string, KnownPrice> | null)[] = [{ wine: { buy: 10, sell: 8 } }, { wine: { buy: null, sell: 15 }, salt: { buy: null, sell: 7 } }, null]
  const aboard = { salt: { units: 5, paid: 5 } }
  const bulk = () => 1
  // no answer: units x the seen price, as before
  expect(planFigures(deals, prices, aboard, bulk).planned).toBe(100 * (15 - 10) + 5 * (7 - 5))
  // the server's total for the wine (1,200 for 100 units, not 1,500), the salt still at its seen price
  const lot = (stop: number, good: string, units: number) => (stop === 1 && good === 'wine' && units === 100 ? 1200 : null)
  const f = planFigures(deals, prices, aboard, bulk, lot)
  expect(f.planned).toBe(1200 - 100 * 10 + 5 * (7 - 5))
  expect(f.unknown).toBe(0)
  // a sale with no seen price is counted when the server answers it, and unknown when it does not
  const bare = [prices[0], null, null]
  expect(planFigures(deals, bare, aboard, bulk, lot)).toMatchObject({ planned: 200, unknown: 1 })
  expect(planFigures(deals, bare, aboard, bulk)).toMatchObject({ planned: 0, unknown: 2 })
})

for (const glass of [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
])
  test(`Send @${glass.width}: Planned is the server's figure for the lot, under units x the listed price`, async ({ page, request, baseURL }) => {
    test.setTimeout(600_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await page.setViewportSize(glass)
    await serveHqLit(page, { also: { name: 'price-fall', sql: LIT } })
    await page.goto('city')
    await ready(page)
    await page.getByTestId('hq-route-plan').first().click({ timeout: WORLD_BOOT_MS })
    const tray = page.getByTestId('send-sheet')
    await expect(tray).toBeVisible({ timeout: 120_000 })
    await mapAtRest(page)
    const figures = tray.getByTestId('week-figures')
    const codes = (prefix: string) =>
      tray.locator(`[data-testid^="${prefix}"]`).evaluateAll((els, p) => els.map((e) => e.getAttribute('data-testid')!.slice((p as string).length)), prefix)

    // a stop: Porto; the goods its list names (it sells them, so its row says what it pays too)
    await tray.getByTestId('send-add').click()
    await tray.getByTestId('send-city-find').fill('Porto')
    await tray.getByTestId('send-city-row').first().click()
    await expect(tray.getByTestId('week-stop')).toHaveCount(2)
    const porto = tray.getByTestId('week-stop').last()
    await porto.click()
    await expect(tray.getByTestId('week-stop-buy'), "Porto's prices never answered").toBeVisible({ timeout: 60_000 })
    const there = new Set(await codes('week-buy-'))
    await tray.getByTestId('send-face-back').click()

    // a full load of a good both cities list, bought at Lisbon
    await tray.getByTestId('week-stop').first().click()
    await expect(tray.locator('[data-testid^="week-buy-"]').first()).toBeVisible({ timeout: 60_000 })
    const good = (await codes('week-buy-')).find((g) => there.has(g))
    expect(good, 'no good is listed at both Lisbon and Porto: nothing to prove here').toBeTruthy()
    await tray.getByTestId(`week-buy-${good}`).locator('button', { hasText: /^(Max|All)$/ }).first().click({ timeout: 30_000 })
    const units = Number(await tray.getByTestId(`week-units-${good}`).getAttribute('data-value'))
    await tray.getByTestId('send-face-back').click()
    expect(units, 'the load is one step or less: the fall does not show').toBeGreaterThan(10)
    await expect(porto, 'the load is not sold at Porto').toContainText('Sell all')

    // THE SERVER ANSWERED THE SALE, and Planned is its figure
    await expect(figures, 'world.sale_totals never answered the sale').toHaveAttribute('data-lots', '1', { timeout: 60_000 })
    const cost = Number(await figures.getAttribute('data-cost'))
    const planned = Number(await figures.getAttribute('data-planned'))
    await porto.click()
    const chip = await tray.getByTestId(`week-sell-${good}`).textContent()
    const listed = Number((chip ?? '').split('·')[1]?.replace(/[^0-9]/g, ''))
    expect(listed, `no listed price on the chip: ${chip}`).toBeGreaterThan(0)
    await tray.getByTestId('send-face-back').click()
    const flat = units * listed - cost
    // the chip's price is rounded to the coin (half a coin a unit); the lot is paid less than the list by more than that
    expect(planned, `Planned ${planned} is not under units x the listed price less the cost (${flat})`).toBeLessThan(flat - units * 0.5)
    expect(planned, `Planned ${planned} is far under the list (${flat}): a first hold loses a few per cent`).toBeGreaterThan(flat - units * listed * 0.25)
    await expect(tray.getByTestId('week-figures'), 'the figure drawn is not the figure counted').toContainText(Math.abs(planned).toLocaleString('en-US'))
    expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1), 'the page scrolls sideways').toBe(false)
    if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/send-price-fall-${glass.width}.png` })
    await page.goBack()
    await expect(tray).toHaveCount(0)
  })
