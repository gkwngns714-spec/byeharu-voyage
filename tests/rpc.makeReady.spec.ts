// ═══════════════════════════════════════════════════════════════════════════════════════════════
// ONE PRESS MAKES HER READY (0566), AND A TRIP SAYS ITS DANGER — through the doors a browser holds.
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// Owner row 406, Leg 4 (docs/design/ux-convenience-2026-12-07/PLAN.md): "Make ready: crew, supplies, repair for one fleet or all in
// port, one press, one bill (server: one door over the three existing fixes)."
//
// PURE UNIT SPEC, against the build's own world (tests/builtWorld.fixture.ts). It proves what the Send sheet's and Fleets' Make ready
// stand on, through the client wrappers:
//   1. the dry run is the bill (three lines, their costs, the total, the purse after) and moves nothing; the press pays exactly it;
//   2. a purse that covers only the first line pays that one and keeps the others with a refusal in the one refusal shape;
//   3. nothing due is no line; a fleet not at a quay, a fleet not hers and a fix word the door does not know are refused whole;
//   4. world.course_risk answers a danger level for the harbours named.

import { test, expect } from '@playwright/test'
import { openLocalDb, type LocalDb } from '../src/lib/db/localDb'
import { loadChain } from '../src/lib/db/chainSource.node.mjs'
import { builtWorldImage } from './builtWorld.fixture'
import {
  clearBackend,
  cmdMakeReady,
  cmdPreviewMakeReady,
  createLocalBackend,
  expectOk,
  setBackend,
  worldCourseRisk,
  worldFleets,
  type ReadyFix,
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

// the purse as the players row holds it (world.ledger reconciles the purse with the ledger, and `wear` sets a purse with no row)
const purse = async () => Number((await db.pg.query<{ ducats: string }>('select ducats from public.players where auth_uid = $1', [db.authUid])).rows[0].ducats)
const fleetId = async () => expectOk(await worldFleets())[0].id

/** A hull two hands short, her casks at a third, her hull at seven tenths; the fleet at her quay; a purse that covers it. */
async function wear(fleet: string): Promise<void> {
  await db.pg.query("update public.fleets set status = 'DOCKED', busy_until = null where id = $1", [fleet])
  await db.pg.query(
    `update public.ships s set crew = c.crew_required - 2, water_t = s.water_t / 3, food_t = s.food_t / 3,
            durability = (select b.durability from public.ship_base(s.id) b) * 0.7
       from public.ship_classes c
      where c.id = s.class_id and s.id = (select x.id from public.ships x where x.fleet_id = $1 order by x.is_flagship desc, x.id limit 1)`,
    [fleet],
  )
}

const state = async (fleet: string) =>
  (
    await db.pg.query<{ s: string }>(
      `select concat_ws('|', (select string_agg(concat_ws(':', s.crew, s.water_t, s.food_t, s.durability), ',' order by s.id) from public.ships s where s.fleet_id = $1),
                        (select concat_ws(':', f.version, f.status) from public.fleets f where f.id = $1),
                        (select count(*) from public.events e join public.fleets f on f.player_id = e.player_id where f.id = $1)) as s`,
      [fleet],
    )
  ).rows[0].s

test('the dry run is the bill and moves nothing; the press pays exactly it', async () => {
  const fleet = await fleetId()
  await wear(fleet)
  const before = await state(fleet)
  const purse0 = await purse()
  const bill = expectOk(await cmdPreviewMakeReady(fleet))
  expect(bill.dry).toBe(true)
  expect(bill.fleets).toBe(1)
  expect(bill.lines.map((l) => l.fix)).toEqual(['crew', 'supplies', 'repair'] satisfies ReadyFix[])
  for (const l of bill.lines) {
    expect(l.ok, `${l.fix} was refused: ${l.refusal?.sentence}`).toBe(true)
    expect(l.refusal).toBeNull()
    expect(l.cost).toBeGreaterThan(0)
    expect(l.fleet_id).toBe(fleet)
    expect(l.fleet).not.toBe('')
  }
  expect(bill.lines[0].hired).toBe(2)
  expect(typeof bill.lines[1].endurance_days).toBe('number')
  expect(typeof bill.lines[2].sim_hours).toBe('number')
  expect(bill.total).toBe(bill.lines.reduce((n, l) => n + (l.cost ?? 0), 0))
  expect(bill.purse).toEqual({ before: purse0, after: purse0 - bill.total })
  expect(await state(fleet), 'a dry run moved something').toBe(before)
  expect(await purse()).toBe(purse0)

  // one fix asked alone is one line
  const only = expectOk(await cmdPreviewMakeReady(fleet, ['supplies']))
  expect(only.lines.map((l) => l.fix)).toEqual(['supplies'])

  // the press: crew and supplies (she stays at the quay), then nothing of the two is due
  const paid = expectOk(await cmdMakeReady(fleet, ['crew', 'supplies']))
  expect(paid.dry).toBe(false)
  expect(paid.lines.map((l) => [l.fix, l.ok, l.cost])).toEqual([
    ['crew', true, bill.lines[0].cost],
    ['supplies', true, bill.lines[1].cost],
  ])
  expect(await purse()).toBe(purse0 - paid.total)
  const again = expectOk(await cmdMakeReady(fleet, ['crew', 'supplies']))
  expect(again.lines).toEqual([])
  expect(again.total).toBe(0)
  expect(await purse()).toBe(purse0 - paid.total)

  // all in port (no fleet named): the repair, at the bill's price; she lies in the yard, and is then no fleet in port
  const all = expectOk(await cmdMakeReady(null))
  expect(all.lines.map((l) => [l.fleet_id, l.fix, l.ok, l.cost])).toEqual([[fleet, 'repair', true, bill.lines[2].cost]])
  expect(await purse()).toBe(purse0 - bill.total)
  expect(expectOk(await cmdMakeReady(null)).fleets).toBe(0)
  const yard = await cmdPreviewMakeReady(fleet)
  expect(yard.ok).toBe(false)
  if (!yard.ok) expect(yard.refusal.code).toBe('E_NOT_DOCKED')
})

test('a purse that covers only the hands pays them and keeps the rest with its reason', async () => {
  const fleet = await fleetId()
  await wear(fleet)
  const bill = expectOk(await cmdPreviewMakeReady(fleet))
  const crew = bill.lines[0].cost ?? 0
  // the purse is put at the hands' price WITH its ledger row (the world reconciles the purse with the ledger)
  await db.pg.query(
    `with p as (update public.players set ducats = $2 where auth_uid = $1 returning id, ducats),
          was as (select ducats from public.players where auth_uid = $1)
     insert into public.ledger (player_id, kind, ducats_delta, balance_after, created_at)
     select p.id, 'WAGES', p.ducats - was.ducats, p.ducats, now() from p, was`,
    [db.authUid, crew],
  )
  const paid = expectOk(await cmdMakeReady(fleet))
  expect(paid.lines.map((l) => [l.fix, l.ok])).toEqual([
    ['crew', true],
    ['supplies', false],
    ['repair', false],
  ])
  for (const l of paid.lines.slice(1)) {
    expect(l.cost).toBeNull()
    expect(l.refusal?.code).toBe('E_INSUFFICIENT_FUNDS')
    expect(l.refusal?.sentence).not.toBe('')
    expect(l.refusal?.figures?.have).toBe(0)
  }
  expect(paid.total).toBe(crew)
  expect(await purse()).toBe(0)
})

test('refused whole: a fleet not hers, a fix word the door does not know', async () => {
  const stranger = await cmdMakeReady('00000000-0000-4000-8000-000000000566')
  expect(stranger.ok).toBe(false)
  if (!stranger.ok) expect(stranger.refusal.code).toBe('E_NO_SUCH_FLEET')
  const word = await cmdPreviewMakeReady(await fleetId(), ['cannon' as ReadyFix])
  expect(word.ok).toBe(false)
  if (!word.ok) expect(word.refusal.code).toBe('E_PARSE')
})

test('a trip says its danger: a level for the harbours named', async () => {
  const risk = expectOk(await worldCourseRisk(['LIS', 'CAD']))
  expect(risk.danger).toBeGreaterThanOrEqual(1)
  expect(risk.danger).toBeLessThanOrEqual(5)
  expect('bounty' in risk && 'pirate' in risk).toBe(true)
})
