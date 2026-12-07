// ════════════════════════════════════════════════════════════════════════════════════════════════════
// PRICES ARE WHAT HER FLEETS SAW (0563; owner row 406, the convenience plan's Leg 3) — through the doors a browser holds.
// ════════════════════════════════════════════════════════════════════════════════════════════════════
//
// The owner, 2026-12-07: "Prices" on any good: every known city with buy, sell, time away, profit on the hold, age of the price; sort
// Profit / Near / Price; best marked. Pin a good. His decision 2: known prices are SEEN prices: live for cities in her fleets' light
// and round her HQ; elsewhere the last price a fleet of hers saw, with its age.
//
// PURE UNIT SPEC, against the build's own world (tests/builtWorld.fixture.ts). It proves what the Prices table will stand on:
//   1. dark, the two reads say `{on: false}` and the pin door refuses E_NOT_IN_USE;
//   2. lit, a harbour in her light is LIVE at the very price `world.market` serves for it, with her hold's profit at that price;
//   3. a harbour she has left is served at the price her fleet SAW, with its age, when the market has moved since; where she lies is
//      live; `near` is soonest first, `profit` highest first, one best;
//   4. the pin: kept, listed, said by the read, refused over the cap, taken off;
//   5. a fleet that is not hers and an unknown sort are refused in the read's own words.

import { test, expect } from '@playwright/test'
import { openLocalDb, type LocalDb } from '../src/lib/db/localDb'
import { loadChain } from '../src/lib/db/chainSource.node.mjs'
import { builtWorldImage } from './builtWorld.fixture'
import {
  clearBackend,
  cmdPinGood,
  createLocalBackend,
  expectOk,
  setBackend,
  worldGoodPrices,
  worldMarket,
  worldPins,
  worldSnapshot,
  type GoodPrices,
  type GoodPricesSort,
} from '../src/lib/rpc'

let db: LocalDb

test.beforeAll(async () => {
  test.setTimeout(360_000)
  db = await openLocalDb({ loadChain, loadImage: builtWorldImage, dataDir: 'memory://', log: () => {} })
  setBackend(createLocalBackend(db))
})

test.afterAll(async () => {
  clearBackend()
  await db?.close()
})

type Lit = Extract<GoodPrices, { on: true }>

const knob = (key: string, value: unknown) =>
  db.pg.query('update public.world_config set value = $2::jsonb where key = $1', [key, JSON.stringify(value)])

async function me(): Promise<{ player: string; fleet: string }> {
  const r = await db.pg.query<{ player: string; fleet: string }>(
    'select p.id as player, f.id as fleet from public.players p join public.fleets f on f.player_id = p.id where p.auth_uid = $1 order by f.created_at limit 1',
    [db.authUid],
  )
  return r.rows[0]
}

async function lit(good: string, fleet: string | null, sort: GoodPricesSort): Promise<Lit> {
  const r = expectOk(await worldGoodPrices(good, fleet, sort))
  if (!r.on) throw new Error('world.good_prices answered {on: false} while lit')
  return r
}

test('dark: the reads say {on: false} and the pin door refuses', async () => {
  const snap = expectOk(await worldSnapshot())
  const good = snap.goods[0]
  expect(expectOk(await worldGoodPrices(good.id))).toEqual({ on: false })
  expect(expectOk(await worldPins())).toEqual({ on: false })
  const pin = await cmdPinGood(good.id, true)
  expect(pin.ok).toBe(false)
  if (!pin.ok) expect(pin.refusal.code).toBe('E_NOT_IN_USE')
})

test('lit: in her light the price is the market\'s own; a harbour she left is served as she saw it, with its age', async () => {
  const snap = expectOk(await worldSnapshot())
  const lis = snap.ports.find((p) => p.code === 'LIS')!
  const { player, fleet } = await me()
  await knob('seen_prices_enabled', true)
  await knob('chart_fog_enabled', true)
  // the light is judged on her fleet alone: no HQ circle
  await db.pg.query('delete from public.company_hqs where player_id = $1', [player])
  await db.pg.query("update public.fleets set status = 'DOCKED', port_id = $2, lat = null, lon = null where id = $1", [fleet, lis.id])

  // her cargo: a good Lisbon sells, 20 units at 3 a unit
  const market = expectOk(await worldMarket(lis.id))
  const sold = market.goods.find((g) => g.offered && g.buy > 0 && g.sell > 0)!
  expect(sold, 'Lisbon sells nothing').toBeTruthy()
  await db.pg.query('update public.ships set cargo = $2::jsonb, cargo_basis = $3::jsonb where fleet_id = $1', [
    fleet,
    JSON.stringify({ [sold.code]: 20 }),
    JSON.stringify({ [sold.code]: 3 }),
  ])

  // 1. IN HER LIGHT: Lisbon is live at world.market's own two prices, and the profit is her 20 units at that sell price less 3 each
  const here = await lit(sold.good_id, null, 'profit')
  expect(here.fog).toBe(true)
  expect(here.held).toBe(20)
  expect(here.pinned).toBe(false)
  const row = here.rows.find((r) => r.port === 'LIS')!
  expect(row, 'Lisbon is not listed while her fleet lies there').toBeTruthy()
  expect(row.live).toBe(true)
  expect(row.seen_at).toBeNull()
  expect(row.age_s).toBe(0)
  expect(row.buy).toBe(sold.buy)
  expect(row.sell).toBe(sold.sell)
  expect(row.fleet).toBe(fleet)
  expect(row.seconds).toBe(0)
  expect(row.units).toBe(20)
  expect(row.paid).toBe(3)
  expect(row.profit).toBe(Math.round(20 * (sold.sell - 3)))
  expect(here.rows.every((r) => r.live), 'a row out of her light was served live or a seen row exists before any call').toBe(true)
  expect(here.rows.filter((r) => r.best_sell)).toHaveLength(1)
  expect(here.rows[0].best_sell, 'profit: the best is not first').toBe(true)
  expect(here.rows.filter((r) => r.best_buy).length).toBeLessThanOrEqual(1)

  // 2. SHE CALLS (the store's one write, as her departure makes it), sails far away, and Lisbon's market moves
  await db.pg.query("select public.seen_prices_mark($1::uuid, $2::uuid, now() - interval '1 hour')", [player, lis.id])
  const far = await db.pg.query<{ id: string; code: string }>(
    `select p.id, p.code from voyage.reach_from($1::uuid) r join public.ports p on p.id = r.port_id
      where p.kind = 'HARBOUR' and r.nm >= 1500 order by r.nm, r.code limit 1`,
    [lis.id],
  )
  await db.pg.query("update public.fleets set status = 'DOCKED', port_id = $2, lat = null, lon = null where id = $1", [fleet, far.rows[0].id])
  await db.pg.query('update public.port_goods set stock = stock * 3 + 50 where port_id = $1 and good_id = $2', [lis.id, sold.good_id])
  const moved = expectOk(await worldMarket(lis.id)).goods.find((g) => g.good_id === sold.good_id)!
  expect(moved.sell, 'the scene did not move Lisbon\'s market').not.toBe(sold.sell)

  const away = await lit(sold.good_id, fleet, 'near')
  const seen = away.rows.find((r) => r.port === 'LIS')!
  expect(seen, 'the harbour she left is not listed').toBeTruthy()
  expect(seen.live).toBe(false)
  expect(seen.buy).toBe(sold.buy)
  expect(seen.sell, 'a seen price followed the market').toBe(sold.sell)
  expect(seen.age_s).toBeGreaterThanOrEqual(3599)
  expect(seen.age_s).toBeLessThan(3700)
  expect(seen.nm).toBeGreaterThanOrEqual(1400)
  expect(seen.seconds).toBeGreaterThan(0)
  expect(seen.profit).toBe(Math.round(20 * (sold.sell - 3)))
  // where she lies is live and soonest; near is soonest first
  expect(away.sorted_by).toBe('near')
  expect(away.rows[0].port).toBe(far.rows[0].code)
  expect(away.rows[0].live).toBe(true)
  expect(away.rows[0].seconds).toBe(0)
  const secs = away.rows.map((r) => r.seconds).filter((s): s is number => s !== null)
  expect([...secs].sort((a, b) => a - b)).toEqual(secs)
  // price, carrying the good: the highest sell first
  const byPrice = await lit(sold.good_id, fleet, 'price')
  expect(byPrice.sorted_by).toBe('sell')
  const sells = byPrice.rows.map((r) => r.sell).filter((s): s is number => s !== null)
  expect([...sells].sort((a, b) => b - a)).toEqual(sells)

  // 3. THE PIN
  const other = snap.goods.find((g) => g.id !== sold.good_id)!
  const pinned = expectOk(await cmdPinGood(sold.good_id, true))
  expect(pinned.pins).toBe(1)
  const pins = expectOk(await worldPins())
  expect(pins.on && pins.company ? pins.goods.map((g) => g.code) : null).toEqual([sold.code])
  expect((await lit(sold.good_id, fleet, 'near')).pinned).toBe(true)
  await knob('pin_cap', 1)
  const full = await cmdPinGood(other.id, true)
  expect(full.ok).toBe(false)
  if (!full.ok) expect(full.refusal.code).toBe('E_PIN_FULL')
  await knob('pin_cap', 12)
  expect(expectOk(await cmdPinGood(sold.good_id, false)).pins).toBe(0)

  // 4. REFUSALS, in the read's own words
  const stranger = await db.pg.query<{ id: string }>('select f.id from public.fleets f where f.player_id <> $1 limit 1', [player])
  const notHers = await worldGoodPrices(sold.good_id, stranger.rows[0].id)
  expect(notHers.ok).toBe(false)
  if (!notHers.ok) expect(notHers.refusal.code).toBe('E_NOT_YOURS')
  const badSort = await worldGoodPrices(sold.good_id, fleet, 'cheap' as GoodPricesSort)
  expect(badSort.ok).toBe(false)
  if (!badSort.ok) expect(badSort.refusal.code).toBe('E_BAD_SORT')
})
