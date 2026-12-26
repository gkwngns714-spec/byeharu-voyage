import { test, expect, type Locator, type Page } from '@playwright/test'
import { reachable, ready } from './appReady.fixture'
import { closeGood, openGood, pressNearCity, toFace } from './deskMap.fixture'
import { closePrices } from './seenPrices.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'

// ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
// THE PRICE SHE SEES IS THE PRICE SHE GETS (owner 2026-12-27: "make this game a game"; the playtest: blades listed Buy 138 / Sell 153
// were bought at 151 on average and sold at 141)
// ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
//
// A row's price is the price of ONE unit, and a lot moves it. So beside it the game says what a lot comes to, with the server's own
// figures (the buy's dry run, cmd.trade_each; a sale's world.sale_totals, 0589), and it ranks nothing (owner row 411):
//   SELL, WHERE SHE COMPARES  a good's Prices table has a column "Sell ×60": what each unit of her lot sells for at every city she may
//                             see a price of. Where she lies, that lot's total is the Sell bill's own line, to the coin.
//   SELL, ANOTHER CITY        her hold on Trade at a city she does not lie in: each good's lot in all and each, on its row and its tray.
//   BUY                       a good in her basket says what a unit costs her at the count chosen, in its tray beside the cost (and on
//                             its row where that is another figure than the price of one); the purse then moves by that cost. Its
//                             Prices table is then for that count: "Sell ×136" at every city, before she buys a unit.
// The world is production's: seen prices, the week's list and the week's fall (half share 1) lit, fleet jobs lit. She is founded at
// Lisbon with 60 cardamom and 30 wine aboard. 390 and 1280.

test.use({ locale: 'en-US' })

const WORLD = `
  update public.world_config set value = 'true'::jsonb where key in ('seen_prices_enabled', 'week_prices_enabled', 'price_fall_enabled', 'fleet_jobs_enabled');
  update public.world_config set value = to_jsonb(1) where key = 'price_fall_half_share';
  select public.week_turn(now());
  create function public.spec_honest_cargo() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
  begin
    if pg_trigger_depth() > 1 then return null; end if;
    if exists (select 1 from public.players p where p.id = new.player_id and p.is_npc) then return null; end if;
    update public.ships set cargo = '{"cardamom": 60, "wine": 30}'::jsonb, cargo_basis = '{"cardamom": 100, "wine": 10}'::jsonb where id = new.id;
    return null;
  end $$;
  create trigger spec_honest_cargo after insert on public.ships for each row when (new.is_flagship) execute function public.spec_honest_cargo();
`
const coins = (s: string) => Number(s.replace(/[^\d.-]/g, ''))
const num = async (l: Locator, attr: string) => Number(await l.getAttribute(attr))
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)
const shot = async (page: Page, name: string) => {
  if (!process.env.HQ_SHOTS) return
  await page.waitForTimeout(700) // a tray's slide has ended
  await page.screenshot({ path: `${process.env.HQ_SHOTS}/${name}.png` })
}

for (const glass of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
])
  test(`Trade @${glass.width}: a lot's price stands beside the price of one, and it is what is paid`, async ({ page, request, baseURL }) => {
    test.setTimeout(600_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await page.setViewportSize(glass)
    await serveWorldImage(page, await patchedWorldImage('honest-prices', async (pg) => void (await pg.exec(WORLD))))
    await page.goto('command')
    await ready(page)
    const face = page.getByTestId('desk-trade')
    await expect(page.getByTestId('trade-face')).toHaveAttribute('data-face', 'sell', { timeout: 120_000 })
    const home = (await page.getByTestId('trade-board').getAttribute('data-city'))!
    const line = (good: string) => page.locator(`[data-testid="sell-line"][data-good="${good}"]`)
    await expect(page.getByTestId('sell-line')).toHaveCount(2, { timeout: 60_000 })
    await expect(page.getByTestId('sell-bill')).not.toHaveAttribute('data-pending', 'true', { timeout: 60_000 })

    // ── SELL, WHERE SHE COMPARES: the good's Prices table ──
    // what the Sell bill says her 60 cardamom come to where she lies: the figure the sale pays
    const billed = coins(await line('cardamom').getByTestId('sell-line-total').innerText())
    expect(billed).toBeGreaterThan(0)
    await (await openGood(face, 'cardamom', 'sell')).getByTestId('good-tray-prices').click()
    const table = page.getByTestId('prices-panel').getByTestId('price-table')
    await expect(table).toHaveAttribute('data-ready', 'true', { timeout: 120_000 })
    const sort = await table.getAttribute('data-sort')
    const order = () => table.getByTestId('price-row').evaluateAll((es) => es.map((e) => e.getAttribute('data-port')))
    const before = await order()
    // the lot is what she carries, and the column's head says so
    await expect(table, 'world.sale_totals never answered the lot').toHaveAttribute('data-lot', '60', { timeout: 60_000 })
    await expect(table.getByTestId('price-lot-head')).toHaveText('Sell ×60')
    // where she lies, the lot's total is the Sell bill's own line
    const hereLot = table.locator(`[data-testid="price-row"][data-port="${home}"]`).getByTestId('price-row-lot')
    expect(Math.abs((await num(hereLot, 'data-total')) - billed), `the table says ${await hereLot.getAttribute('data-total')} for the lot, the Sell bill ${billed}`).toBeLessThan(1)
    // at every city with a figure: each unit of the lot sells for no more than the one-unit price beside it, and it is that total a unit
    const rows = await table.getByTestId('price-row').all()
    let told = 0
    for (const r of rows) {
      const lot = r.getByTestId('price-row-lot')
      const total = await lot.getAttribute('data-total')
      if (total === null) {
        await expect(lot, 'a city with no figure prints one').toHaveText('')
        continue
      }
      told += 1
      const one = coins(await r.getByTestId('price-row-sell').innerText())
      const each = coins(await lot.innerText())
      expect(Math.abs(each - Number(total) / 60), `${await r.getAttribute('data-port')}: ${each} each is not ${total} over 60`).toBeLessThan(1)
      expect(each, `${await r.getAttribute('data-port')}: a lot sells for more a unit (${each}) than one unit (${one})`).toBeLessThanOrEqual(one + 1)
    }
    expect(told, 'no city of the table has a lot figure').toBeGreaterThan(1)
    // FACTS ONLY: the rows stand in the order they stood in, the sort is the one it was, nothing is marked best
    expect(await order()).toEqual(before)
    await expect(table).toHaveAttribute('data-sort', sort!)
    await expect(table.getByTestId('price-row-best')).toHaveCount(0)
    // the city pressed says its lot in full
    await expect(table.getByTestId('price-place-lot')).toContainText('each')
    expect(await sideways(page), 'the page scrolls sideways').toBe(false)
    await shot(page, `honest-prices-table-${glass.width}`)
    await closePrices(page)
    await closeGood(page)

    // ── SELL, AT A CITY SHE DOES NOT LIE IN: her hold's lots, on the rows and in the tray ──
    const away = await pressNearCity(face)
    await toFace(face, 'sell')
    const lots = face.getByTestId('trade-good-lot')
    await expect(lots.first(), `${away}: no good of her hold says what its lot sells for`).toBeVisible({ timeout: 60_000 })
    const lotRow = face.locator('[data-testid="trade-good"]', { has: page.getByTestId('trade-good-lot') }).first()
    const carried = await num(lotRow, 'data-units')
    const awayLot = lotRow.getByTestId('trade-good-lot')
    expect(await num(awayLot, 'data-units')).toBe(carried)
    expect(await num(awayLot, 'data-total')).toBeGreaterThan(0)
    expect(await sideways(page), 'the page scrolls sideways').toBe(false)
    await shot(page, `honest-prices-away-${glass.width}`)
    await lotRow.click()
    const tray = page.getByTestId('good-tray')
    await expect(tray.getByTestId('good-tray-lot')).toHaveAttribute('data-total', (await awayLot.getAttribute('data-total'))!)
    await expect(tray.getByTestId('good-tray-lot')).toContainText(`Sell ×${carried}`)
    await shot(page, `honest-prices-away-tray-${glass.width}`)
    await closeGood(page)

    // ── BUY, WHERE SHE LIES: what a unit costs her at the count chosen ──
    await page.locator(`[data-testid="city-chip"][data-port="${home}"]`).click()
    await expect(page.getByTestId('trade-board')).toHaveAttribute('data-city', home)
    await toFace(face, 'buy')
    const add = face.getByTestId('basket-add').first()
    await expect(add).toBeVisible({ timeout: 60_000 })
    const good = (await add.getAttribute('data-good'))!
    const goodRow = face.locator(`[data-testid="trade-good"][data-good="${good}"]`)
    const listed = await num(goodRow, 'data-price')
    await add.click()
    await expect(add, `${good}: its first count was never served`).toHaveAttribute('data-qty', /[1-9]/, { timeout: 60_000 })
    const basket = page.getByTestId('basket')
    await expect(basket).not.toHaveAttribute('data-pending', 'true', { timeout: 60_000 })
    const qty = await num(add, 'data-qty')
    expect(qty, 'the first count is one step or less').toBeGreaterThan(10)
    const cost = coins(await page.getByTestId('basket-cost').locator('[data-figure]').innerText())
    expect(await sideways(page), 'the page scrolls sideways').toBe(false)
    await shot(page, `honest-prices-buy-${glass.width}`)
    // its tray says what a unit costs her beside the line's cost: the cost over the count, never under the price of one
    const buyTray = await openGood(face, good, 'buy')
    const each = buyTray.getByTestId('basket-line-each')
    await expect(each).toContainText('each', { timeout: 60_000 })
    const paid = await num(each, 'data-each')
    expect(Math.abs(paid * qty - cost), `${await each.innerText()} x ${qty} is not the cost ${cost}`).toBeLessThan(1)
    expect(paid, `a unit costs her less than the listed ${listed}`).toBeGreaterThanOrEqual(listed - 0.5)
    // the row says it too, where it is another figure than the price of one
    const rowEach = goodRow.getByTestId('trade-good-each')
    if (Math.abs(paid - listed) >= 1) await expect(rowEach).toHaveAttribute('data-each', String(paid))
    else if ((await rowEach.count()) > 0) expect(Math.abs((await num(rowEach, 'data-each')) - paid)).toBeLessThan(0.001)
    await shot(page, `honest-prices-buy-tray-${glass.width}`)
    // BEFORE SHE BUYS A UNIT: the good's Prices table is for the count in her basket
    await buyTray.getByTestId('good-tray-prices').click()
    await expect(table).toHaveAttribute('data-ready', 'true', { timeout: 120_000 })
    await expect(table, 'the lot is not the count in her basket').toHaveAttribute('data-lot', String(qty), { timeout: 60_000 })
    await expect(table.getByTestId('price-lot-head')).toHaveText(`Sell ×${qty}`)
    await expect(table.getByTestId('price-row-best')).toHaveCount(0)
    const placeLot = table.getByTestId('price-place-lot')
    if ((await placeLot.count()) > 0) await placeLot.scrollIntoViewIfNeeded()
    await shot(page, `honest-prices-table-basket-${glass.width}`)
    await closePrices(page)
    await closeGood(page)
    // THE PRESS: her purse moves by the cost shown
    const purse = coins(await page.getByTestId('purse').innerText())
    await expect(page.getByTestId('basket-go')).toBeEnabled({ timeout: 60_000 })
    await page.getByTestId('basket-go').click()
    await expect(page.getByTestId('trade-toast')).toContainText(/^Bought /, { timeout: 60_000 })
    await expect.poll(async () => purse - coins(await page.getByTestId('purse').innerText()), { message: `Cost said ${cost}`, timeout: 30_000 }).toBe(cost)
  })
