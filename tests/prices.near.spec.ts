import { test, expect, type Locator, type Page } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { reachable, ready } from './appReady.fixture'
import { sendTray } from './sendTray.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'
import { sellsAt, soldAt, type NearRule } from '../src/domain/market/nearPrice'
import { QUEST_FACES } from '../src/domain/quests'
import type { GoodPriceRow } from '../src/lib/rpc'

// ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
// PRICES ARE NEAR (the play-test of 2026-12-28, ~/dev/playtest2-shots/steplog.txt: a newcomer needed 26 minutes to find the Prices
// table, three presses deep; until then Trade's Sell said only "No cargo", a job's sheet did not say where its good is sold)
// ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
//
//   R0  (pure) WHICH CITY A ROW NAMES (src/domain/market/nearPrice.ts): the city that pays most, never the one she buys at, never a
//       city in a closed square, never one no course reaches, never a price seen before this week's list; the nearest seller.
//   R1  (pure) the quest step that teaches prices rings the Prices press.
//   T1  TRADE, SELL: each good of her hold has ONE Prices press beside its row, 44 px at the least each way, sharing no pixel with
//       the row's own press or its tick. It opens the good's Prices table; Back closes the table and Trade is as it was.
//   T2  A JOB'S SHEET says where its good is sold in one line (the nearest city she knows that sells it, its price, how far; the
//       figure is the table's own), or that no city she knows sells it; and its Prices press on that line.
//   T3  TRADE, BUY: the same press on every good; under each row one line names the city that pays most and how far (or says no
//       buyer she knows), the figure is the table's own for that city, it is not the city she lies in, and no profit is said. Back keeps her basket.
//   T4  SELL WITH NO CARGO: one line and one press, which opens Buy.
//   T5  CARGO: the same press on every line, By place and By good.
//   T6  SEND: the same press on a stop's buy lines; Back keeps her plan.
// The world is production's (seen prices, the fog, the week's list and its fall, the map squares, ship jobs). She lies at Lisbon with
// 60 of a good a near city sells and 30 wine on board, and Lisbon has a job for 40 of that good. No price is compared with a number: a figure with itself.
// 390 and 1440.

test.use({ locale: 'en-US' })

const WORLD = `
  update public.world_config set value = 'true'::jsonb
   where key in ('seen_prices_enabled', 'chart_fog_enabled', 'week_prices_enabled', 'price_fall_enabled', 'fleet_jobs_enabled', 'map_squares_on', 'hold_requests_enabled');
  update public.world_config set value = to_jsonb(1) where key = 'price_fall_half_share';
  select public.week_turn(now());
  create function public.spec_near_scene() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
  declare
    v_port uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
    v_good uuid;
    v_code text;
    v_mid  numeric;
  begin
    if pg_trigger_depth() > 1 then return null; end if;
    if exists (select 1 from public.players p where p.id = new.player_id and p.is_npc) then return null; end if;
    -- the job's good: one Lisbon does not sell, sold at the nearest harbour that sells such a good (so its seller is in her light)
    select g.id, g.code into v_good, v_code
      from voyage.reach_from(v_port) r
      join public.ports p on p.id = r.port_id and p.kind = 'HARBOUR'
     cross join lateral public.port_offered_goods(r.port_id) o
      join public.goods g on g.id = o.good_id and g.code <> 'wine'
      join public.port_goods pg on pg.port_id = v_port and pg.good_id = g.id
     where r.nm < 300 and not public.port_offers(v_port, g.id)
     order by r.nm, g.code limit 1;
    update public.ships set cargo = jsonb_build_object(v_code, 60, 'wine', 30), cargo_basis = jsonb_build_object(v_code, 100, 'wine', 10) where id = new.id;
    select round(q.mid, 2) into v_mid from world.price(v_port, v_good) q;
    insert into public.trade_contracts
      (port_id, good_id, posted_day, seq, qty, premium_pct, mid_at_post, premium_per_unit, premium_ducats, expires_day, status, escrow, size)
    values
      (v_port, v_good, world.game_day(), 101, 40, 0.15, v_mid, round(v_mid * 0.15, 2), ceil(round(v_mid * 0.15, 2) * 40), world.game_day() + 2, 'open', 0, 'hold')
    on conflict do nothing;
    return null;
  end $$;
  create trigger spec_near_scene after insert on public.ships for each row when (new.is_flagship) execute function public.spec_near_scene();
`

const SIZES = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
] as const

const SHOTS = process.env.BV_SHOTS ?? null
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return
  mkdirSync(SHOTS, { recursive: true })
  await page.waitForTimeout(700) // a tray's slide has ended
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) })
}

// ── R0, R1: pure ──

const row = (p: Partial<GoodPriceRow> & { port: string }): GoodPriceRow => ({
  port_id: p.port, name: p.port, buy: null, sell: null, live: true, seen_at: null, age_s: 0, fleet: 'f', nm: null, seconds: 60, units: 0, paid: null,
  profit: null, best_buy: false, best_sell: false, ...p,
})
const TURN = Date.parse('2026-12-21T15:00:00Z')
const rule = (closed: readonly string[] = [], sinceMs: number | null = TURN): NearRule => ({ open: (port) => !closed.includes(port), sinceMs })

test('R0 (pure): the city a row names', () => {
  const rows = [
    row({ port: 'HERE', buy: 70, sell: 69, seconds: 0 }),
    row({ port: 'NEAR', sell: 83, seconds: 180 }),
    row({ port: 'DEAR', sell: 101, seconds: 480 }),
    row({ port: 'SHUT', sell: 400, seconds: 600 }), // in a closed square
    row({ port: 'LOST', sell: 300, seconds: null }), // no course reaches it
    row({ port: 'OLD', sell: 250, live: false, seen_at: '2026-12-20T10:00:00Z', age_s: 9 }), // seen before the week's list turned
    row({ port: 'SEEN', sell: 90, live: false, seen_at: '2026-12-22T10:00:00Z', age_s: 9, seconds: 900 }), // seen this week
    row({ port: 'NONE', sell: null, buy: 60, seconds: 120 }),
  ]
  // the dearest she may name, and never where she buys it
  expect(sellsAt(rows, 'HERE', rule(['SHUT']))?.port).toBe('DEAR')
  expect(sellsAt(rows, 'DEAR', rule(['SHUT']))?.port).toBe('SEEN')
  // a square opened: its city may be named
  expect(sellsAt(rows, 'HERE', rule())?.port).toBe('SHUT')
  // the week not known: only a city in her light
  expect(sellsAt(rows, 'DEAR', rule(['SHUT'], null))?.port).toBe('NEAR')
  // two that pay the same: the nearer
  expect(sellsAt([row({ port: 'FAR', sell: 5, seconds: 900 }), row({ port: 'BY', sell: 5, seconds: 30 })], null, rule())?.port).toBe('BY')
  // none: nothing is named
  expect(sellsAt([row({ port: 'HERE', sell: 9, seconds: 0 })], 'HERE', rule())).toBeNull()
  expect(sellsAt([], 'HERE', rule())).toBeNull()

  // where it is SOLD: the nearest seller, where she lies included; of two as near, the cheaper
  expect(soldAt(rows, rule())?.port).toBe('HERE')
  expect(soldAt(rows.slice(1), rule())?.port).toBe('NONE')
  expect(soldAt([row({ port: 'A', buy: 9, seconds: 60 }), row({ port: 'B', buy: 7, seconds: 60 })], rule())?.port).toBe('B')
  expect(soldAt([row({ port: 'A', buy: 9, seconds: 60 })], rule(['A']))).toBeNull()
  expect(soldAt([row({ port: 'A', buy: 9, seconds: null })], rule())).toBeNull()
  expect(soldAt([row({ port: 'A', sell: 9 })], rule())).toBeNull()
})

test('R1 (pure): the step that teaches prices rings the Prices press', () => {
  const ring = QUEST_FACES.prices.ring
  expect(typeof ring === 'string' ? ring : ring[0]).toBe('row-prices')
})

// ── the browser ──

type Box = { x: number; y: number; width: number; height: number }
const meet = (a: Box, b: Box) => a.x < b.x + b.width - 0.5 && b.x < a.x + a.width - 0.5 && a.y < b.y + b.height - 0.5 && b.y < a.y + a.height - 0.5
const boxOf = async (l: Locator): Promise<Box> => {
  const b = await l.boundingBox()
  expect(b, 'not drawn').not.toBeNull()
  return b as Box
}
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)

/** A Prices press: 44 px at the least each way, inside the glass, and sharing no pixel with the presses beside it. */
async function pressLaws(page: Page, cell: Locator, others: readonly Locator[], where: string) {
  const c = await boxOf(cell)
  expect(c.width, `${where}: the Prices press is ${c.width} px wide`).toBeGreaterThanOrEqual(44)
  expect(c.height, `${where}: the Prices press is ${c.height} px high`).toBeGreaterThanOrEqual(44)
  const glass = page.viewportSize()!
  expect(c.x, `${where}: off the glass at the left`).toBeGreaterThanOrEqual(0)
  expect(c.x + c.width, `${where}: off the glass at the right`).toBeLessThanOrEqual(glass.width + 0.5)
  for (const o of others) {
    if ((await o.count()) === 0) continue
    expect(meet(c, await boxOf(o.first())), `${where}: the Prices press lies over another press`).toBe(false)
  }
  await expect(cell, `${where}: the Prices press is disabled`).toBeEnabled()
}

/** No drawn text under `sel` is under 13 px, none is the placeholder dash, and no name is cut. */
async function laws(page: Page, sel: string, where: string) {
  const bad = await page.evaluate((s) => {
    const out: string[] = []
    for (const root of document.querySelectorAll<HTMLElement>(s)) {
      const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        const text = (n.textContent ?? '').trim()
        const el = n.parentElement
        if (!text || !el) continue
        const r = el.getBoundingClientRect()
        if (r.width === 0 || r.height === 0) continue
        if (parseFloat(getComputedStyle(el).fontSize) < 13) out.push(`"${text}" is under 13 px`)
        if (text === '—') out.push('a placeholder dash')
      }
      for (const el of root.querySelectorAll<HTMLElement>('[data-name]')) {
        if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== 'visible') out.push(`the name "${el.textContent}" is cut`)
      }
    }
    return out
  }, sel)
  expect(bad, `${where}: ${bad.join('; ')}`).toEqual([])
}

/** The Prices table, open and answered for `good`. */
async function table(page: Page, good: string): Promise<Locator> {
  const t = page.getByTestId('prices-panel').getByTestId('price-table')
  await expect(t).toHaveAttribute('data-ready', 'true', { timeout: 120_000 })
  await expect(t).toHaveAttribute('data-good', good)
  return t
}

/** Back: the table goes, and nothing else. */
async function back(page: Page) {
  await page.goBack()
  await expect(page.getByTestId('prices-panel')).toHaveCount(0)
}

async function serve(page: Page) {
  await serveWorldImage(page, await patchedWorldImage('prices-near', async (pg) => void (await pg.exec(WORLD))))
}

for (const size of SIZES) {
  test.describe(`Prices are near at ${size.width}×${size.height}`, () => {
    test.use({ viewport: size })

    test('Trade: the Prices press on Sell and Buy, the city a Buy row names, a job says where its good is sold, an empty Sell leads to Buy', async ({ page, request, baseURL }) => {
      test.setTimeout(600_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await serve(page)
      await page.goto('command')
      await ready(page)
      const tabs = page.getByTestId('trade-face')
      const board = page.getByTestId('trade-board')
      await expect(tabs).toHaveAttribute('data-face', 'sell', { timeout: 120_000 })
      const home = (await board.getAttribute('data-city'))!

      // ── T1 SELL: one Prices press a good, beside the row ──
      const lines = page.getByTestId('sell-line')
      await expect(lines).toHaveCount(2, { timeout: 60_000 })
      for (const line of await lines.all()) {
        const cell = line.getByTestId('row-prices')
        await expect(cell).toHaveCount(1)
        await pressLaws(page, cell, [line.getByTestId('sell-line-open'), line.getByTestId('sell-tick')], `Sell, ${await line.getAttribute('data-good')}`)
        await expect(cell).toHaveText('Prices')
      }
      expect(await sideways(page), 'Sell scrolls sideways').toBe(false)
      await laws(page, '[data-testid="trade-board"]', 'Sell')
      await shot(page, `near-sell-${size.width}`)
      const carried = (await page.locator('[data-testid="sell-line"]:not([data-good="wine"])').getAttribute('data-good'))!
      await page.locator(`[data-testid="sell-line"][data-good="${carried}"]`).getByTestId('row-prices').click()
      await table(page, carried)
      await shot(page, `near-sell-table-${size.width}`)
      await back(page)
      await expect(tabs, 'Back left the Sell face').toHaveAttribute('data-face', 'sell')
      await expect(board).toHaveAttribute('data-city', home)
      await expect(lines).toHaveCount(2)
      await expect(page.getByTestId('good-tray'), 'the Prices press opened the good too').toHaveCount(0)

      // ── T2 A JOB'S SHEET: where its good is sold ──
      await tabs.getByRole('tab', { name: 'Jobs', exact: true }).click()
      const job = page.locator(`[data-testid="job-row"][data-good="${carried}"]`)
      await expect(job).toBeVisible({ timeout: 60_000 })
      await job.click()
      const tray = page.getByTestId('job-tray')
      const sold = tray.getByTestId('job-tray-sold')
      await expect(sold).toContainText('Sold in')
      // answered: a city, or that none she knows sells it
      await expect(tray.locator('[data-testid="job-tray-sold"][data-port], [data-testid="job-tray-sold"][data-none]')).toHaveCount(1, { timeout: 120_000 })
      // the scene's good is sold at a harbour in her light: the line names a city, its price and how far, with the Prices press on it
      const soldAtPort = await sold.getAttribute('data-port')
      expect(soldAtPort, 'the sheet knows no city that sells the good').not.toBeNull()
      const soldWords = (await sold.innerText()).replace(/\s+/g, ' ').trim()
      expect(soldWords, 'the line is a city, its price and how far').toMatch(/^Sold in .+ · Buy [\d,.]+ · (Here|\d+[smhd]( \d+[smhd])?) Prices$/)
      const jobPrices = tray.getByTestId('job-tray-prices')
      await page.waitForTimeout(700) // the sheet's slide has ended
      await pressLaws(page, jobPrices, [], 'the job sheet')
      await shot(page, `near-job-${size.width}`)
      await jobPrices.click()
      const jobTable = await table(page, carried)
      // the figure is the table's own for that city
      const sells = jobTable.locator(`[data-testid="price-row"][data-port="${soldAtPort}"]`)
      const buy = (await sells.getByTestId('price-row-buy').innerText()).trim()
      expect(buy, 'the city named does not sell the good in its table').not.toBe('')
      expect(soldWords).toContain(` · Buy ${buy} · `)
      await back(page)
      await expect(tray, 'Back took the sheet too').toBeVisible()
      await tray.getByTestId('tray-close').click()
      await expect(tray).toHaveCount(0)

      // ── her hold sold: the Sell face is empty ──
      await tabs.getByRole('tab', { name: 'Sell', exact: true }).click()
      await expect(page.getByTestId('sell-go')).toBeEnabled({ timeout: 120_000 })
      await page.getByTestId('sell-go').click()
      await expect(tabs, 'a hold sold empty turns to Buy').toHaveAttribute('data-face', 'buy', { timeout: 120_000 })

      // ── T3 BUY: the same press on every good; a city named ──
      const goods = page.locator('[data-testid="trade-good"][data-buy]')
      await expect(goods.first()).toBeVisible({ timeout: 120_000 })
      const n = await goods.count()
      expect(n).toBeGreaterThan(0)
      // a good in her basket, to see that Back keeps it
      await page.getByTestId('basket-add').first().click()
      await expect(page.getByTestId('basket')).toHaveAttribute('data-goods', '1')
      // the cities land together, once
      const named = page.locator('[data-testid="row-sells"][data-near]')
      await expect(named.first(), 'no good of Lisbon was given a city it sells at').toBeVisible({ timeout: 180_000 })
      for (let i = 0; i < n; i++) {
        const line = goods.nth(i).locator('xpath=ancestor::*[@data-good-line][1]')
        const cell = line.getByTestId('row-prices')
        await expect(cell).toHaveCount(1)
        await cell.scrollIntoViewIfNeeded()
        await pressLaws(page, cell, [goods.nth(i), line.getByTestId('basket-add')], `Buy, ${await goods.nth(i).getAttribute('data-good')}`)
        await expect(cell).toHaveText('Prices')
        // one line under the row: a city, or that no city she knows pays for it; never empty once answered
        await expect(line.locator('[data-testid="row-sells"][data-near], [data-testid="row-sells"][data-none]')).toHaveCount(1)
      }
      expect(await sideways(page), 'Buy scrolls sideways').toBe(false)
      await laws(page, '[data-testid="trade-board"]', 'Buy')
      // nothing is decided for her: no profit, no best, on the board
      expect(await board.innerText()).not.toMatch(/profit|best/i)
      await page.evaluate(() => window.scrollTo(0, 0))
      await shot(page, `near-buy-${size.width}`)

      const says = named.first()
      const to = (await says.getAttribute('data-near'))!
      expect(to, 'the city named is the city she lies in').not.toBe(home)
      const words = (await says.innerText()).replace(/\s+/g, ' ').trim()
      expect(words, 'the line says the city, what it pays and how far').toMatch(/^.+ pays [\d,.]+ · \d+[smhd]( \d+[smhd])?$/)
      const figure = words.match(/ pays ([\d,.]+) · /)![1]
      const goodLine = says.locator('xpath=ancestor::*[@data-good-line][1]')
      const good = (await goodLine.locator('[data-testid="trade-good"]').getAttribute('data-good'))!
      const cell = goodLine.getByTestId('row-prices')
      await cell.scrollIntoViewIfNeeded()
      await cell.click()
      const t = await table(page, good)
      const there = t.locator(`[data-testid="price-row"][data-port="${to}"]`)
      await expect(there, 'the city named is not in the table').toHaveCount(1)
      await expect(there, 'the city named is where she lies').not.toHaveAttribute('data-here', /.*/)
      expect((await there.getByTestId('price-row-sell').innerText()).trim(), 'the row and the table disagree').toBe(figure)
      expect(words).toContain((await there.getByTestId('price-row-name').innerText()).trim())
      await shot(page, `near-buy-table-${size.width}`)
      await back(page)
      await expect(tabs).toHaveAttribute('data-face', 'buy')
      await expect(board).toHaveAttribute('data-city', home)
      await expect(page.getByTestId('basket'), 'Back emptied her basket').toHaveAttribute('data-goods', '1')
      await expect(page.getByTestId('good-tray')).toHaveCount(0)

      // another city's board is to read: the press is there, and no city is named (how far is measured from her fleet)
      const other = page.locator(`[data-testid="city-chip"]:not([data-port="${home}"])`).first()
      await other.click()
      await expect(board).not.toHaveAttribute('data-city', home)
      await expect(page.locator('[data-testid="trade-good"], [data-testid="trade-board-empty"]').first()).toBeVisible({ timeout: 120_000 })
      await expect(page.getByTestId('row-sells')).toHaveCount(0)
      if ((await page.getByTestId('trade-good').count()) > 0) await expect(page.getByTestId('row-prices').first()).toHaveText('Prices')
      await page.locator(`[data-testid="city-chip"][data-port="${home}"]`).click()
      await expect(board).toHaveAttribute('data-city', home)

      // ── T4 SELL WITH NO CARGO: one line, one press ──
      await tabs.getByRole('tab', { name: 'Sell', exact: true }).click()
      await expect(tabs).toHaveAttribute('data-face', 'sell')
      const empty = page.getByTestId('sell-empty')
      await expect(empty).toHaveText('No cargo. See what this city sells.')
      const toBuy = page.getByTestId('sell-empty-buy')
      await expect(toBuy).toHaveCount(1)
      const b = await boxOf(toBuy)
      expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(44)
      expect(await sideways(page), 'the empty Sell scrolls sideways').toBe(false)
      await shot(page, `near-sell-empty-${size.width}`)
      await toBuy.click()
      await expect(tabs).toHaveAttribute('data-face', 'buy')
      await expect(goods.first()).toBeVisible()
    })

    test('Cargo: the Prices press on every line, By place and By good', async ({ page, request, baseURL }) => {
      test.setTimeout(600_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await serve(page)
      await page.goto('cargo')
      await ready(page)
      const lines = page.getByTestId('cargo-line')
      await expect(lines).toHaveCount(2, { timeout: 120_000 })
      for (const line of await lines.all()) {
        const cell = line.locator('xpath=ancestor::*[@data-good-line][1]').getByTestId('row-prices')
        await expect(cell).toHaveCount(1)
        await pressLaws(page, cell, [line], `Cargo, ${await line.getAttribute('data-good')}`)
        await expect(cell).toHaveText('Prices')
      }
      expect(await sideways(page), 'Cargo scrolls sideways').toBe(false)
      await laws(page, '[data-testid="cargo-blocks"]', 'Cargo')
      await shot(page, `near-cargo-${size.width}`)
      const first = lines.first()
      const good = (await first.getAttribute('data-good'))!
      await first.locator('xpath=ancestor::*[@data-good-line][1]').getByTestId('row-prices').click()
      await table(page, good)
      await expect(page.getByTestId('good-panel'), 'the Prices press opened the good too').toHaveCount(0)
      await shot(page, `near-cargo-table-${size.width}`)
      await back(page)
      await expect(lines).toHaveCount(2)

      // By good: one press a good, on the good's own line
      await page.getByRole('radio', { name: 'By good' }).or(page.getByRole('tab', { name: 'By good' })).or(page.getByRole('button', { name: 'By good' })).first().click()
      await expect(page.getByTestId('cargo-blocks')).toHaveAttribute('data-face', 'good')
      const blocks = page.getByTestId('cargo-good')
      await expect(blocks).toHaveCount(2)
      for (const block of await blocks.all()) {
        const cell = block.getByTestId('row-prices')
        await expect(cell).toHaveCount(1)
        await pressLaws(page, cell, [block.getByTestId('cargo-lie')], `By good, ${await block.getAttribute('data-good')}`)
      }
      await shot(page, `near-cargo-good-${size.width}`)
      const g = (await blocks.first().getAttribute('data-good'))!
      await blocks.first().getByTestId('row-prices').click()
      await table(page, g)
      await back(page)
      await expect(blocks).toHaveCount(2)
    })
    test('Send: the Prices press on a stop\'s buy lines, a city named where she lies, and Back keeps her plan', async ({ page, request, baseURL }) => {
      test.setTimeout(600_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await serve(page)
      await page.goto('fleets')
      await ready(page)
      await page.getByTestId('fleet-send-open').first().click({ timeout: 120_000 })
      const tray = sendTray(page)
      await expect(tray).toBeVisible({ timeout: 120_000 })
      await tray.getByTestId('send-add').click()
      await tray.getByTestId('send-city-row').first().click()
      await expect(tray.getByTestId('week-stop')).toHaveCount(2, { timeout: 60_000 })

      // ── where she lies: every buy line has the press, and a city is named ──
      await tray.getByTestId('week-stop').first().click()
      const buys = tray.getByTestId('week-stop-buy')
      await expect(buys, 'her city\'s prices never answered').toBeVisible({ timeout: 120_000 })
      const lines = buys.locator('li')
      const n = await lines.count()
      expect(n).toBeGreaterThan(0)
      const named = buys.locator('[data-testid="row-sells"][data-near]')
      await expect(named.first(), 'no good was given a city it sells at').toBeVisible({ timeout: 180_000 })
      for (let i = 0; i < n; i++) {
        const cell = lines.nth(i).getByTestId('row-prices')
        await expect(cell).toHaveCount(1)
        await cell.scrollIntoViewIfNeeded()
        const steps = await lines.nth(i).locator('[data-testid^="week-units-"] button').all()
        await pressLaws(page, cell, steps, `Send, line ${i + 1}`)
      }
      expect(await sideways(page), 'Send scrolls sideways').toBe(false)
      await laws(page, '[data-testid="week-stop-buy"]', 'Send')
      // a purchase in her plan, to see that Back keeps it
      const first = lines.first()
      const units = first.locator('[data-testid^="week-units-"]')
      await first.locator('button', { hasText: /^(Max|All)$/ }).first().click({ timeout: 30_000 })
      await expect.poll(async () => Number(await units.getAttribute('data-value')), { timeout: 30_000 }).toBeGreaterThan(0)
      const chosen = await units.getAttribute('data-value')
      await first.scrollIntoViewIfNeeded()
      await shot(page, `near-send-${size.width}`)

      const says = named.first()
      const to = (await says.getAttribute('data-near'))!
      const figure = (await says.innerText()).replace(/\s+/g, ' ').trim().match(/ pays ([\d,.]+) · /)![1]
      const li = says.locator('xpath=ancestor::li[1]')
      const good = (await li.getAttribute('data-testid'))!.replace('week-buy-', '')
      const cell = li.getByTestId('row-prices')
      await cell.scrollIntoViewIfNeeded()
      await cell.click()
      const t = await table(page, good)
      expect((await t.locator(`[data-testid="price-row"][data-port="${to}"]`).getByTestId('price-row-sell').innerText()).trim(), 'the line and the table disagree').toBe(figure)
      await shot(page, `near-send-table-${size.width}`)
      await back(page)
      // her plan is as it was: the tray, the stop's face, the stops and the purchase
      await expect(tray, 'Back closed the Send tray').toBeVisible()
      await expect(buys, 'Back left the stop\'s face').toBeVisible()
      await expect(units, 'Back took her purchase out of the plan').toHaveAttribute('data-value', chosen!)
      await tray.getByTestId('send-face-back').click()
      await expect(tray.getByTestId('week-stop')).toHaveCount(2)

      // ── a later stop: the press, and no city named (how far is measured from her fleet) ──
      await tray.getByTestId('week-stop').last().click()
      await expect(tray.locator('[data-testid="week-stop-buy"], [data-testid="send-face"]').first()).toBeVisible({ timeout: 60_000 })
      if (await tray.getByTestId('week-stop-buy').waitFor({ state: 'visible', timeout: 60_000 }).then(() => true, () => false)) {
        await expect(tray.getByTestId('row-prices').first()).toHaveText('Prices')
        await expect(tray.getByTestId('row-sells')).toHaveCount(0)
      }
    })
  })
}
