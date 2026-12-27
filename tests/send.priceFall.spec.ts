import { test, expect } from '@playwright/test'
import { reachable, ready, WORLD_BOOT_MS } from './appReady.fixture'
import { serveHqLit } from './hqLit.fixture'
import { mapAtRest } from './sendTray.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'
import { planDeals, planFigures, planSales, SELL_ALL, KEEP_ALL, type KnownPrice, type StopChoice } from '../src/domain/route/weekPlan'

// ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
// PLANNED IS WHAT THE SALE PAYS (migration 0589; the owner's launch decision 1, "Prices")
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
//   P3 (the browser, the week's list and the fall lit; Lisbon has bought two halves' worth of cardamom this week; she is founded with
//              60 cardamom and 30 wine aboard; 390 and 1440) TRADE'S SELL: the cardamom reads UNDER its usual price, in the bad tone
//              (the served `fall` times the mid's share: before, a good paid 23 % of its list stood at a green "146%"), its tray says
//              why ("Much sold here this week"), the wine says nothing of it, and "You get" is what her purse moves by to the coin.

test.use({ locale: 'en-US' })

// THIS SPEC'S OWN FALL, PLAINLY LARGER THAN THE ROUNDING. The test below sells one full load at Porto and asks that it is paid less
// than the list by more than the chip's rounding (half a coin a unit) and by less than a quarter. With the game's knobs that turned on
// the week's list: a deep row and a cheap good made the fall smaller than the rounding (red on some weeks). Here every row of Porto
// is as deep as 6.25 Barca holds of its own good (its stock moved by the same share, so its price is the one it had), and the
// knobs are this spec's: half is at 1.25 holds, so a full load is paid about 13 to 16 % under the list, whatever the good.
const LIT = `
  update public.world_config set value = 'true'::jsonb where key in ('seen_prices_enabled', 'price_fall_enabled');
  update public.world_config set value = '0.2'::jsonb where key = 'price_fall_half_share';
  update public.world_config set value = '1'::jsonb where key = 'price_fall_min_target';
  update public.world_config set value = '2'::jsonb where key = 'price_fall_power';
  update public.world_config set value = '0.1'::jsonb where key = 'price_fall_floor';
  update public.port_goods pg
     set stock = round(pg.stock * (1125 / g.bulk) / pg.stock_target, 2), stock_target = round(1125 / g.bulk, 2)
    from public.goods g
   where g.id = pg.good_id and pg.stock_target > 0 and pg.port_id = (select p.id from public.ports p where p.code = 'OPO');`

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
    await expect(figures).toHaveAttribute('data-planned', /\d/, { timeout: 60_000 })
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

    // A GOOD PORTO'S LIST DOES NOT NAME (it does not sell it and she has none aboard): its chip says the price Planned is counted at, not
    // "No price" beside a figure (seen in the live game 2026-12-27: Black Pepper for Porto, Planned -3,214, "No price")
    await tray.getByTestId('week-stop').first().click()
    await tray.getByTestId(`week-units-${good}`).locator('button').first().click()
    await tray.getByTestId(`week-buy-${good}`).locator('button', { hasText: '¼' }).click({ timeout: 30_000 })
    const bare = (await codes('week-buy-')).find((g) => !there.has(g))
    expect(bare, "every good Lisbon sells is on Porto's list: nothing to prove here").toBeTruthy()
    await tray.getByTestId(`week-buy-${bare}`).locator('button', { hasText: '¼' }).click({ timeout: 30_000 })
    await tray.getByTestId('send-face-back').click()
    await expect(figures).toHaveAttribute('data-lots', '2', { timeout: 60_000 })
    await porto.click()
    const told = tray.getByTestId(`week-sell-${bare}`)
    await expect(told).toHaveText(/ · [\d,]+ · Now$/, { timeout: 60_000 })
    if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/send-told-price-${glass.width}.png` })
    await tray.getByTestId('send-face-back').click()
    await page.goBack()
    await expect(tray).toHaveCount(0)
  })

// LISBON HAS HAD ITS FILL OF CARDAMOM THIS WEEK (two halves' worth counted: the city pays a fifth of its list), and she is founded
// with 60 of it and 30 wine aboard.
const FILLED = `
  update public.world_config set value = 'true'::jsonb where key in ('week_prices_enabled', 'price_fall_enabled');
  update public.world_config set value = '0.2'::jsonb where key = 'price_fall_half_share';   -- this spec's own knobs: "two halves' worth" below is 0.4 x the depth
  update public.world_config set value = '400'::jsonb where key = 'price_fall_min_target';
  select public.week_turn(now());
  update public.port_goods set stock_target = greatest(stock_target, 760)
   where port_id = (select id from public.ports where code = 'LIS') and good_id in (select id from public.goods where code in ('cardamom', 'wine'));
  update public.port_goods set week_sold = round(stock_target * 0.4), week_sold_from = public.week_start(now())
   where port_id = (select id from public.ports where code = 'LIS') and good_id = (select id from public.goods where code = 'cardamom');
  create function public.spec_fall_cargo() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
  begin
    if pg_trigger_depth() > 1 then return null; end if;
    if exists (select 1 from public.players p where p.id = new.player_id and p.is_npc) then return null; end if;
    update public.ships set cargo = '{"cardamom": 60, "wine": 30}'::jsonb, cargo_basis = '{"cardamom": 100, "wine": 10}'::jsonb where id = new.id;
    return null;
  end $$;
  create trigger spec_fall_cargo after insert on public.ships for each row when (new.is_flagship) execute function public.spec_fall_cargo();
`
const coins = (s: string) => Number(s.replace(/[^\d.-]/g, ''))

for (const glass of [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
])
  test(`Trade @${glass.width}: a good the city has had its fill of reads under its usual price, says why, and "You get" is what is paid`, async ({ page, request, baseURL }) => {
    test.setTimeout(480_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await page.setViewportSize(glass)
    await serveWorldImage(page, await patchedWorldImage('price-fall-trade', async (pg) => void (await pg.exec(FILLED))))
    await page.goto('command')
    await ready(page)
    await expect(page.getByTestId('trade-face')).toHaveAttribute('data-face', 'sell', { timeout: 120_000 })
    const line = (good: string) => page.locator(`[data-testid="sell-line"][data-good="${good}"]`)
    await expect(page.getByTestId('sell-line')).toHaveCount(2, { timeout: 60_000 })
    const sell = page.getByTestId('sell-go')
    await expect(sell).toBeEnabled({ timeout: 60_000 })
    await expect(page.getByTestId('sell-bill')).not.toHaveAttribute('data-pending', 'true', { timeout: 60_000 })

    // the cardamom is paid a fifth of its list: its share of the usual is in the bad tone and well under the wine's; the wine is untouched
    const pct = (good: string) => line(good).getByTestId('usual-pct')
    await expect(pct('cardamom'), 'a good the city pays a fifth of its list for does not read as a bad price').toHaveAttribute('data-tone', 'bad')
    const [fell, stood] = [Number(await pct('cardamom').getAttribute('data-share')), Number(await pct('wine').getAttribute('data-share'))]
    expect(fell, `cardamom reads ${fell} of its usual, the wine ${stood}`).toBeLessThan(stood * 0.5)

    // its tray says why; the wine's says nothing of it
    await line('cardamom').getByTestId('sell-line-open').click()
    const tray = page.getByTestId('good-tray')
    await expect(tray.getByTestId('good-tray-fall')).toHaveText(/Much sold here this week/)
    await expect(tray.getByTestId('usual-pct')).toHaveAttribute('data-tone', 'bad')
    expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1), 'the page scrolls sideways').toBe(false)
    if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/trade-price-fall-${glass.width}.png` })
    await page.keyboard.press('Escape')
    await expect(tray).toHaveCount(0)
    await line('wine').getByTestId('sell-line-open').click()
    await expect(tray).toBeVisible()
    await expect(tray.getByTestId('good-tray-fall')).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(tray).toHaveCount(0)

    // "You get" is what her purse moves by, to the coin
    await expect(sell).toBeEnabled({ timeout: 60_000 })
    await expect(page.getByTestId('sell-bill')).not.toHaveAttribute('data-pending', 'true', { timeout: 60_000 })
    const before = coins(await page.getByTestId('purse').innerText())
    const get = coins(await page.getByTestId('sell-bill-total').locator('[data-figure]').innerText())
    expect(get).toBeGreaterThan(0)
    await sell.click()
    await expect(page.getByTestId('trade-toast')).toContainText(/^Sold 2 goods/, { timeout: 60_000 })
    await expect.poll(async () => coins(await page.getByTestId('purse').innerText()) - before, { message: `"You get" said ${get}`, timeout: 30_000 }).toBe(get)
  })
