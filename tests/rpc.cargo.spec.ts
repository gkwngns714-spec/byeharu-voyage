// ════════════════════════════════════════════════════════════════════════════════════════════════════
// CARGO IS READ ONCE, AND MOVES BETWEEN TWO FLEETS IN ONE PORT (0562) — through the doors a browser holds.
// ════════════════════════════════════════════════════════════════════════════════════════════════════
//
// The owner, 2026-12-07 (row 406, the convenience plan, Leg 2): an inventory of everything she holds, with its worth; cargo from fleet
// to fleet in the SAME PORT, FREE, AT ONCE.
//
// PURE UNIT SPEC, against the build's own world (tests/builtWorld.fixture.ts). It proves what the Cargo tab will stand on:
//   1. world.cargo() is ONE read of her purse, each fleet (where she is, her hold, each good aboard with what was paid and its value
//      at the city's bid), each city's Storage, her ships' worth, and Worth = coin + cargo + storage + ships; its figures are the
//      ones the other reads serve (world.fleets' free hold and cost, world.warehouse's use, world.ledger's purse);
//   2. cmd.move_cargo(from, to, good, units) moves cargo between two of her fleets lying in one port, with its cost, for no coin; the
//      taker's hold cap holds; each refusal arrives as a code and a plain sentence and moves nothing;
//   3. between a fleet and a Storage the doors stay STORE and TAKE, a Storage is sold by cmd.sell_stored, and the read follows each.

import { test, expect } from '@playwright/test'
import { openLocalDb, type LocalDb } from '../src/lib/db/localDb'
import { loadChain } from '../src/lib/db/chainSource.node.mjs'
import { builtWorldImage } from './builtWorld.fixture'
import { fleetCargoByCode, paidPerTun } from '../src/domain/fleet'
import {
  clearBackend,
  cmdIssue,
  cmdMoveCargo,
  cmdSellStored,
  createLocalBackend,
  expectOk,
  setBackend,
  worldCargo,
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

/** A second fleet of hers in the same port: her first, copied with its hull (what scripts/db/proofs/265 does). Answers its id. */
async function secondFleet(player: string, name: string): Promise<string> {
  const have = await db.pg.query<{ id: string }>('select id from public.fleets where player_id = $1 and name = $2', [player, name])
  if (have.rows[0]) return have.rows[0].id
  await db.pg.query(
    `insert into public.fleets
     select (jsonb_populate_record(null::public.fleets, to_jsonb(f) || jsonb_build_object('id', gen_random_uuid(), 'name', $2::text, 'version', 1))).*
       from public.fleets f where f.player_id = $1 order by f.created_at limit 1`,
    [player, name],
  )
  const made = await db.pg.query<{ id: string }>('select id from public.fleets where player_id = $1 and name = $2', [player, name])
  await db.pg.query(
    `insert into public.ships
     select (jsonb_populate_record(null::public.ships, to_jsonb(s) || jsonb_build_object('id', gen_random_uuid(), 'name', $3::text, 'fleet_id', $2::uuid,
               'cargo', '{}'::jsonb, 'cargo_basis', '{}'::jsonb))).*
       from public.ships s where s.fleet_id = (select f.id from public.fleets f where f.player_id = $1 and f.id <> $2 order by f.created_at limit 1) limit 1`,
    [player, made.rows[0].id, `Nau ${name}`],
  )
  return made.rows[0].id
}

const load = (fleet: string, code: string, units: number, paid: number) =>
  db.pg.query('select public.fleet_load($1::uuid, $2::text, $3::numeric, $4::numeric)', [fleet, code, units, paid])
const keep = (player: string, port: string, good: string, units: number, paid: number) =>
  db.pg.query('select public.storage_put($1::uuid, $2::uuid, $3::uuid, $4::numeric, $5::numeric)', [player, port, good, units, paid])
const bidAt = async (port: string, good: string) =>
  Number((await db.pg.query<{ bid: string }>('select bid from world.price($1::uuid, $2::uuid)', [port, good])).rows[0].bid)

test('world.cargo() is one read of every hold and Storage with its worth, in the figures the other reads serve', async () => {
  const snap = expectOk(await worldSnapshot())
  const lis = snap.ports.find((p) => p.code === 'LIS')!
  const [gx, gy] = expectOk(await worldMarket(lis.id)).goods.filter((g) => g.sell > 0)
  expect(gx && gy, 'Lisbon trades fewer than two goods').toBeTruthy()
  const player = await playerId()
  const first = expectOk(await worldFleets())[0]
  await load(first.id, gx.code, 20, 7)
  await keep(player, lis.id, gy.good_id, 5, 9)
  await keep(player, lis.id, gx.good_id, 30, 0) // a Land haul: cost 0

  const cargo = expectOk(await worldCargo())
  const served = expectOk(await worldFleets()).find((f) => f.id === first.id)!
  const fleet = cargo.fleets.find((f) => f.id === first.id)!
  expect(fleet, 'her fleet is not in the read').toBeTruthy()
  expect(fleet.name).toBe(served.name)
  expect(fleet.status).toBe('DOCKED')
  expect(fleet.alongside).toBe(true)
  expect(fleet.port?.code).toBe('LIS')
  expect(fleet.voyage).toBeNull()
  expect(fleet.valued_at).toBe('LIS')
  // the hold: world.fleets' own free room, and a cap that holds what is aboard
  expect(Number(fleet.hold.free)).toBe(Number(served.free_hold))
  expect(Number(fleet.hold.cap)).toBeGreaterThanOrEqual(Number(fleet.hold.cargo) + Number(fleet.hold.free))
  const line = fleet.goods.find((g) => g.good === gx.code)!
  expect(line.good_id).toBe(gx.good_id)
  expect(Number(line.qty)).toBe(fleetCargoByCode(served)[gx.code])
  expect(Number(line.paid)).toBe(paidPerTun(served, gx.code))
  expect(Number(line.cost)).toBe(140)
  const bx = await bidAt(lis.id, gx.good_id)
  expect(Number(line.bid)).toBe(bx)
  expect(line.value_by).toBe('bid')
  expect(Number(line.value)).toBe(Math.round(20 * bx))

  // Storage: world.warehouse's use and cap; each line at the city's bid; a Land haul costs 0 and is worth its sale
  const house = expectOk(await worldWarehouse(lis.id, null))
  const store = cargo.storage.find((s) => s.port === 'LIS')!
  expect(store.port_id).toBe(lis.id)
  expect(Number(store.cap)).toBe(Number(house.cap))
  expect(Number(store.used)).toBe(Number(house.used))
  expect(store.goods.map((g) => g.good).sort()).toEqual(house.stored.map((g) => g.good).sort())
  const by = await bidAt(lis.id, gy.good_id)
  const paid = store.goods.find((g) => g.good === gy.code)!
  expect(Number(paid.qty)).toBe(5)
  expect(Number(paid.paid)).toBe(9)
  expect(Number(paid.cost)).toBe(45)
  expect(Number(paid.value)).toBe(Math.round(5 * by))
  const land = store.goods.find((g) => g.good === gx.code)!
  expect(Number(land.paid)).toBe(0)
  expect(Number(land.cost)).toBe(0)
  expect(Number(land.value)).toBe(Math.round(30 * bx))
  expect(Number(store.value)).toBe(store.goods.reduce((n, g) => n + Number(g.value), 0))

  // Worth: her purse, every hold, every Storage, her ships; and the sum
  const w = cargo.worth
  expect(Number(w.coin)).toBe(expectOk(await worldLedger()).ducats ?? 0)
  expect(Number(w.cargo)).toBe(cargo.fleets.reduce((n, f) => n + Number(f.value), 0))
  expect(Number(w.storage)).toBe(cargo.storage.reduce((n, s) => n + Number(s.value), 0))
  expect(Number(w.ships)).toBe(cargo.fleets.reduce((n, f) => n + Number(f.ships_worth), 0))
  expect(Number(w.ships)).toBeGreaterThan(0)
  expect(Number(w.total)).toBe(Number(w.coin) + Number(w.cargo) + Number(w.storage) + Number(w.ships))
})

test('cmd.move_cargo() moves cargo between two of her fleets in one port, with its cost and for no coin; refusals move nothing', async () => {
  const snap = expectOk(await worldSnapshot())
  const lis = snap.ports.find((p) => p.code === 'LIS')!
  const [gx, gy] = expectOk(await worldMarket(lis.id)).goods.filter((g) => g.sell > 0)
  const player = await playerId()
  const first = expectOk(await worldFleets())[0]
  const second = await secondFleet(player, 'Segunda')
  const aboard = async (fleet: string, code: string) => fleetCargoByCode(expectOk(await worldFleets()).find((f) => f.id === fleet)!)[code] ?? 0
  const had = await aboard(first.id, gx.code)
  if (had < 20) await load(first.id, gx.code, 20 - had, 7)
  const purse0 = expectOk(await worldLedger()).ducats ?? 0
  const worth0 = expectOk(await worldCargo()).worth

  // 1. THE MOVE: 8 units go over with what they cost; nothing is paid
  const moved = expectOk(await cmdMoveCargo(first.id, second, gx.good_id, 8))
  expect(Number(moved.result.qty)).toBe(8)
  expect(Number(moved.result.left)).toBe(12)
  expect(Number(moved.result.aboard)).toBe(8)
  expect(Number(moved.result.basis)).toBe(7)
  expect(await aboard(first.id, gx.code)).toBe(12)
  expect(await aboard(second, gx.code)).toBe(8)
  const taker = expectOk(await worldFleets()).find((f) => f.id === second)!
  expect(paidPerTun(taker, gx.code)).toBe(7)
  expect(Number(moved.result.to_free)).toBe(Number(taker.free_hold))
  expect(expectOk(await worldLedger()).ducats ?? 0).toBe(purse0)
  // the read after it: two holds, the same cargo worth (each line rounds on its own), the same Worth but for that
  const after = expectOk(await worldCargo())
  expect(after.fleets.length).toBe(2)
  expect(Number(after.fleets.find((f) => f.id === second)!.goods.find((g) => g.good === gx.code)!.qty)).toBe(8)
  expect(Math.abs(Number(after.worth.cargo) - Number(worth0.cargo))).toBeLessThanOrEqual(1)
  expect(Number(after.worth.coin)).toBe(Number(worth0.coin))

  // 2. NO COUNT = ALL SHE CARRIES
  const all = expectOk(await cmdMoveCargo(first.id, second, gx.good_id, null))
  expect(Number(all.result.qty)).toBe(12)
  expect(await aboard(first.id, gx.code)).toBe(0)
  expect(await aboard(second, gx.code)).toBe(20)

  // 3. THE REFUSALS: a code and a plain sentence, and the holds as they were
  const refused = async (r: Awaited<ReturnType<typeof cmdMoveCargo>>, code: string) => {
    expect(r.ok, `expected ${code}`).toBe(false)
    if (!r.ok) {
      expect(r.refusal.code).toBe(code)
      expect(r.refusal.sentence.length).toBeGreaterThan(3)
      expect(r.refusal.sentence).not.toMatch(/E_[A-Z_]+|null|undefined/)
    }
    expect(await aboard(first.id, gx.code)).toBe(0)
    expect(await aboard(second, gx.code)).toBe(20)
  }
  await refused(await cmdMoveCargo(first.id, second, gx.good_id, 1), 'E_NO_CARGO')
  await refused(await cmdMoveCargo(second, second, gx.good_id, 1), 'E_SAME_FLEET')
  await refused(await cmdMoveCargo(second, first.id, gx.good_id, 0), 'E_NO_QTY')
  await refused(await cmdMoveCargo(second, first.id, '00000000-0000-4000-8000-000000000000', 1), 'E_NO_SUCH_GOOD')
  await refused(await cmdMoveCargo(second, '00000000-0000-4000-8000-000000000000', gx.good_id, 1), 'E_NO_SUCH_FLEET')

  // 4. THE HOLD'S CAP: a full hold takes nothing (E_HOLD_FULL), and is never filled over its cap
  await load(first.id, gy.code, 1_000_000, 1)
  const full = expectOk(await worldFleets()).find((f) => f.id === first.id)!
  const bulk = Number(after.fleets.find((f) => f.id === second)!.goods.find((g) => g.good === gx.code)!.bulk)
  const fits = Math.floor(Number(full.free_hold) / bulk)
  const into = await cmdMoveCargo(second, first.id, gx.good_id, 20)
  if (fits <= 0) {
    await refused(into, 'E_HOLD_FULL')
  } else {
    expect(Number(expectOk(into).result.qty)).toBe(Math.min(20, fits))
  }
  const held = expectOk(await worldCargo()).fleets.find((f) => f.id === first.id)!
  expect(Number(held.hold.cargo) + Number(held.hold.stores)).toBeLessThanOrEqual(Number(held.hold.cap))

  // 5. A FLEET NOT IN PORT, AND TWO PORTS (her second fleet set at sea with no passage to land, then docked elsewhere)
  const other = snap.ports.find((p) => p.code !== 'LIS' && p.kind === 'HARBOUR')!
  await db.pg.query("update public.fleets set status = 'SAILING', port_id = null where id = $1", [second])
  const sea = await cmdMoveCargo(second, first.id, gx.good_id, 1)
  expect(sea.ok).toBe(false)
  if (!sea.ok) {
    expect(sea.refusal.code).toBe('E_NOT_DOCKED')
    expect(sea.refusal.sentence).toContain('Segunda is not in port')
  }
  expect(expectOk(await worldCargo()).fleets.find((f) => f.id === second)!.alongside).toBe(false)
  await db.pg.query("update public.fleets set status = 'DOCKED', port_id = $2 where id = $1", [second, other.id])
  const apart = await cmdMoveCargo(second, first.id, gx.good_id, 1)
  expect(apart.ok).toBe(false)
  if (!apart.ok) {
    expect(apart.refusal.code).toBe('E_NOT_SAME_PORT')
    expect(apart.refusal.sentence).toContain(other.name)
  }
  const there = expectOk(await worldCargo()).fleets.find((f) => f.id === second)!
  expect(there.port?.code).toBe(other.code)
  expect(there.valued_at).toBe(other.code)
  await db.pg.query("update public.fleets set status = 'DOCKED', port_id = $2 where id = $1", [second, lis.id])
})

test('STORE, TAKE and the Storage sale stay the doors between a fleet and a Storage, and the read follows each', async () => {
  const snap = expectOk(await worldSnapshot())
  const lis = snap.ports.find((p) => p.code === 'LIS')!
  const player = await playerId()
  const second = await secondFleet(player, 'Segunda')
  const gx = expectOk(await worldMarket(lis.id)).goods.filter((g) => g.sell > 0)[0]
  await load(second, gx.code, 6, 5)
  const stored = async () => Number(expectOk(await worldCargo()).storage.find((s) => s.port === 'LIS')?.goods.find((g) => g.good === gx.code)?.qty ?? 0)
  const held = async () => Number(expectOk(await worldCargo()).fleets.find((f) => f.id === second)!.goods.find((g) => g.good === gx.code)?.qty ?? 0)
  const s0 = await stored()
  const h0 = await held()
  const fleet = expectOk(await worldFleets()).find((f) => f.id === second)!

  const put = await cmdIssue(second, `STORE ${gx.code} 4`, fleet.version, null)
  expect(put.ok, put.ok ? '' : put.refusal.sentence).toBe(true)
  expect(await stored()).toBe(s0 + 4)
  expect(await held()).toBe(h0 - 4)

  const took = await cmdIssue(second, `TAKE ${gx.code} 1`, null, null)
  expect(took.ok, took.ok ? '' : took.refusal.sentence).toBe(true)
  expect(await stored()).toBe(s0 + 3)
  expect(await held()).toBe(h0 - 3)

  const before = expectOk(await worldCargo())
  const sold = expectOk(await cmdSellStored(lis.id, gx.good_id, 2))
  expect(Number(sold.result!.qty)).toBe(2)
  expect(await stored()).toBe(s0 + 1)
  const after = expectOk(await worldCargo())
  expect(Number(after.worth.coin)).toBeGreaterThan(Number(before.worth.coin))
  expect(Number(after.worth.storage)).toBeLessThan(Number(before.worth.storage))
})
