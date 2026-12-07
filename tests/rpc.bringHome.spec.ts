// ════════════════════════════════════════════════════════════════════════════════════════════════════
// A SHIP IS WORTH WHAT SHE WOULD SELL FOR, AND A STORAGE COMES HOME AT ONE PRESS (0568) — through the doors a browser holds.
// ════════════════════════════════════════════════════════════════════════════════════════════════════
//
// The owner, 2026-12-08 (row 408): "Ship worth = what she would sell for (half build price less wear)"; "Bring home from any city
// (one-press job fetching Storage goods to HQ)".
//
// PURE UNIT SPEC, against the build's own world (tests/builtWorld.fixture.ts). It proves:
//   1. world.cargo()'s ships and each fleet's ships_worth are her hulls at half their build price, less wear;
//   2. cmd.bring_home(port, fleet) is dark (E_NOT_IN_USE) until bring_home_enabled is lit; lit, a wrong press is refused in plain
//      words and sets nothing, and a right one (no fleet named) sends her free fleet as a standing job of kind `fetch`, which the away
//      report lists.

import { test, expect } from '@playwright/test'
import { openLocalDb, type LocalDb } from '../src/lib/db/localDb'
import { loadChain } from '../src/lib/db/chainSource.node.mjs'
import { builtWorldImage } from './builtWorld.fixture'
import {
  clearBackend,
  cmdBringHome,
  createLocalBackend,
  expectOk,
  setBackend,
  worldCargo,
  worldFleets,
  worldSnapshot,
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

const knob = (key: string, on: boolean) => db.pg.query(`update public.world_config set value = $2::jsonb where key = $1`, [key, on ? 'true' : 'false'])

test('world.cargo() counts each hull at half her build price, less her wear', async () => {
  const fleet = expectOk(await worldFleets())[0]
  const hulls = await db.pg.query<{ id: string; build: string; full: string }>(
    `select s.id, c.build_cost as build, (select sb.durability from public.ship_base(s.id) sb) as full
       from public.ships s join public.ship_classes c on c.id = s.class_id where s.fleet_id = $1 order by s.id`,
    [fleet.id],
  )
  expect(hulls.rows.length).toBeGreaterThan(0)
  const ship = hulls.rows[0]
  const others = hulls.rows.slice(1).reduce((n, h) => n + Math.round(Number(h.build) * 0.5), 0)
  for (const [hull, share] of [
    [1, 0.5],
    [0.5, 0.25],
    [0, 0],
  ] as const) {
    await db.pg.query('update public.ships set durability = $2::numeric where id = $1', [ship.id, Number(ship.full) * hull])
    const cargo = expectOk(await worldCargo())
    const mine = cargo.fleets.find((f) => f.id === fleet.id)!
    expect(Number(mine.ships_worth), `at ${hull * 100}% hull`).toBe(Math.round(Number(ship.build) * share) + others)
    expect(Number(cargo.worth.ships)).toBe(cargo.fleets.reduce((n, f) => n + Number(f.ships_worth), 0))
    expect(Number(cargo.worth.total)).toBe(Number(cargo.worth.coin) + Number(cargo.worth.cargo) + Number(cargo.worth.storage) + Number(cargo.worth.ships))
  }
  await db.pg.query('update public.ships set durability = $2::numeric where id = $1', [ship.id, Number(ship.full)])
})

test('cmd.bring_home() is dark until lit; lit, it refuses in plain words and sends her free fleet as a one-trip job', async () => {
  const player = await playerId()
  const snap = expectOk(await worldSnapshot())
  const home = (await db.pg.query<{ id: string }>('select public.home_port_of($1::uuid) as id', [player])).rows[0].id
  const near = (
    await db.pg.query<{ id: string }>(
      `select k.to_port as id from public.npc_known_legs($1::uuid) k join public.ports p on p.id = k.to_port
        where p.kind = 'HARBOUR' and public.storage_cap(k.to_port) > 0 order by k.nm, k.code limit 1`,
      [home],
    )
  ).rows[0].id
  const empty = snap.ports.find((p) => p.id !== home && p.id !== near)!
  const good = (await db.pg.query<{ id: string }>('select id from public.goods where bulk > 0 order by bulk, code limit 1')).rows[0].id
  await db.pg.query('select public.storage_put($1::uuid, $2::uuid, $3::uuid, 4, 10)', [player, near, good])
  await knob('fleet_jobs_enabled', true)
  const jobs = async () => Number((await db.pg.query<{ n: string }>('select count(*) as n from public.fleet_jobs where player_id = $1', [player])).rows[0].n)

  // dark
  const dark = await cmdBringHome(near)
  expect(dark.ok).toBe(false)
  if (!dark.ok) expect(dark.refusal.code).toBe('E_NOT_IN_USE')

  // lit: the wrong presses, each by its own code, in a plain sentence, nothing set
  await knob('bring_home_enabled', true)
  for (const [port, code] of [
    [home, 'E_SAME_DEST'],
    [empty.id, 'E_NONE_STORED'],
    ['00000000-0000-4000-8000-000000000000', 'E_NO_SUCH_PORT'],
  ] as const) {
    const r = await cmdBringHome(port)
    expect(r.ok, code).toBe(false)
    if (!r.ok) {
      expect(r.refusal.code).toBe(code)
      expect(r.refusal.sentence.length).toBeGreaterThan(3)
      expect(r.refusal.sentence).not.toMatch(/E_[A-Z_]+|null|undefined/)
    }
  }
  expect(await jobs()).toBe(0)

  // the press: no fleet named, her free fleet goes
  const fleet = expectOk(await worldFleets())[0]
  const sent = expectOk(await cmdBringHome(near))
  expect(sent.fleet).toBe(fleet.id)
  expect(sent.started).toBe(1)
  expect(sent.params.end).toBe('store')
  expect(sent.params.times).toBe(1)
  const job = (await db.pg.query<{ kind: string }>('select kind from public.fleet_jobs where fleet_id = $1', [fleet.id])).rows[0]
  expect(job?.kind).toBe('fetch')

  // a second press: her only fleet now has a job
  const again = await cmdBringHome(near, fleet.id)
  expect(again.ok).toBe(false)
  if (!again.ok) expect(again.refusal.code).toBe('E_FLEET_BUSY')
  await knob('bring_home_enabled', false)
})
