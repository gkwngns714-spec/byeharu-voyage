// ════════════════════════════════════════════════════════════════════════════════════════════════════
// STORED GOODS ARE SOLD AT THEIR CITY'S MARKET (0548), AND A LAND HAUL IS NOT "BOUGHT" — through the doors a browser holds.
// ════════════════════════════════════════════════════════════════════════════════════════════════════
//
// The owner, 2026-12-07 (rows 399, 401): "black coral, i received them from land, and now when i want to sell, i have a bought price?
// this is wrong" · "if it is in storage, i should be able to sell this."
//
// PURE UNIT SPEC, against the build's own world (tests/builtWorld.fixture.ts). It proves what HQ's Storage tray and the sell faces
// stand on:
//   1. a Land haul lies in Storage at a cost of 0 (the Land's own writer, public.storage_put at 0): its dry run says cost 0 and the
//      whole sale as profit, and moves nothing; the sale then moves exactly that, with no fleet asked;
//   2. taken on board, that haul's served cost a unit is 0 (`FleetView.cargo_basis`, read by `paidPerTun`): the figure the sell faces
//      key "Not bought" on, and its sale from the hold says cost 0 too;
//   3. a bought line sells at the cost Storage knows; all of a line empties it; an empty line is refused in the sale's own words;
//   4. a statement the server cut at its time limit (SQLSTATE 57014) is a fault with a player's sentence, never PostgreSQL's.

import { test, expect } from '@playwright/test'
import { openLocalDb, type LocalDb } from '../src/lib/db/localDb'
import { loadChain } from '../src/lib/db/chainSource.node.mjs'
import { builtWorldImage } from './builtWorld.fixture'
import { paidPerTun } from '../src/domain/fleet'
import { saleEstimate } from '../src/domain/order'
import {
  clearBackend,
  cmdIssue,
  cmdPreview,
  cmdPreviewSellStored,
  cmdSellStored,
  createLocalBackend,
  expectOk,
  fromError,
  setBackend,
  worldFleets,
  worldLedger,
  worldMarket,
  worldSnapshot,
  worldWarehouse,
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

async function playerId(): Promise<string> {
  const r = await db.pg.query<{ id: string }>('select id from public.players where auth_uid = $1', [db.authUid])
  return r.rows[0].id
}

/** What a Land haul's own writer does (public.land_settle: public.storage_put at a cost of 0), or a bought line at `basis`. */
async function keep(player: string, port: string, good: string, units: number, basis: number): Promise<void> {
  await db.pg.query('select public.storage_put($1::uuid, $2::uuid, $3::uuid, $4::numeric, $5::numeric)', [player, port, good, units, basis])
}

const purse = async () => expectOk(await worldLedger()).ducats ?? 0
const storedOf = async (port: string, code: string) => expectOk(await worldWarehouse(port, null)).stored.find((g) => g.good === code)?.qty ?? 0

test('a Land haul in Storage sells at the market with no fleet: cost 0, the dry run moves nothing, the sale moves what it said', async () => {
  const snap = expectOk(await worldSnapshot())
  const lis = snap.ports.find((p) => p.code === 'LIS')!
  const market = expectOk(await worldMarket(lis.id))
  // two goods Lisbon trades: the first stands for the Land haul, the second for a bought line
  const [land, paid] = market.goods.filter((g) => g.sell > 0)
  expect(land && paid, 'Lisbon trades fewer than two goods').toBeTruthy()
  const player = await playerId()
  await keep(player, lis.id, land.good_id, 30, 0)
  await keep(player, lis.id, paid.good_id, 6, 9)

  // 1. THE DRY RUN: the sale's own figures, nothing moved
  const purse0 = await purse()
  const dry = expectOk(await cmdPreviewSellStored(lis.id, land.good_id, 10))
  expect(dry.result, 'a dry run answered a sale').toBeUndefined()
  const est = saleEstimate(dry.estimate!)
  expect(est.qty).toBe(10)
  expect(est.total).toBeGreaterThan(0)
  expect(est.cost, 'a Land haul was given a cost').toBe(0)
  expect(est.profit, 'the profit of a haul that cost nothing is not the whole sale').toBe(est.total)
  expect(est.wages).toBe(0)
  expect(est.dock_fee).toBe(0)
  expect(await storedOf(lis.id, land.code)).toBe(30)
  expect(await purse()).toBe(purse0)

  // 2. THE SALE: exactly those units leave, her purse takes the total less the tax, and Storage says what is left
  const sold = expectOk(await cmdSellStored(lis.id, land.good_id, 10))
  const got = saleEstimate(sold.result!)
  expect(got.qty).toBe(10)
  expect(got.total).toBe(est.total)
  expect(got.cost).toBe(0)
  expect(Number(sold.result!.stored_here)).toBe(20)
  expect(await storedOf(lis.id, land.code)).toBe(20)
  expect(await purse()).toBe(purse0 + (got.total as number) - (got.tax ?? 0))
  const ev = await db.pg.query<{ payload: Record<string, unknown> }>(
    "select payload from public.events where player_id = $1 and kind = 'SOLD' order by created_at desc limit 1",
    [player],
  )
  expect(ev.rows[0].payload.from).toBe('storage')
  expect('fleet' in ev.rows[0].payload, 'a sale from Storage named a fleet').toBe(false)
  expect(Number(ev.rows[0].payload.cost)).toBe(0)

  // 3. A BOUGHT LINE: its cost is Storage's own (units x 9); all of it (no count) empties the line; then there is none to sell
  const bought = saleEstimate(expectOk(await cmdSellStored(lis.id, paid.good_id, null)).result!)
  expect(bought.qty).toBe(6)
  expect(bought.cost).toBe(54)
  expect(bought.profit).toBe((bought.total as number) - 54)
  expect(await storedOf(lis.id, paid.code)).toBe(0)
  const none = await cmdSellStored(lis.id, paid.good_id, null)
  expect(none.ok).toBe(false)
  if (!none.ok) expect(none.refusal.code).toBe('E_NONE_STORED')
})

test('a Land haul taken on board is served at a cost of 0 a unit (what "Not bought" reads), and its sale from the hold costs 0', async () => {
  const snap = expectOk(await worldSnapshot())
  const lis = snap.ports.find((p) => p.code === 'LIS')!
  const market = expectOk(await worldMarket(lis.id))
  const land = market.goods.filter((g) => g.sell > 0)[0]
  const player = await playerId()
  await keep(player, lis.id, land.good_id, 4, 0)
  const before = expectOk(await worldFleets())[0]
  const had = await storedOf(lis.id, land.code)
  const took = await cmdIssue(before.id, `TAKE ${land.code} 4`, before.version, null)
  expect(took.ok, took.ok ? '' : took.refusal.sentence).toBe(true)
  expect(await storedOf(lis.id, land.code)).toBe(had - 4)
  const fleet = expectOk(await worldFleets())[0]
  // the one reading the sell faces print a paid price from: 0 is "not bought", never "Bought 0"
  expect(paidPerTun(fleet, land.code)).toBe(0)
  const dry = expectOk(await cmdPreview(fleet.id, `SELL ${land.code} ALL`, null))
  const est = saleEstimate(dry.estimate!)
  expect(est.cost).toBe(0)
  expect(est.profit).toBe(est.total)
})

test('a statement cut at the time limit is a fault in a player\'s words (E_TIMEOUT), never PostgreSQL\'s', () => {
  const cut = fromError({ code: '57014', message: 'canceling statement due to statement timeout', details: null, hint: null })
  expect(cut.code).toBe('E_TIMEOUT')
  expect(cut.source).toBe('fault')
  expect(cut.sentence).toBe('Server busy. Try again.')
  expect(cut.sentence).not.toMatch(/statement/i)
  // every other fault keeps the layer's own words
  expect(fromError({ code: 'XX000', message: 'boom' }).sentence).toBe('boom')
})
