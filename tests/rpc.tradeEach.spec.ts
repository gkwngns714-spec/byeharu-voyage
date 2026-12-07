// ════════════════════════════════════════════════════════════════════════════════════════════════════
// A BASKET ANSWERS EACH LINE, AND A PRICE SAYS WHAT IS USUAL (0564) — through the doors a browser holds.
// ════════════════════════════════════════════════════════════════════════════════════════════════════
//
// The owner, 2026-12-07 (row 406, docs/design/ux-convenience-2026-12-07/PLAN.md Leg 1, "Trade in one visit"): Sell all of the hold in
// one press, a Buy basket in one press; "a line that cannot sell stays with its reason, the rest go through"; "each good shows price
// as % of its usual price".
//
// PURE UNIT SPEC, against the build's own world (tests/builtWorld.fixture.ts), through the CLIENT wrappers (`cmdTradeEach`,
// `cmdPreviewTradeEach`, `worldMarket`) as the company founded at Lisbon. It holds what Trade's two faces will stand on:
//   1. every row of a quay carries `usual`, a price; `mid` against it is a plain ratio;
//   2. a dry basket answers each line (its figures, or its reason) and moves nothing;
//   3. pressed, the lines that can go are bought to the coin of the dry run, the others stay with their reason, and a second tap on
//      the same version trades nothing (E_STALE);
//   4. a Buy basket whose later line cannot be paid still buys the earlier one (it is NOT refused whole, unlike a BUY ... SAIL plan
//      of cmd.issue_lines, 0555);
//   5. Sell all with one line that cannot sell sells the rest; a sell that asks more than she carries sells what she has; each sold
//      line says the sale's own trip_net, dock fee, tax and profit (its SOLD event's), and the dry run said the same;
//   6. a basket none of whose lines can go answers no receipt and moves nothing; no lines, and a fleet not hers, are refused whole.
// It names trade_each and run_manifest so CI's rule S selects it whenever a migration re-defines either.

import { test, expect } from '@playwright/test'
import { openLocalDb, type LocalDb } from '../src/lib/db/localDb'
import { loadChain } from '../src/lib/db/chainSource.node.mjs'
import { builtWorldImage } from './builtWorld.fixture'
import { fleetCargoByCode } from '../src/domain/fleet'
import {
  clearBackend,
  cmdPreviewBasket,
  cmdPreviewTradeEach,
  cmdTradeEach,
  createLocalBackend,
  expectOk,
  setBackend,
  worldFleets,
  worldLedger,
  worldMarket,
  worldSnapshot,
  type ManifestLine,
  type MarketGood,
} from '../src/lib/rpc'

let db: LocalDb
let fleetId: string
let a: MarketGood
let b: MarketGood
let absent: MarketGood

const purse = async () => expectOk(await worldLedger()).ducats ?? 0
const fleet = async () => expectOk(await worldFleets()).find((f) => f.id === fleetId)!
const aboard = async (code: string) => fleetCargoByCode(await fleet())[code] ?? 0

test.beforeAll(async () => {
  test.setTimeout(360_000)
  db = await openLocalDb({ loadChain, loadImage: builtWorldImage, dataDir: 'memory://', log: () => {} })
  setBackend(createLocalBackend(db))
  const snap = expectOk(await worldSnapshot())
  const lis = snap.ports.find((p) => p.code === 'LIS')!
  const f = expectOk(await worldFleets()).find((x) => x.port === lis.code && x.status === 'DOCKED')
  expect(f, 'the founding fleet is not docked at Lisbon').toBeTruthy()
  fleetId = f!.id
  const offered = expectOk(await worldMarket(lis.id)).goods.filter((g) => g.offered !== false && g.available && g.buy > 0)
  expect(offered.length, 'Lisbon sells fewer than three goods').toBeGreaterThanOrEqual(3)
  ;[a, b, absent] = [...offered].sort((x, y) => x.buy - y.buy)
})

test.afterAll(async () => {
  clearBackend()
  await db?.close()
})

test('every row of a quay carries its usual price', async () => {
  const lis = expectOk(await worldSnapshot()).ports.find((p) => p.code === 'LIS')!
  const goods = expectOk(await worldMarket(lis.id)).goods
  expect(goods.length).toBeGreaterThan(2)
  for (const g of goods) {
    expect(typeof g.usual, `${g.code} carries no usual price`).toBe('number')
    expect(g.usual!, g.code).toBeGreaterThan(0)
    // the price as a share of the usual: a plain ratio a face can colour, within the world's own band
    const pct = g.mid / g.usual!
    expect(Number.isFinite(pct) && pct > 0.05 && pct < 20, `${g.code}: ${g.mid} / ${g.usual}`).toBe(true)
  }
})

test('a dry basket answers each line and moves nothing; pressed, it does what the dry run said; a second tap trades nothing', async () => {
  const lines: ManifestLine[] = [
    { side: 'buy', good: a.code, qty: 3 },
    { side: 'buy', good: 'no-such-good', qty: 1 },
    { side: 'buy', good: b.code, qty: 2 },
    { side: 'buy', good: a.code, qty: 1 },
  ]
  const purse0 = await purse()
  const before = await fleet()

  const dry = expectOk(await cmdPreviewTradeEach(fleetId, lines))
  expect(dry.dry).toBe(true)
  expect(dry.receipt!.lines.map((l) => [l.index, l.good, l.qty])).toEqual([
    [0, a.code, 3],
    [2, b.code, 2],
  ])
  expect(dry.refused.map((r) => [r.index, r.refusal.code])).toEqual([
    [1, 'E_NO_SUCH_GOOD'],
    [3, 'E_MANIFEST_DUPLICATE'],
  ])
  expect(dry.refused[1]).toMatchObject({ side: 'buy', good: a.code, name: a.name, qty: 1 })
  expect(dry.refused[0].name).toBeNull()
  for (const r of dry.refused) expect(r.refusal.sentence.length).toBeGreaterThan(3)
  expect(await purse(), 'a dry run spent coin').toBe(purse0)
  expect(await aboard(a.code)).toBe(0)
  expect((await fleet()).version, 'a dry run moved her version').toBe(before.version)

  const done = expectOk(await cmdTradeEach(fleetId, lines, before.version))
  expect(done.dry).toBe(false)
  expect(done.receipt!.totals).toEqual(dry.receipt!.totals)
  // a bought line has no trip profit to say
  for (const l of done.receipt!.lines) expect([l.trip_net, l.dock_fee, l.wages]).toEqual([null, null, null])
  expect(done.refused).toEqual(dry.refused)
  expect(await purse()).toBe(purse0 - done.receipt!.totals.bought)
  expect(done.receipt!.purse).toEqual({ before: purse0, after: purse0 - done.receipt!.totals.bought })
  expect(await aboard(a.code)).toBe(3)
  expect(await aboard(b.code)).toBe(2)
  expect(done.version).toBe((await fleet()).version)
  expect(done.version!).toBeGreaterThan(before.version)

  const again = await cmdTradeEach(fleetId, lines, before.version)
  expect(again.ok).toBe(false)
  if (!again.ok) expect(again.refusal.code).toBe('E_STALE')
  expect(await aboard(a.code)).toBe(3)
})

test('a Buy basket whose later line cannot be paid still buys the earlier one', async () => {
  const purse0 = await purse()
  const had = await aboard(a.code)
  // far more of the second good than her purse, her hold or the quay can give: that line is refused, the first is bought
  const r = expectOk(
    await cmdTradeEach(fleetId, [
      { side: 'buy', good: a.code, qty: 1 },
      { side: 'buy', good: b.code, qty: 5_000_000 },
    ]),
  )
  expect(r.receipt!.lines.map((l) => l.index)).toEqual([0])
  expect(r.refused).toHaveLength(1)
  expect(r.refused[0].index).toBe(1)
  expect(r.refused[0].refusal.code).toMatch(/^E_/)
  expect(await aboard(a.code)).toBe(had + 1)
  expect(await purse()).toBe(purse0 - r.receipt!.totals.bought)
})

test('Sell all with one line that cannot sell sells the rest, and a sell over what she carries sells what she has', async () => {
  const hasA = await aboard(a.code)
  const hasB = await aboard(b.code)
  expect(hasA).toBeGreaterThan(0)
  expect(hasB).toBeGreaterThan(0)
  expect(await aboard(absent.code), 'the third good is aboard: the scene needs one she does not carry').toBe(0)
  const purse0 = await purse()
  const lines: ManifestLine[] = [
    { side: 'sell', good: absent.code, qty: 4 },
    { side: 'sell', good: a.code, qty: hasA },
    { side: 'sell', good: b.code, qty: hasB + 500 },
  ]
  // the all-or-none basket refuses this hold whole, with no figures: the fault this door mends
  const whole = await cmdPreviewBasket(fleetId, lines)
  expect(whole.ok).toBe(false)
  const dry = expectOk(await cmdPreviewTradeEach(fleetId, lines))

  const r = expectOk(await cmdTradeEach(fleetId, lines, (await fleet()).version))
  expect(r.receipt!.lines.map((l) => [l.index, l.side, l.good, l.qty])).toEqual([
    [1, 'sell', a.code, hasA],
    [2, 'sell', b.code, hasB],
  ])
  expect(r.refused.map((x) => [x.index, x.good])).toEqual([[0, absent.code]])
  // the bill before the press said each line's trip profit as the press then made it
  expect(dry.receipt!.lines.map((l) => [l.good, l.trip_net])).toEqual(r.receipt!.lines.map((l) => [l.good, l.trip_net]))
  expect(r.refused[0].refusal.code).toMatch(/^E_/)
  expect(r.refused[0].refusal.sentence.length).toBeGreaterThan(3)
  expect(await aboard(a.code)).toBe(0)
  expect(await aboard(b.code)).toBe(0)
  expect(await purse()).toBe(r.receipt!.purse.after)
  expect(r.receipt!.purse.before).toBe(purse0)
  expect(r.receipt!.totals.sold).toBeGreaterThan(0)

  // each sold line says the sale's own figures, the ones its SOLD event (the arrival card, the Report) carries: the one profit of
  // the trip, the dock fee, the tax. Forwarded, never worked out by the client.
  const sold = await db.pg.query<{ payload: Record<string, unknown> }>(
    "select e.payload from public.events e join public.fleets f on f.player_id = e.player_id where f.id = $1 and e.kind = 'SOLD' order by e.created_at desc, e.id desc limit 2",
    [fleetId],
  )
  for (const line of r.receipt!.lines) {
    const ev = sold.rows.find((x) => x.payload.good === line.name)!.payload
    expect(typeof line.trip_net, `${line.good} carries no trip_net`).toBe('number')
    expect(line.trip_net).toBe(Number(ev.trip_net))
    expect(line.dock_fee).toBe(Number(ev.dock_fee))
    expect(line.tax).toBe(Number(ev.tax))
    expect(line.profit).toBe(Number(ev.profit))
    expect(line.trip_net).toBe(line.profit! - line.tax! - Number(ev.wages) - line.dock_fee!)
    expect(typeof line.net).toBe('number')
  }
})

test('a basket none of whose lines can go answers no receipt and moves nothing; no lines and a fleet not hers are refused whole', async () => {
  const purse0 = await purse()
  const v0 = (await fleet()).version
  const r = expectOk(await cmdTradeEach(fleetId, [{ side: 'sell', good: absent.code, qty: 1 }], v0))
  expect(r.receipt).toBeNull()
  expect(r.refused).toHaveLength(1)
  expect(await purse()).toBe(purse0)
  expect((await fleet()).version, 'a basket that did nothing moved her version').toBe(v0)
  expect(r.version).toBe(v0)

  const empty = await cmdTradeEach(fleetId, [])
  expect(empty.ok).toBe(false)
  if (!empty.ok) expect(empty.refusal.code).toBe('E_MANIFEST_EMPTY')
  const long = await cmdPreviewTradeEach(fleetId, Array.from({ length: 41 }, () => ({ side: 'buy' as const, good: a.code, qty: 1 })))
  expect(long.ok).toBe(false)
  if (!long.ok) expect(long.refusal.code).toBe('E_MANIFEST_LONG')
  const other = await db.callAs<string>(`select f.id as result from public.fleets f where f.player_id <> public.current_player_id() limit 1`)
  const stranger = await cmdTradeEach(other, [{ side: 'buy', good: a.code, qty: 1 }])
  expect(stranger.ok).toBe(false)
  if (!stranger.ok) expect(stranger.refusal.code).toBe('E_NO_SUCH_FLEET')
  expect(await purse()).toBe(purse0)
})
