// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE RPC SURFACE — every function, against the real chain, checked against what the types claim
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// A TypeScript interface over a jsonb payload is an ASSERTION, not a guarantee: the compiler has
// never seen the server. So every field src/lib/rpc/types.ts declares is read back here out of a
// payload a real PostgreSQL produced. If a migration renames a key, this file goes red — instead
// of a screen going blank in a player's hands.
//
// PURE UNIT SPEC. No browser: PGlite runs in this process, and the backend under test is exactly
// the one the app installs in local mode.

import { test, expect } from '@playwright/test'
import { openLocalDb, type LocalDb } from '../src/lib/db/localDb'
import { loadChain } from '../src/lib/db/chainSource.node.mjs'
import { builtWorldImage } from './builtWorld.fixture'
import { isWaterAt, navFromServed } from '../src/lib/sea'
import { haversineNm } from '../src/lib/geo'
import { CLOCK_VOYAGE_DAYS, TIME_COMPRESSION } from '../src/lib/format'
import { courseBetweenPorts, seaNav } from './seaCourse.fixture'
import { fleetCargoByCode } from '../src/domain/fleet'
import { saleEstimate } from '../src/domain/order'
import {
  RPCS,
  backendKind,
  clearBackend,
  cmdCancel,
  cmdClear,
  cmdFoundHouse,
  cmdFulfil,
  cmdHaggle,
  cmdIssue,
  cmdPreview,
  cmdPreviewBasket,
  cmdPreviewFulfil,
  cmdTradeBasket,
  cmdVerbSchema,
  createLocalBackend,
  expectOk,
  fromError,
  localSql,
  namedArgs,
  rpcLabel,
  setBackend,
  worldBuyCapacity,
  worldContracts,
  worldCrewCost,
  worldFleets,
  worldHaggleState,
  worldLedger,
  worldMarket,
  worldStandingRoutes,
  worldRouteBoard,
  worldFleetTrades,
  cmdStandingRouteSave,
  cmdStandingRouteAssign,
  cmdStandingRoutePause,
  cmdStandingRouteDelete,
  worldSnapshot,
  worldSeaRaster,
  worldReach,
  worldSkills,
  cmdSkillEnroll,
  cmdSkillQueueSet,
} from '../src/lib/rpc'
import type { ManifestLine } from '../src/lib/rpc'
import { readFileSync } from 'node:fs'

// 0135 / 0138: the generated hulls (scripts/build-ships.mjs, Waves A + B), read from the file the
// migrations were made from.
const generated = JSON.parse(readFileSync(new URL('../data/ships.generated.json', import.meta.url), 'utf8')) as {
  hulls: { size: number }[]
}

let db: LocalDb

test.beforeAll(async () => {
  // One full build of the 243-good world (D21): ~2-3 min in Node PGlite. The default hook
  // timeout was sized for a smaller chain.
  test.setTimeout(360_000)
  // The build's own world (tests/builtWorld.fixture.ts says why), not a from-zero apply.
  db = await openLocalDb({ loadChain, loadImage: builtWorldImage, dataDir: 'memory://', log: () => {} })
  setBackend(createLocalBackend(db))
})

test.afterAll(async () => {
  clearBackend()
  await db?.close()
})

const isNum = (v: unknown) => typeof v === 'number' && Number.isFinite(v)
const isStr = (v: unknown) => typeof v === 'string' && v.length > 0

// ── the reads ──────────────────────────────────────────────────────────────────────────────────

test('world.snapshot() carries the whole static world, and not the world secret', async () => {
  const snap = expectOk(await worldSnapshot())
  // COUNTED, NOT REMEMBERED. The world is 214 real harbours now and it will grow again; a spec
  // that pins the number is asserting a seed, and goes red the day a port is added — which is not
  // a defect. What the reader owes us is "everything the world holds, and nothing invented".
  expect(snap.ports.length).toBeGreaterThan(100)
  // 0039: the 782-leg graph is GONE from the wire — what water connects to what is the raster
  // (world.sea_raster) and the sailed distances (world.reach), asserted in their own test below.
  expect('legs' in snap).toBe(false)
  expect(snap.goods.length).toBeGreaterThan(20)
  // 0135 (S12 Wave A) + 0138 (S14 Wave B): the three Lisbon hulls plus the generated ones
  // (data/ships.generated.json) — counted from the generator's file, not remembered — each served with
  // its line, size, role, tech; the capitals and flagships among them at sizes 5 and 6 — counted from the
  // same file (0166, S17, added two famous capitals and four famous flagships), and never none of either.
  expect(snap.ship_classes).toHaveLength(3 + generated.hulls.length)
  const atSize = (n: number) => generated.hulls.filter((h) => h.size === n).length
  expect(atSize(5)).toBeGreaterThan(0)
  expect(atSize(6)).toBeGreaterThan(0)
  expect(snap.ship_classes.filter((c) => c.size === 5)).toHaveLength(atSize(5))
  expect(snap.ship_classes.filter((c) => c.size === 6)).toHaveLength(atSize(6))
  // 0166: the famous ships ride the snapshot with tech F, one a line
  expect(new Set(snap.ship_classes.filter((c) => c.tech === 'F').map((c) => c.line)).size).toBe(11)
  for (const c of snap.ship_classes) {
    expect(isStr(c.line) && isNum(c.size) && isStr(c.role) && isStr(c.tech), c.code).toBe(true)
  }
  // Pin moved deliberately 2026-09-13 with migration 0086: DISMISS is the fifteenth verb.
  expect(snap.verbs).toHaveLength(15)

  const lisboa = snap.ports.find((p) => p.code === 'LIS')
  expect(lisboa).toBeDefined()
  // Every field SnapshotPort declares, read back off a real row.
  expect(isStr(lisboa!.id)).toBe(true)
  // The port table carries the dataset's English names — the same strings the coordinate
  // validator checks against Wikidata. Local forms (Lisboa, Sevilla, Napoli) live in
  // data/ports.json as `localName` and are a presentation decision, not a data one.
  expect(lisboa!.name).toBe('Lisbon')
  expect(isStr(lisboa!.country)).toBe(true)
  expect(lisboa!.nation).toBe('PRT')
  expect(isNum(lisboa!.lat) && isNum(lisboa!.lon)).toBe(true)
  expect(isStr(lisboa!.sea) && isStr(lisboa!.region)).toBe(true)
  expect(lisboa!.culture).toBe('latin')
  expect(isNum(lisboa!.size_tier) && isNum(lisboa!.max_draft)).toBe(true)
  expect(typeof lisboa!.has_yard).toBe('boolean')
  expect(typeof lisboa!.has_academy).toBe('boolean')
  expect(typeof lisboa!.is_ice_closed).toBe('boolean')
  expect(isNum(lisboa!.yard_tier) && isNum(lisboa!.tax_rate) && isNum(lisboa!.crew_pool)).toBe(true)
  expect(isNum(lisboa!.dev_industry) && isNum(lisboa!.dev_commerce) && isNum(lisboa!.dev_military)).toBe(
    true,
  )
  // 0076 — THE ROADS. Lisbon's own cell is land, and she is reached from a point 23.30 nm off her
  // quay; the client reads exactly these three numbers and computes none of them.
  expect(isNum(lisboa!.roadstead.lat) && isNum(lisboa!.roadstead.lon)).toBe(true)
  expect(lisboa!.roadstead.nm).toBeGreaterThan(20)

  const sal = snap.goods.find((g) => g.code === 'salt')!
  expect(isStr(sal.id) && isStr(sal.name)).toBe(true)
  expect(isNum(sal.base_value) && isNum(sal.bulk) && isNum(sal.perishable_pct_day)).toBe(true)
  expect(Array.isArray(sal.culture_mask)).toBe(true)
  const vinho = snap.goods.find((g) => g.code === 'wine')!
  expect(vinho.culture_mask).toContain('islamic')

  const barca = snap.ship_classes.find((c) => c.code === 'barca')!
  expect(barca.name).toBe('Barca')
  // Moved deliberately 2026-10-19 with 0208: the barca's design hold is 60 (data/hulls.json) and the database holds
  // every hold quantity × hold_scale (3) — read from the knob, so the pin is the data's figure, not a copy of the scale.
  const holdScale = Number((await db.pg.query<{ v: string }>("select public.wc_num('hold_scale')::text as v")).rows[0].v)
  expect(holdScale).toBe(3)
  expect(barca.hold).toBe(60 * holdScale)
  expect(isNum(barca.speed_kn) && isNum(barca.crew_required) && isNum(barca.crew_max)).toBe(true)
  expect(isNum(barca.durability) && isNum(barca.draft) && isNum(barca.tier)).toBe(true)
  expect(isStr(barca.rig) && isStr(barca.family)).toBe(true)

  // 0045 x20: the served knob and the client's display mirror are ONE number, asserted equal
  // here so neither can move without the other (the mirror lives in src/lib/format/time.ts).
  // 0100 handed back the x20 that 0045 took "for faster testing"; 0413 (the owner, 2026-11-14: a game day is one
  // real hour) made it 192: a voyage-day is 450 real seconds and a day of the clock clock_voyage_days of them.
  expect(snap.config.time_compression).toBe(TIME_COMPRESSION)
  expect(snap.config.clock_voyage_days).toBe(CLOCK_VOYAGE_DAYS)
  expect((86_400 * Number(snap.config.clock_voyage_days)) / snap.config.time_compression, 'a day of the clock, in real seconds').toBe(3600)
  expect(typeof snap.config.clock_anchor?.at, 'the clock is anchored at the switch').toBe('string')
  expect(Number.isFinite(snap.config.clock_anchor?.day)).toBe(true)
  // 0193: 48, so a long passage planned as a chain of legs (0188) can be queued whole (0175). Was 12.
  expect(snap.config.order_queue_max).toBe(48)
  for (const key of [
    'fleet_max',
    'ship_max',
    'endurance_margin',
    'trade_step_tuns',
    'water_per_crew_day',
    'food_per_crew_day',
    'wage_per_crew_day',
  ] as const) {
    expect(isNum(snap.config[key]), `config.${key}`).toBe(true)
  }

  // §B.6: the hazard seed must not be in a payload every browser gets. Searched for BY VALUE, the
  // way migration 0009 asserts it — an allow-list of key names proves only that nobody named it.
  const secret = await db.pg.query<{ v: string }>("select public.wc_text('world_secret') as v")
  expect(secret.rows[0].v.length).toBeGreaterThanOrEqual(8)
  expect(JSON.stringify(snap)).not.toContain(secret.rows[0].v)
})

test('world.sea_raster() and world.reach() serve the free sea (0039)', async () => {
  // THE RASTER: the very water the server verifies every course against, served whole so the
  // client proposes over the same sea. Dimensions and mask width are the 0038 contract; the
  // content is spot-read through the same unpacker the app boots with.
  const raster = expectOk(await worldSeaRaster())
  expect(raster.cols).toBe(1440)
  expect(raster.rows).toBe(720)
  expect(raster.bits_per_cell).toBe(2)
  expect(raster.cells_base64.length).toBeGreaterThan(100_000)
  const grid = navFromServed(raster)
  expect(isWaterAt(grid, 30, -40)).toBe(true) // the mid-Atlantic
  expect(isWaterAt(grid, 39.5, -4.5)).toBe(false) // the middle of Iberia
  expect(isWaterAt(grid, 75, 120)).toBe(false) // the Siberian pack — the Arctic stays closed

  // THE REACH: one place's sailed distances to everywhere, from the same table the endurance
  // gate and the trade scan read. Every figure at least the great circle; the cape detour shows.
  const snap = expectOk(await worldSnapshot())
  const lis = snap.ports.find((p) => p.code === 'LIS')!
  const reach = expectOk(await worldReach(lis.id))
  expect(reach.from).toBe('LIS')
  expect(isNum(reach.snap_nm)).toBe(true)
  expect(Object.keys(reach.reaches)).toHaveLength(snap.ports.length - 1)
  expect(reach.reaches['CAD']).toBeGreaterThan(188) // Cape St Vincent is in the way
  // The Arctic fix, read through the client seam: Japan is priced round the Cape, not the pole.
  const nagasaki = snap.ports.find((p) => p.name === 'Nagasaki')!
  expect(reach.reaches[nagasaki.code]).toBeGreaterThan(12_000)
})

test('world.snapshot() gives EVERY port the roads it is reached from, and the line is the distance', async () => {
  // 0076. The client draws a helper line from the quay to this point and proposes every course
  // from it; `cmd.do_sail` verifies against the same two columns. So three things have to be true
  // of the wire, and none of them can be checked by a type:
  const snap = expectOk(await worldSnapshot())
  expect(snap.ports.length).toBeGreaterThan(200)

  // (a) NEVER NULL. There is no fallback arm in the client, deliberately — 0076 asserts a
  //     sea_reaches row for every port, and this is that claim read back off the wire.
  const missing = snap.ports
    .filter((p) => !p.roadstead || !isNum(p.roadstead.lat) || !isNum(p.roadstead.lon) || !isNum(p.roadstead.nm))
    .map((p) => p.code)
  expect(missing, 'ports served without a roadstead — the client would have to compute one').toEqual([])

  // (b) THE LINE DRAWN IS THE DISTANCE MEASURED (src/chart/route.ts:8-12). Measured HERE with the
  //     client's own great circle, against the server's `snap_nm`: two implementations, one
  //     number. The tolerance is the column's own rounding — snap_nm is numeric(_,2) and the
  //     roadstead is numeric(_,3) — not a licence.
  const drift = snap.ports
    .map((p) => ({ code: p.code, off: Math.abs(haversineNm(p, p.roadstead) - p.roadstead.nm) }))
    .filter((r) => r.off > 0.02)
  expect(drift, 'a helper line whose length is not the served distance').toEqual([])

  // (c) A PORT ON HER OWN WATER IS HER OWN ROADSTEAD, coordinate for coordinate — and it is not
  //     the whole table, or (a) and (b) would both pass over a table of quay coordinates.
  const ownWater = snap.ports.filter((p) => p.roadstead.nm === 0)
  const offQuay = snap.ports.filter((p) => p.roadstead.nm > 0)
  // 0440 (no course crosses the drawn land) moved 69 of these: a quay the raster called water but the chart draws as land is
  // reached from a drawn roadstead off the quay now (voyage.drawn_roadsteads). 20 harbours are left on their own water, where
  // 89 were; the floor is what the claim needs (some, and not all), not the old count.
  expect(ownWater.length).toBeGreaterThan(10)
  expect(offQuay.length).toBeGreaterThan(150)
  for (const p of ownWater) {
    expect({ lat: p.roadstead.lat, lon: p.roadstead.lon }, `${p.code}`).toEqual({ lat: p.lat, lon: p.lon })
  }
  // Amsterdam is the named worst case in the north-west: 35.47 nm off her quay when 0076 measured
  // her. A table of zeroes serves fine and draws nothing, so one real figure is pinned.
  expect(snap.ports.find((p) => p.code === 'AMS')!.roadstead.nm).toBeGreaterThan(20)
})

test('world.market() prices the goods this city trades, with the range, stock band and availability', async () => {
  const snap = expectOk(await worldSnapshot())
  const lis = snap.ports.find((p) => p.code === 'LIS')!

  const market = expectOk(await worldMarket(lis.id))
  expect(market.port).not.toBeNull()
  expect(market.port!.code).toBe('LIS')
  expect(isNum(market.port!.tax_rate) && isNum(market.port!.spread)).toBe(true)
  expect(isNum(market.port!.dev_commerce) && isStr(market.port!.culture)).toBe(true)

  // Pin moved deliberately 2026-08-26 with migration 0061: this WAS
  // `expect(market.goods).toHaveLength(snap.goods.length)` — "every good the world trades, priced"
  // — and since 0061 a city sells only what its roster names (the owner, docs/OWNER_REQUESTS.md
  // row 48: "min 4, max 10 trades goods per city"). The expected length is therefore DERIVED from
  // the roster rather than pinned to a number, so it survives the restoration of data/ports.json's
  // authored lists; the owner's own 4..10 band is asserted beside it. Nobody's fleet lies at LIS in
  // this fixture, so `public.quay_shows`'s cargo half cannot widen the payload here.
  const rosterHere = Number(
    (await db.pg.query<{ n: number }>(`
      select count(*)::int as n
        from public.port_specialties s
        join public.ports p on p.id = s.port_id
       where p.code = 'LIS'`)).rows[0].n,
  )
  expect(rosterHere).toBeGreaterThanOrEqual(4)
  expect(rosterHere).toBeLessThanOrEqual(10)
  expect(market.goods).toHaveLength(rosterHere)
  expect(market.goods.length).toBeLessThan(snap.goods.length)   // ... and that is FEWER than the catalogue

  // THE PRICES' OWN CLOCK (0029): two served instants a countdown subtracts — never a cadence
  // knob a client multiplies. `next_change_at` is strictly ahead of the payload's own `now`
  // (a boundary instant serves the NEXT boundary), and by no more than a whole slot, read from
  // the server's knob here only to bound the claim — the client never sees slot_seconds on this
  // payload, which is the point.
  const clockNow = Date.parse(market.clock.now)
  const nextChange = Date.parse(market.clock.next_change_at)
  expect(Number.isFinite(clockNow) && Number.isFinite(nextChange)).toBe(true)
  expect(nextChange).toBeGreaterThan(clockNow)
  const slotMs = Number(
    (await db.pg.query<{ v: number }>("select public.wc_num('drift_slot_seconds')::float8 as v"))
      .rows[0].v,
  ) * 1000
  expect(nextChange - clockNow).toBeLessThanOrEqual(slotMs)

  for (const g of market.goods) {
    expect(isStr(g.good_id) && isStr(g.code) && isStr(g.name) && isStr(g.category)).toBe(true)
    expect(g.buy).toBeGreaterThan(0)
    expect(g.sell).toBeGreaterThan(0)
    expect(g.buy).toBeGreaterThan(g.sell) // the spread, in the direction that costs the player
    expect(isNum(g.mid)).toBe(true)
    // 0071: the neighbour index is gone and the RANGE stands where it did. A range must contain
    // the price it is the range of, which is the one property that cannot be true by accident.
    expect(isNum(g.range_lo) && isNum(g.range_hi)).toBe(true)
    expect(g.range_lo).toBeLessThanOrEqual(g.mid)
    expect(g.range_hi).toBeGreaterThanOrEqual(g.mid)
    expect(isNum(g.stock) && isNum(g.stock_target)).toBe(true)
    expect(g.stock_band).toBeGreaterThanOrEqual(0)
    expect(g.stock_band).toBeLessThanOrEqual(6)
    expect(typeof g.available).toBe('boolean')
    // 0061: the ROSTER flag, beside the culture one. Every row of a payload read with no fleet of
    // yours lying here is a good this city trades, so every one of them is offered.
    expect(g.offered).toBe(true)
  }

  // THE CULTURE MASK is a fact about the port and shows through as a flag, not as a price.
  //
  // Moved deliberately 2026-08-26 with migration 0061. This used to be two lines naming one pair —
  // `wine` available at Lisboa, unavailable at Tunis. Since 0061 a market read carries only the
  // goods a city TRADES, and Tunis does not trade wine, so that pair is no longer in either
  // payload and the old lines would throw on `undefined`. It was NOT repointed onto "find me a
  // roster good some city's culture refuses" either: only 2 such pairs exist in this world
  // (measured), the roster's CONTENT is authored data that is being re-cut, and a check that
  // depends on those 2 pairs surviving is a membership pin wearing a query's clothes.
  //
  // The property asserted instead cannot go vacuous and cannot be re-authored away: on every row
  // of every quay sampled, the served flag must EQUAL what the catalogue's own mask implies for
  // that port's culture. Hundreds of rows, both a port that blocks nothing and ports drawn from
  // across the cultures. The FALSE side is separately proven inside the frozen chain, which runs
  // before this spec ever loads a page: 0003's self-assert (wine refused at 2 Maghrebi ports,
  // permitted at 10 Latin ones) and 0009's (`wine` UNAVAILABLE at Tunis through world.market
  // itself, when world.market still served every good).
  const maskOf = new Map(snap.goods.map((g) => [g.code, g.culture_mask ?? []]))
  const sampled = snap.ports
    .filter((p) => p.kind === 'HARBOUR')
    .sort((a, b) => a.code.localeCompare(b.code))
    .filter((_, i) => i % 40 === 0)          // a deterministic spread across the world, not a lottery
    .slice(0, 6)
  expect(sampled.length).toBeGreaterThan(1)
  let flagRowsChecked = 0
  for (const p of [lis, ...sampled]) {
    const payload = expectOk(await worldMarket(p.id))
    for (const g of payload.goods) {
      expect(g.available).toBe(!maskOf.get(g.code)!.includes(payload.port!.culture))
      flagRowsChecked += 1
    }
  }
  expect(flagRowsChecked).toBeGreaterThan(20)   // ... and the loop above actually ran

  // A GRADIENT EXISTS, through the client seam. Which good and which pair is geography — 214 ports
  // and 14,980 derived prices decide it — so the spec asks the payload for one instead of naming
  // the pair a twelve-port design document once quoted.
  // 0071: this used to ask the payload which rows the server called cheap, and then check that the
  // server's own number agreed with the server's own word — a circle. The comparison is gone, so
  // the gradient is proven the only way that was ever worth anything: take the cheapest good this
  // quay deals in and go and READ another port's price for it, below.
  // Cheapest first, so the bounded scan below starts where a player would.
  const buys = market.goods
    .filter((g) => g.available && g.offered !== false)
    .sort((a, b) => a.mid - b.mid)
  expect(buys.length).toBeGreaterThan(0)                       // somewhere here is worth loading

  // The other end of the same gradient: something this port sells reads dearer at a city that also
  // deals in it, which is the entire proposition of the game.
  // Moved deliberately 2026-08-26 with migration 0061: this used to scan the EIGHT NEAREST ports by
  // sailed water (0039's own repoint of "one leg away"). Since 0061 a city sells only the goods on
  // its roster, and a good is on the roster of a handful of cities in the whole world — which is
  // the owner's stated point, "there should be a purpose to go to a city that is far away to get
  // rare trade goods" (docs/OWNER_REQUESTS.md row 48). Eight neighbours will usually carry no row
  // for this good at all, so the nearest-eight scan would now be asserting geography rather than
  // the gradient. The spec therefore asks the world WHICH cities trade it — that set IS the
  // proposition — and reads their quays, nearest first so a red names a near port rather than a
  // random one.
  //
  // ── AND WIDENED AGAIN 2026-09-02, WITH 0066 ──────────────────────────────────────────────────
  // It pinned the claim to ONE good: the single row the server ranked cheapest here, which then had
  // to be dearer somewhere. That was a fact about that row, not about the world, and 0066 broke it
  // — demand now moves every price by what a region WANTS, and the one good that happens to rank
  // cheapest at Lisboa is no longer guaranteed to be the one with a buyer paying more.
  //
  // The proposition this test exists for is "there is a trade to be made from this quay", so that
  // is what it asks: of the goods Lisboa deals in, is ANY of them dearer at a city that also deals
  // in it. A single good failing is geography; every good failing is a broken game.
  const carriersOf = async (code: string): Promise<string[]> =>
    (
      await db.pg.query<{ code: string }>(
        `select p.code
           from public.port_specialties s
           join public.ports p on p.id = s.port_id
           join public.goods g on g.id = s.good_id
          where g.code = $1 and p.code <> 'LIS'
          order by p.code`,
        [code],
      )
    ).rows.map((r) => r.code)

  const reachHere = expectOk(await worldReach(lis.id)).reaches
  let dearerSomewhere = false
  let tradeFound = ''
  // Nearest first, and bounded: the claim is that a trade EXISTS, and reading every quay in the
  // world to prove one would cost minutes for no more certainty.
  for (const good of buys.slice(0, 8)) {
    const carriers = (await carriersOf(good.code)).sort(
      (a, b) => (reachHere[a] ?? Number.MAX_SAFE_INTEGER) - (reachHere[b] ?? Number.MAX_SAFE_INTEGER),
    )
    for (const code of carriers.slice(0, 6)) {
      const other = snap.ports.find((p) => p.code === code)!
      const there = expectOk(await worldMarket(other.id)).goods.find((g) => g.code === good.code)
      if (there && there.available && there.mid > good.mid) {
        dearerSomewhere = true
        tradeFound = `${good.code} ${good.mid} here vs ${there.mid} at ${code}`
        break
      }
    }
    if (dearerSomewhere) break
  }
  expect(dearerSomewhere, `no good Lisboa trades is dearer anywhere that trades it — there is no trade to make from this quay. ${tradeFound}`).toBe(true)
})

test('world.fleets() reports the fleet, its ships, its stores and its empty queue', async () => {
  const fleets = expectOk(await worldFleets())
  expect(fleets).toHaveLength(1)
  const f = fleets[0]
  expect(isStr(f.id)).toBe(true)
  expect(f.name).toBe('Gaivota')
  expect(f.status).toBe('DOCKED')
  expect(f.port).toBe('LIS')
  expect(f.version).toBeGreaterThanOrEqual(1)
  expect(f.busy_until).toBeNull()
  expect(f.voyage).toBeNull()
  expect(f.speed_kn).toBeGreaterThan(0)
  expect(f.endurance_days).toBeGreaterThan(0)
  expect(Array.isArray(f.queue)).toBe(true)
  expect(f.queue).toHaveLength(0)

  expect(f.ships).toHaveLength(1)
  const s = f.ships[0]
  expect(isStr(s.id)).toBe(true)
  expect(s.name).toBe('Gaivota')
  expect(s.class).toBe('Barca')
  expect(s.is_flagship).toBe(true)
  // Moved deliberately 2026-10-19 with 0208 (hold_scale 3): the design 60 × the knob. 0276: a
  // FOUNDING hull rolls her own hold but is never Poor — her roll is raised to 1.000 at least, so
  // her hold reads between the class's own (× the knob) and its Fine bound. The class's figure is
  // read from the database, not copied here.
  const classHold = Number(
    (await db.pg.query<{ v: string }>(
      "select c.hold::text as v from public.ships s join public.ship_classes c on c.id = s.class_id where s.name = 'Gaivota'",
    )).rows[0].v,
  )
  expect(s.hold).toBeGreaterThanOrEqual(classHold)
  expect(s.hold).toBeLessThanOrEqual(classHold * 1.2)
  expect(s.durability).toBe(s.max_durability)
  expect(s.crew).toBe(s.crew_required)
  expect(s.crew_max).toBeGreaterThanOrEqual(s.crew_required)
  expect(s.cargo).toEqual({}) // goods code -> tuns; empty on a new hull
  expect(s.cargo_tuns).toBe(0)
  expect(s.water_t).toBeGreaterThan(0)
  expect(s.food_t).toBeGreaterThan(0)

  // ── THE THREE KEYS 0017 ADDED, pinned so a rename turns THIS red instead of a screen blank ────
  // The client deleted its own "how much fits in this hull" arithmetic in favour of these (three
  // copies, one of which had silently forgotten the stores). That trade is only safe while the
  // server keeps serving them under these names, which is what this asserts.
  expect(s.hold_rated).toBe(s.hold) // the shipwright's figure (60 × hold_scale since 0208) — never changes with an officer
  expect(typeof f.free_hold).toBe('number')
  expect(f.free_hold).toBeGreaterThan(0)
  // 0081: what the cargo COST is served on the fleet, code -> average ducats per tun, and a hull
  // that carries nothing bought knows nothing — an empty map, never a map of zeroes.
  expect(f.cargo_basis).toEqual({})

  // AND THE RELATIONSHIP, not merely the presence — IN BOTH WORLDS, each said by name.
  // LIT, AS THE WORLD SHIPS (0369 lit ship_stores_separate, 0345): her supplies lie in her own supply room, served as `stores_cap`, and take NO cargo room. Free hold is the
  // stowed capacity minus her cargo alone; what is aboard fits her room. The client's one reader of this (domain/fleet shipStoresInHold) counts no supplies in the hold exactly
  // when `stores_cap` is served, so the page and this figure cannot disagree.
  expect(typeof s.stores_cap).toBe('number')
  expect(s.stores_cap!).toBeGreaterThan(0)
  expect(s.water_t + s.food_t).toBeLessThanOrEqual(s.stores_cap! + 0.01)
  expect(f.free_hold).toBeCloseTo(s.hold - s.cargo_tuns, 5)
  // DARK (the world before 0369, and after its rollback), set in this spec's own database and put back: no `stores_cap`, and free hold is the stowed capacity minus what is
  // already aboard — cargo AND stores — so on a provisioned hull with an empty cargo bay it is strictly LESS than the hold. A free_hold that equalled `hold` there would be
  // the exact defect the client copy had: stores forgotten.
  await db.pg.exec(`update public.world_config set value = 'false'::jsonb where key = 'ship_stores_separate'`)
  try {
    const [fd] = expectOk(await worldFleets())
    const sd = fd.ships[0]
    expect('stores_cap' in sd).toBe(false)
    expect(fd.free_hold).toBeLessThan(sd.hold)
    expect(fd.free_hold).toBeCloseTo(sd.hold - sd.cargo_tuns - sd.water_t - sd.food_t, 5)
  } finally {
    await db.pg.exec(`update public.world_config set value = 'true'::jsonb where key = 'ship_stores_separate'`)
  }

  // No officer is posted on a new house, so the quartermaster's share is zero and the stowed hold
  // is the rated hold. This is the no-op 0017 promises, checked from the client's side of the wire.
  expect(f.officer_pct?.QUARTERMASTER ?? 0).toBe(0)
  expect(s.hold).toBe(s.hold_rated)
})

test('world.ledger() pages, reconciles, and carries the purse', async () => {
  const page = expectOk(await worldLedger())
  expect(page.ducats).toBe(40000)
  expect(page.ledger_sum).toBe(page.ducats)
  expect(page.events.length).toBeGreaterThanOrEqual(1)
  const founding = page.events.find((e) => e.kind === 'FOUNDED')!
  expect(founding).toBeDefined()
  expect(isStr(founding.id) && isStr(founding.at)).toBe(true)
  expect(founding.ducats_delta).toBe(40000)
  expect(founding.balance_after).toBe(40000)
  expect(founding.payload).toMatchObject({ port: 'LIS', company: 'Casa de Aveiro' })
  expect(isStr(page.next_cursor)).toBe(true)

  // The cursor is exclusive: paging past the oldest event returns nothing, and does not loop.
  const older = expectOk(await worldLedger(page.next_cursor, 10))
  expect(older.events).toHaveLength(0)

  const capped = expectOk(await worldLedger(null, 1))
  expect(capped.events).toHaveLength(1)
})

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE CREW, HIRED AND LET GO, AND WHAT THEY COST PER DAY — migration 0086 (owner row 85)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// Three claims the Inn's face stands on, each read off the real chain: HIRE n raises the crew by
// n and writes a HIRED event; DISMISS n lowers it by n, writes a DISMISSED event and moves NO
// money; one below the complement is refused E_CREW_REQUIRED with the two figures. And the
// caption's figure: `world.crew_cost(fleet, n)` is one sum that never falls as n rises, and for
// the crew aboard it equals the tick's own arithmetic — `crew × wage_per_crew_day` on full
// rations, read from the served knob (0027:300-302, folded into public.crew_wages by 0086).
// The migration's own self-assert settles a REAL voyage-day and matches the WAGES row to the
// quote; this spec reads the wire. The fleet ends where it began (crew = complement) so the
// tests below it see the ship they expect.
test('HIRE and DISMISS move the crew through the one door, and world.crew_cost() is the tick\'s sum', async () => {
  const fleet = expectOk(await worldFleets())[0]
  const config = expectOk(await worldSnapshot()).config
  const crew0 = fleet.ships.reduce((n, s) => n + s.crew, 0)
  const required = fleet.ships.reduce((n, s) => n + s.crew_required, 0)
  const max = fleet.ships.reduce((n, s) => n + s.crew_max, 0)
  expect(crew0).toBe(required) // a new hull sails at its complement — the precondition, stated
  expect(max - required).toBeGreaterThanOrEqual(2)
  const purse0 = expectOk(await worldLedger()).ducats
  if (typeof purse0 !== 'number') throw new Error('the ledger served no purse; nothing below could measure a price')

  // THE CAPTION'S FIGURE, for the crew aboard: the tick's arithmetic.
  // Moved deliberately 2026-10-19 with 0210 (stores, repairs and wages cost a fifth): the sum is
  // crew × wage_per_crew_day × running_cost_level, and it is EXACT — the server owes the fraction of a
  // ducat instead of rounding each day — so the figure is held to the exact product, not "within a
  // ducat" (at 0.2 a man, a ducat of slack would have passed a wrong rate for any crew under 5).
  const level = Number((await db.pg.query<{ v: string }>("select public.wc_num('running_cost_level') as v")).rows[0].v)
  expect(level).toBeGreaterThan(0)
  const rate = config.wage_per_crew_day * level
  const now = expectOk(await worldCrewCost(fleet.id))
  expect(now.crew).toBe(crew0)
  expect(now.per_day).toBeCloseTo(crew0 * rate, 6)
  expect(now.per_day_short_rations).toBeGreaterThanOrEqual(now.per_day)
  // …and for ANY count: monotone in n, never a fabricated figure.
  let prev = -1
  for (let n = 0; n <= max; n += 1) {
    const c = expectOk(await worldCrewCost(fleet.id, n))
    expect(c.crew).toBe(n)
    expect(c.per_day).toBeGreaterThanOrEqual(prev)
    expect(c.per_day).toBeCloseTo(n * rate, 6)
    prev = c.per_day
  }

  // HIRE 2: crew +2, a HIRED event of 2, the purse down (the price is the server's).
  const hired = expectOk(await cmdIssue(fleet.id, 'HIRE 2', fleet.version))
  expect(hired.order.status).toBe('done')
  expect(hired.order.result).toMatchObject({ hired: 2 })
  const afterHire = expectOk(await worldFleets())[0]
  expect(afterHire.ships.reduce((n, s) => n + s.crew, 0)).toBe(crew0 + 2)
  const ledgerAfterHire = expectOk(await worldLedger())
  expect(ledgerAfterHire.events.find((e) => e.kind === 'HIRED')?.payload).toMatchObject({ count: 2 })
  expect(ledgerAfterHire.ducats).toBeLessThan(purse0)

  // DISMISS 1: crew −1, a DISMISSED event of 1, and NOT ONE DUCAT back.
  const dismissed = expectOk(await cmdIssue(fleet.id, 'DISMISS 1', afterHire.version))
  expect(dismissed.order.status).toBe('done')
  expect(dismissed.order.result).toMatchObject({ dismissed: 1, crew: crew0 + 1 })
  const afterDismiss = expectOk(await worldFleets())[0]
  expect(afterDismiss.ships.reduce((n, s) => n + s.crew, 0)).toBe(crew0 + 1)
  const ledgerAfterDismiss = expectOk(await worldLedger())
  expect(ledgerAfterDismiss.events.find((e) => e.kind === 'DISMISSED')?.payload).toMatchObject({ count: 1, crew: crew0 + 1 })
  expect(ledgerAfterDismiss.ducats).toBe(ledgerAfterHire.ducats)

  // ONE BELOW THE COMPLEMENT IS REFUSED, in the server's code, with the two figures.
  const refused = await cmdIssue(fleet.id, 'DISMISS 2', afterDismiss.version)
  expect(refused.ok).toBe(false)
  if (refused.ok) throw new Error('unreachable')
  expect(refused.refusal.code).toBe('E_CREW_REQUIRED')
  expect(refused.refusal.figures).toMatchObject({ have: 1, need: 2, unit: 'crew' })
  // A failed order HALTS the queue (F.3): clear it, or the next test's orders would sit pending.
  expectOk(await cmdClear(fleet.id))

  // Back to the complement, so the ship the tests below expect is the ship they get.
  const home = expectOk(await worldFleets())[0]
  expectOk(await cmdIssue(fleet.id, 'DISMISS 1', home.version))
  expect(expectOk(await worldFleets())[0].ships.reduce((n, s) => n + s.crew, 0)).toBe(crew0)
})

// ── the commands ───────────────────────────────────────────────────────────────────────────────

test('cmd.verb_schema() serves the fifteen verbs, argument by argument', async () => {
  const verbs = expectOk(await cmdVerbSchema())
  // 0068 added MAKE, and it sits beside REPAIR deliberately: both are things done ashore at a
  // building this city may or may not keep. The ORDER is the order the strip reads.
  // Pin moved deliberately 2026-09-13 with migration 0086: DISMISS sits right after HIRE, with
  // HIRE's own two arguments — the same sentence in the other direction.
  expect(verbs.map((v) => v.verb)).toEqual([
    'SAIL',
    'BUY',
    'SELL',
    'PROVISION',
    'HIRE',
    'DISMISS',
    'MAKE',
    'STORE',
    'TAKE',
    'BUILD',
    'FIT',
    'UNFIT',
    'REPAIR',
    'CANCEL',
    'CLEAR',
  ])
  const sail = verbs[0]
  expect(sail.help.length).toBeGreaterThan(10)
  // 0039: SAIL's destination is a PLACE — a harbour, or any lat,lon point of open sea (the map
  // writes that token). VIA is retired with the leg graph it belonged to: a course is proposed
  // as a polyline at the moment of ordering, not spelt port by port.
  const dest = sail.args.find((a) => a.name === 'dest')!
  expect(dest.type).toBe('place')
  expect(dest.required).toBe(true)
  expect(dest.keyword).toBe('TO')
  expect(sail.args.find((a) => a.name === 'via')).toBeUndefined()
  // 0213: SAIL may end in INSURED — an optional enum with the one word, so the map's send and the plan
  // builder write it through the one line composer (`orderText`) and nothing spells it by hand.
  const insurance = sail.args.find((a) => a.name === 'insurance')!
  expect(insurance.type).toBe('enum')
  expect(insurance.required).toBe(false)
  expect(insurance.values).toEqual(['INSURED'])
  // The snapshot ships the same grammar, so a tap-builder and the keyboard cannot drift apart.
  const snap = expectOk(await worldSnapshot())
  expect(snap.verbs).toEqual(verbs)
})

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// A SUBJECT FOR A TRADE — asked of the server, never named in the test.
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// These tests used to name `salt` outright and count in 40s and 60s. Both halves were assertions
// about a WORLD rather than about a rule, and 0065 changed the world underneath them: every one of
// 523 goods now sits in one to three cities ("4 cities cannot have a same trade goods"), salt left
// this port's roster, and the orders were refused E_UNAVAILABLE while the tests asserted
// E_HOLD_FULL.
//
// The first repair — pick any good this quay trades, as long as it stows one tun to the unit — was
// still a guess about the world, and a wrong one: Lisboa trades no such good, and a 60-tun hold
// with stores aboard cannot take 40 tuns of anything at bulk 1.4 anyway.
//
// So BOTH the subject and the quantities come from the server. `world.buy_capacity` says how much
// she can take and WHICH limit stops her; a good whose limit is the HOLD gives the pair these
// tests actually want — `fits` is the most she can carry, and one more than that cannot fit by
// definition. What is asserted is then the RULE (the hold binds, and says so) rather than a number
// that happened to be true of salt in an older world.
interface TradeSubject {
  /** A good this quay trades, whose binding limit for this fleet is her hold. */
  code: string
  /** The most she can take — an order that must be accepted. */
  fits: number
  /** One more than her hold allows — an order that must be refused E_HOLD_FULL. */
  tooMany: number
}

async function aTradeSubject(fleet: { id: string; port: string | null }): Promise<TradeSubject> {
  if (!fleet.port) throw new Error('aTradeSubject needs a DOCKED fleet; this one is at sea')
  const snap = expectOk(await worldSnapshot())
  const port = snap.ports.find((p) => p.code === fleet.port)!
  const market = expectOk(await worldMarket(port.id))
  // DETERMINISTIC: sorted by code, never whatever order the heap hands back.
  const offered = market.goods
    .filter((g) => g.available && g.offered !== false && g.stock > 0)
    .sort((a, b) => a.code.localeCompare(b.code))

  for (const good of offered) {
    const cap = await worldBuyCapacity(fleet.id, good.good_id)
    if (!cap.ok) continue
    const max = Number(cap.value.max_qty)
    // The hold has to be what stops her. Where the purse or the stock binds first, the refusal
    // would be a different one and the test would be asserting the wrong rule.
    if (cap.value.bound_by === 'hold' && max >= 1) {
      return { code: good.code, fits: max, tooMany: max + 1 }
    }
  }
  throw new Error(`no good at ${fleet.port} is bound by the hold; these tests need one`)
}

test('cmd.preview() estimates without moving a ducat, and refuses in the same words a commit would', async () => {
  const fleet = expectOk(await worldFleets())[0]
  const before = expectOk(await worldLedger()).ducats
  const subject = await aTradeSubject(fleet)

  const ok = expectOk(await cmdPreview(fleet.id, `BUY ${subject.code} ${subject.fits}`))
  expect(ok.ok).toBe(true)
  expect(ok.parsed.verb).toBe('BUY')
  expect(ok.parsed.fleet_id).toBe(fleet.id)
  expect(ok.estimate).toBeDefined()
  expect(ok.estimate!.qty).toBe(subject.fits)
  expect(ok.estimate!.good).toBe(subject.code)
  expect(Number(ok.estimate!.total)).toBeGreaterThan(0)
  expect(expectOk(await worldLedger()).ducats).toBe(before) // the dry run really was dry

  const refused = await cmdPreview(fleet.id, `BUY ${subject.code} ${subject.tooMany}`)
  expect(refused.ok).toBe(false)
  if (refused.ok) throw new Error('unreachable')
  expect(refused.refusal.code).toBe('E_HOLD_FULL')
  expect(refused.refusal.source).toBe('server')
})

// ── the manifest (migration 0083) ──────────────────────────────────────────────────────────────
//
// Several lines at one quay, landing together or not at all, receipted as one. The subject and
// the quantities are the server's (`aTradeSubject`); what is asserted is the CONTRACT the client
// stands on: a preview moves nothing and names the refusing INPUT line; a commit's `purse.after -
// purse.before` IS `totals.net` IS the ledger's movement; and numerics reach the client as numbers
// whatever the transport did (readManifestReceipt, the one boundary). The world is left as found:
// what is bought is sold back at the end, through the same door.
test('cmd.preview_basket() prices the manifest without moving a ducat, and names the line it refuses', async () => {
  const fleet = expectOk(await worldFleets())[0]
  const subject = await aTradeSubject(fleet)
  const before = expectOk(await worldLedger()).ducats!

  const ok = expectOk(await cmdPreviewBasket(fleet.id, [{ side: 'buy', good: subject.code, qty: subject.fits }]))
  expect(ok.ok).toBe(true)
  expect(ok.estimate.kind).toBe('manifest')
  expect(ok.estimate.port).toBe(fleet.port)
  expect(ok.estimate.lines).toHaveLength(1)
  expect(ok.estimate.lines[0].index).toBe(0)
  expect(ok.estimate.lines[0].good).toBe(subject.code)
  expect(ok.estimate.lines[0].qty).toBe(subject.fits)
  // NUMBERS, not numeric strings: the whole reason the receipt is read once at the boundary.
  expect(isNum(ok.estimate.lines[0].total)).toBe(true)
  expect(isNum(ok.estimate.lines[0].mid_total)).toBe(true)
  expect(isNum(ok.estimate.totals.net)).toBe(true)
  expect(isNum(ok.estimate.hold.tuns_delta)).toBe(true)
  expect(ok.estimate.totals.net).toBe(-ok.estimate.totals.bought)
  expect(ok.estimate.totals.net).toBeLessThan(0)
  // She takes the good ON, so the hold's delta is positive and the room after is less.
  expect(ok.estimate.hold.tuns_delta).toBeGreaterThan(0)
  expect(ok.estimate.hold.free_after).toBeLessThan(ok.estimate.hold.free_before)
  // The purse is read back INSIDE the dry run, and the dry run really was dry.
  expect(ok.estimate.purse.before - ok.estimate.purse.after).toBe(ok.estimate.totals.bought)
  expect(expectOk(await worldLedger()).ducats).toBe(before)
  expect('version' in ok.estimate).toBe(false)

  // One line too many refuses the WHOLE manifest, and says WHICH line - the input index.
  const refused = await cmdPreviewBasket(fleet.id, [{ side: 'buy', good: subject.code, qty: subject.tooMany }])
  expect(refused.ok).toBe(false)
  if (refused.ok) throw new Error('unreachable')
  expect(refused.refusal.code).toBe('E_HOLD_FULL')
  expect(refused.refusal.line).toBe(0)
  expect(refused.refusal.source).toBe('server')
  expect(expectOk(await worldLedger()).ducats).toBe(before)

  // Nothing staged is nothing to price - and no line is named.
  const empty = await cmdPreviewBasket(fleet.id, [])
  expect(empty.ok).toBe(false)
  if (empty.ok) throw new Error('unreachable')
  expect(empty.refusal.code).toBe('E_MANIFEST_EMPTY')
  expect(empty.refusal.line).toBeUndefined()

  // The same door refuses a fleet that is not the player's, in the same code cmd.issue uses.
  const notMine = await cmdPreviewBasket('00000000-0000-4000-8000-0000000000ff', [{ side: 'buy', good: subject.code, qty: 1 }])
  expect(notMine.ok).toBe(false)
  if (notMine.ok) throw new Error('unreachable')
  expect(notMine.refusal.code).toBe('E_NO_SUCH_FLEET')
})

test('cmd.trade_basket() lands a mixed manifest atomically, and the receipt IS the ledger', async () => {
  const fleet = expectOk(await worldFleets())[0]
  const subject = await aTradeSubject(fleet)
  const q1 = Math.max(1, Math.floor(subject.fits / 2))

  // (1) A one-line buy, so that there is something aboard to sell.
  const purse0 = expectOk(await worldLedger()).ducats!
  const bought = expectOk(await cmdTradeBasket(fleet.id, [{ side: 'buy', good: subject.code, qty: q1 }], fleet.version))
  expect(bought.kind).toBe('manifest')
  expect(bought.version).toBe(fleet.version + 1)
  expect(bought.lines).toHaveLength(1)
  expect(bought.purse.before).toBe(purse0)
  expect(bought.purse.after - bought.purse.before).toBe(bought.totals.net)
  expect(expectOk(await worldLedger()).ducats).toBe(bought.purse.after)
  const held = expectOk(await worldFleets())[0]
  expect(held.version).toBe(bought.version)
  expect(fleetCargoByCode(held)[subject.code]).toBe(q1)

  // (2) The same tap again - the OLD version - is E_STALE and moves nothing (a double-tap trades once).
  const stale = await cmdTradeBasket(fleet.id, [{ side: 'buy', good: subject.code, qty: 1 }], fleet.version)
  expect(stale.ok).toBe(false)
  if (stale.ok) throw new Error('unreachable')
  expect(stale.refusal.code).toBe('E_STALE')
  expect(expectOk(await worldLedger()).ducats).toBe(bought.purse.after)

  // (3) ONE line per good is the rule, either side: the second line for the same good is refused
  //     by INPUT index, and nothing before it has moved.
  const qSell = Math.max(1, Math.floor(q1 / 2))
  const dup = await cmdPreviewBasket(held.id, [
    { side: 'buy', good: subject.code, qty: 1 },
    { side: 'sell', good: subject.code, qty: qSell },
  ])
  expect(dup.ok).toBe(false)
  if (dup.ok) throw new Error('unreachable')
  expect(dup.refusal.code).toBe('E_MANIFEST_DUPLICATE')
  expect(dup.refusal.line).toBe(1)

  // (4) A MIXED manifest across two goods: buy one tun of another good the quay offers, sell some
  //     of what (1) put aboard. Sells run first - the served lines come back in EXECUTION order,
  //     each carrying its INPUT index - and the receipt's net is exactly what the ledger moved by.
  const snap = expectOk(await worldSnapshot())
  const market = expectOk(await worldMarket(snap.ports.find((p) => p.code === held.port)!.id))
  const other = market.goods
    .filter((g) => g.code !== subject.code && g.available && g.offered !== false && g.stock >= 1)
    .sort((a, b) => a.code.localeCompare(b.code))[0]
  expect(other, 'the quay offers no second good').toBeDefined()
  const lines: ManifestLine[] = [
    { side: 'buy', good: other.code, qty: 1 },
    { side: 'sell', good: subject.code, qty: qSell },
  ]
  const est = expectOk(await cmdPreviewBasket(held.id, lines)).estimate
  expect(est.lines.map((l) => l.side)).toEqual(['sell', 'buy'])
  expect(est.lines.map((l) => l.index)).toEqual([1, 0])
  expect(est.totals.net).toBe(est.totals.sold - est.totals.bought)
  // A sold line whose cost is on record realises a profit figure (0081) - a number, possibly negative.
  expect(isNum(est.lines[0].basis)).toBe(true)
  expect(isNum(est.lines[0].profit)).toBe(true)
  expect(isNum(est.totals.profit)).toBe(true)

  const landed = expectOk(await cmdTradeBasket(held.id, lines, held.version))
  expect(landed.lines.map((l) => `${l.side}:${l.good}:${l.qty}`)).toEqual(est.lines.map((l) => `${l.side}:${l.good}:${l.qty}`))
  expect(landed.purse.after - landed.purse.before).toBe(landed.totals.net)
  const ledger = expectOk(await worldLedger())
  expect(ledger.ducats).toBe(landed.purse.after)
  // THE RECEIPT IS THE LEDGER: the two newest money rows are its two lines - the sell (a credit)
  // and the buy (a debit) - stamped with ONE instant, because they are one transaction. Their
  // order within that instant is not a contract, so they are compared as a pair.
  const moved = ledger.events.filter((e) => e.ducats_delta !== null).slice(0, 2)
  expect(moved.map((e) => e.ducats_delta).sort((a, b) => a! - b!)).toEqual(
    [-landed.lines[1].total, landed.lines[0].total].sort((a, b) => a - b),
  )
  expect(new Set(moved.map((e) => e.at)).size).toBe(1)
  expect(landed.trading.points_after - landed.trading.points_before).toBe(landed.trading.delta)
  expect(landed.trading.delta).toBeGreaterThan(0)

  // (5) Leave the world as found: sell back everything this test put aboard.
  const after = expectOk(await worldFleets())[0]
  const aboard = fleetCargoByCode(after)
  const back: ManifestLine[] = [
    { side: 'sell', good: subject.code, qty: aboard[subject.code] },
    { side: 'sell', good: other.code, qty: aboard[other.code] },
  ]
  expectOk(await cmdTradeBasket(after.id, back, after.version))
  const clean = fleetCargoByCode(expectOk(await worldFleets())[0])
  expect(clean[subject.code] ?? 0).toBe(0)
  expect(clean[other.code] ?? 0).toBe(0)
})

// ── the request board (migration 0087) ─────────────────────────────────────────────────────────
//
// A PORT ASKS FOR WHAT IT DOES NOT SELL. Reading the board is what winds it (the read is the
// catch-up), so the first `world.contracts` on a fresh world IS "a request exists after a day
// tick": the window's worth of requests appears, none for a good the port offers. The delivery is
// proven through the doors a browser holds: the dry run refuses a lot not all on board with
// have / need in UNITS and moves nothing; with the whole lot aboard it serves the board's own
// premium; the commit pays the sale AND the premium — the premium as its own ledger row on a
// FULFILLED event — and the receipt's net is the purse's movement; the request leaves the board
// and a second delivery is E_CONTRACT_DONE; a passed request is E_CONTRACT_EXPIRED.
//
// THE PRECONDITION THIS TEST OWNS: the requested good is, by the rule, not sold here, so the only
// way to carry it at this quay is to have brought it — the lot is put aboard through the server's
// own mover (`public.fleet_load`), as 0087's self-assert does, with no cost basis (profit null).
// DOCKED is the other precondition, stated: this runs before the fleet goes to sea.
test('world.contracts() posts requests for goods a port does not sell, and cmd.fulfil delivers one with the premium as its own ledger row', async () => {
  const fleet = expectOk(await worldFleets())[0]
  expect(fleet.status).toBe('DOCKED')
  const snap = expectOk(await worldSnapshot())
  const port = snap.ports.find((p) => p.code === fleet.port)!
  const market = expectOk(await worldMarket(port.id))

  // THE BOARD IS THIS DAY'S OWN. The chain leaves four requests at Lisbon, posted before 0285 multiplied their money by five, each to its own
  // rounding: 20 clocks at 653.60 (13,072) under a budget of 13,070, which pays for 19. Such a row is no request of the rule asserted below (its
  // budget is not its lot's bonus), and it is open only in a world built from zero within four game days (16 hours): main's red of
  // 2026-11-25, 2,573 paid for the 29 units a budget of 2,660 covers. No live row is one: they lapsed days after 0285.
  await db.pg.query('delete from public.trade_contracts')

  // (1) THE BOARD, wound by the read. Every field TradeRequest declares, off a real payload.
  const board = expectOk(await worldContracts(port.id))
  expect(board.port).toBe(port.code)
  expect(isNum(board.game_day) && isNum(board.deadline_days)).toBe(true)
  expect(board.deadline_days).toBeGreaterThan(0)
  expect(board.contracts.length, 'a fresh port posted no request — the wind did not run').toBeGreaterThan(0)
  expect(board.contracts.length, 'more open than the cap of 3 (0311)').toBeLessThanOrEqual(3)
  const offeredHere = new Set(market.goods.filter((g) => g.offered !== false).map((g) => g.code))
  for (const r of board.contracts) {
    expect(isStr(r.id) && isStr(r.good) && isStr(r.name) && isStr(r.category)).toBe(true)
    expect(isNum(r.bulk) && r.bulk > 0).toBe(true)
    expect(r.qty).toBeGreaterThan(0)
    expect(r.premium_pct).toBeGreaterThan(0)
    expect(r.premium_per_unit).toBeGreaterThan(0)
    expect(r.premium_ducats).toBeGreaterThan(0)
    expect(r.mid_at_post).toBeGreaterThan(0)
    // 0311: the budget left pays for what is served, and the price each is the quay's sale price plus the bonus
    // (counted in hundredths: the server divides exactly, and 2-decimal coin divided as floats can read 29.999... for 30: main's red of 2026-12-21)
    expect(r.qty).toBe(Math.floor((r.premium_ducats * 100) / Math.round(r.premium_per_unit * 100)))
    expect(isNum(r.sale_price) && r.sale_price > 0).toBe(true)
    expect(Math.abs(r.price_each - (r.sale_price + r.premium_per_unit))).toBeLessThanOrEqual(0.011)
    expect(r.expires_day).toBeGreaterThan(r.posted_day)
    expect(r.days_left).toBe(r.expires_day - board.game_day)
    expect(r.days_left).toBeGreaterThanOrEqual(1)
    // The expiry lands on a game-day boundary, so compare it with the SERVED game clock, never the wall
    // clock: a day tick during the test made a strict `> Date.now()` fail by the tick's own milliseconds
    // (main red 2026-10-29 16:48 UTC). 0413: the instant a game day begins is the counter's own inverse
    // (public.clock_start), no longer the day number times a length.
    expect(Date.parse(r.expires_at)).toBeGreaterThanOrEqual(
      await db.callAs<number>(`select (extract(epoch from public.clock_start('game_day', $1::bigint)) * 1000)::float8 as result`, [board.game_day + 1]),
    )
    expect(Date.parse(r.expires_at)).toBe(
      await db.callAs<number>(`select (extract(epoch from public.clock_start('game_day', $1::bigint)) * 1000)::float8 as result`, [r.expires_day]),
    )
    // NEVER a good this port sells — the rule that keeps a request from being an arbitrage on
    // one quay (0087's header).
    expect(offeredHere.has(r.good), `${r.good} is on this port's roster AND on its board`).toBe(false)
  }

  // (2) THE SUBJECT: the request that takes the least room, and it must fit a fresh hold.
  const req = [...board.contracts].sort((a, b) => a.qty * a.bulk - b.qty * b.bulk)[0]
  expect(req.qty * req.bulk).toBeLessThanOrEqual(fleet.free_hold)

  // (3) TOO LITTLE CARGO: refused with the two figures in units, and the purse did not move.
  const purse0 = expectOk(await worldLedger()).ducats!
  const short = await cmdPreviewFulfil(fleet.id, req.id)
  expect(short.ok).toBe(false)
  if (short.ok) throw new Error('unreachable')
  expect(short.refusal.code).toBe('E_CONTRACT_SHORT')
  expect(short.refusal.source).toBe('server')
  expect(short.refusal.figures).toEqual({ have: 0, need: req.qty, unit: 'units' })
  expect(short.refusal.line).toBeUndefined()
  expect(expectOk(await worldLedger()).ducats).toBe(purse0)

  // (3b) 0311: A PART IS A DELIVERY: one unit aboard previews one unit's bonus, and the rest of the budget stands.
  await db.pg.query('select public.fleet_load($1::uuid, $2::text, 1::numeric)', [fleet.id, req.good])
  const part = expectOk(await cmdPreviewFulfil(fleet.id, req.id)).estimate
  expect(part.lines[0].qty).toBe(1)
  expect(part.totals.premium).toBe(Math.ceil(req.premium_per_unit))
  expect(expectOk(await worldLedger()).ducats).toBe(purse0)

  // (4) THE WHOLE LOT ABOARD: the dry run moves nothing and serves the board's own premium.
  await db.pg.query('select public.fleet_load($1::uuid, $2::text, $3::numeric)', [fleet.id, req.good, req.qty - 1])
  expect(fleetCargoByCode(expectOk(await worldFleets())[0])[req.good]).toBe(req.qty)
  const est = expectOk(await cmdPreviewFulfil(fleet.id, req.id)).estimate
  expect(est.kind).toBe('fulfil')
  expect(est.contract?.id).toBe(req.id)
  expect(est.contract?.good).toBe(req.good)
  expect(est.lines).toHaveLength(1)
  expect(est.lines[0].side).toBe('sell')
  expect(est.lines[0].qty).toBe(req.qty)
  expect(isNum(est.lines[0].total) && est.lines[0].total > 0).toBe(true)
  // (the bonus each, times the lot, in whole coin: 0311's `ceil(premium_per_unit * qty)`; what is left of the budget, under one unit's bonus, is not paid)
  const bonus = Math.ceil(Math.round(req.premium_per_unit * req.qty * 100) / 100)
  expect(bonus).toBeLessThanOrEqual(req.premium_ducats)
  expect(est.totals.premium).toBe(bonus)
  expect(est.totals.net).toBe(est.totals.sold + est.totals.premium)
  expect(est.purse.after - est.purse.before).toBe(est.totals.net)
  expect(est.hold.tuns_delta).toBeLessThan(0) // she lightens
  expect(expectOk(await worldLedger()).ducats).toBe(purse0) // the dry run really was dry

  // (5) THE DELIVERY LANDS: the version bumps once, the purse moves by net, the ledger carries the
  //     premium as its OWN row on a FULFILLED event, the request leaves the board, the cargo is gone.
  const fresh = expectOk(await worldFleets())[0]
  const landed = expectOk(await cmdFulfil(fresh.id, req.id, fresh.version))
  expect(landed.kind).toBe('fulfil')
  expect(landed.version).toBe(fresh.version + 1)
  expect(landed.totals.premium).toBe(bonus)
  expect(landed.totals.net).toBe(landed.totals.sold + bonus)
  expect(landed.purse.before).toBe(purse0)
  expect(landed.purse.after - landed.purse.before).toBe(landed.totals.net)
  const ledger = expectOk(await worldLedger())
  expect(ledger.ducats).toBe(landed.purse.after)
  const paid = ledger.events.find((e) => e.kind === 'FULFILLED')
  expect(paid, 'no FULFILLED event on the ledger').toBeDefined()
  expect(paid!.ducats_delta).toBe(bonus)
  expect(paid!.payload).toMatchObject({ port: port.code, premium: bonus, qty: req.qty })
  const sold = ledger.events.find((e) => e.kind === 'SOLD' && e.at === paid!.at)
  expect(sold, 'the sale is not on the ledger beside the premium').toBeDefined()
  expect(sold!.ducats_delta).toBe(landed.totals.sold)
  expect(expectOk(await worldContracts(port.id)).contracts.find((r) => r.id === req.id)).toBeUndefined()
  expect(fleetCargoByCode(expectOk(await worldFleets())[0])[req.good] ?? 0).toBe(0)

  // (6) THE REFUSALS: the same request again is done; a passed one is expired; a fleet that is
  //     not yours is cmd.issue's own E_NO_SUCH_FLEET. None moves the purse.
  const again = await cmdFulfil(fresh.id, req.id, landed.version)
  expect(again.ok).toBe(false)
  if (again.ok) throw new Error('unreachable')
  expect(again.refusal.code).toBe('E_CONTRACT_DONE')
  const other = board.contracts.find((r) => r.id !== req.id)
  if (other) {
    await db.pg.query("update public.trade_contracts set status = 'expired' where id = $1", [other.id])
    const expired = await cmdPreviewFulfil(fresh.id, other.id)
    expect(expired.ok).toBe(false)
    if (expired.ok) throw new Error('unreachable')
    expect(expired.refusal.code).toBe('E_CONTRACT_EXPIRED')
    await db.pg.query("update public.trade_contracts set status = 'open' where id = $1", [other.id])
  }
  const notMine = await cmdPreviewFulfil('00000000-0000-4000-8000-0000000000ff', req.id)
  expect(notMine.ok).toBe(false)
  if (notMine.ok) throw new Error('unreachable')
  expect(notMine.refusal.code).toBe('E_NO_SUCH_FLEET')
  expect(expectOk(await worldLedger()).ducats).toBe(landed.purse.after)
})

test('a refusal arrives as typed data: code, sentence, and DESIGN F.5 fixes', async () => {
  const fleet = expectOk(await worldFleets())[0]
  const subject = await aTradeSubject(fleet)
  const result = await cmdIssue(fleet.id, `BUY ${subject.code} ${subject.tooMany}`, fleet.version)

  // NOT a thrown string, NOT a null, NOT a silent no-op. The game refusing is the game working.
  expect(result.ok).toBe(false)
  if (result.ok) throw new Error('unreachable')
  const r = result.refusal
  expect(r.code).toBe('E_HOLD_FULL')
  expect(r.sentence.length).toBeGreaterThan(10)
  expect(r.fixes.length).toBeGreaterThanOrEqual(1)
  expect(r.fixes).toContain('SELL <good> ALL')
  expect(r.source).toBe('server')

  // THE TWO NUMBERS ARE SERVED, NOT WRITTEN INTO A SENTENCE (migration 0050). This line used to
  // read `sentence.toContain('room for')`, which pinned the chain's PROSE — the very thing the
  // owner asked to shorten — and would have gone red on a correct system the day it was. The
  // property is the CONTRACT: an arithmetic refusal carries have/need/unit, `need` is what was
  // asked for, and the sentence is free of the arithmetic because RefusalNote draws the bar.
  expect(r.figures).toBeDefined()
  expect(r.figures!.unit).toBe('t')
  // `need` is the SPACE the order wants, in tuns — quantity times the good's bulk — and `have` is
  // the space she has free. This used to read `toBe(60)`, which was only ever true because salt
  // stows one tun to the unit, so the quantity and the space happened to be the same number. With
  // a subject chosen by the server that coincidence is gone, and what is asserted is the contract
  // itself: an arithmetic refusal says how much was wanted, how much there is, and the first
  // exceeds the second — which is precisely why it refused.
  expect(r.figures!.need).toBeGreaterThan(0)
  expect(r.figures!.have).toBeLessThan(r.figures!.need)
  // 0433 (owner row 350, "just tell me what i have, and what is required"): the sentence IS the have / need line, in the words
  // docs/WORDS.md asks for (tons, never t): the figures above stay the contract the bar is drawn from.
  expect(r.sentence).toMatch(/^Hold [\d.,]+ \/ [\d.,]+ tons$/)

  // The queue comes back with the refusal, so a screen can redraw without a second round trip —
  // and it carries the SAME figures, so the halted row draws the same bar rather than a second,
  // prose-only rendering of one event.
  const halted = r.queue?.find((o) => o.error_code === 'E_HOLD_FULL')
  expect(halted).toBeDefined()
  expect(halted!.figures).toEqual(r.figures)

  // …and the refused order is still in the queue as `failed`, exactly as the chain leaves it.
  const after = expectOk(await worldFleets())[0]
  expect(after.queue.some((o) => o.status === 'failed' && o.text === `BUY ${subject.code} ${subject.tooMany}`)).toBe(true)

  expectOk(await cmdClear(fleet.id))
  await db.pg.query("delete from public.orders where status = 'failed'")
})

test('the other refusal shapes are the same shape', async () => {
  const fleet = expectOk(await worldFleets())[0]
  const subject = await aTradeSubject(fleet)

  // A stale version — the F.3 rule that stops two devices double-issuing.
  const stale = await cmdIssue(fleet.id, `BUY ${subject.code} 1`, fleet.version + 99)
  expect(stale.ok).toBe(false)
  if (stale.ok) throw new Error('unreachable')
  expect(stale.refusal.code).toBe('E_STALE')
  expect(stale.refusal.fixes.length).toBeGreaterThanOrEqual(1)

  // An unknown port, refused by the resolver rather than by a screen's own validation.
  const nowhere = await cmdIssue(fleet.id, 'SAIL TO zzz')
  expect(nowhere.ok).toBe(false)
  if (nowhere.ok) throw new Error('unreachable')
  expect(nowhere.refusal.code).toBe('E_NO_SUCH_PORT')

  // An ambiguous prefix, which must NAME the candidates rather than just say "ambiguous".
  const ambiguous = await cmdIssue(fleet.id, 'SAIL TO s')
  expect(ambiguous.ok).toBe(false)
  if (ambiguous.ok) throw new Error('unreachable')
  expect(ambiguous.refusal.code).toBe('E_AMBIGUOUS')
  // It must NAME what it could have meant. With 214 ports "s" matches dozens, so what is asserted
  // is the rule — several candidates, listed — rather than the two a twelve-port world had.
  expect(ambiguous.refusal.sentence).toContain('Safi')
  expect(ambiguous.refusal.sentence.split(',').length).toBeGreaterThan(1)

  // A fleet that is not the player's: the ownership check, phrased as a refusal like any other.
  const notMine = await cmdIssue('00000000-0000-4000-8000-0000000000ff', `BUY ${subject.code} 1`)
  expect(notMine.ok).toBe(false)
  if (notMine.ok) throw new Error('unreachable')
  expect(notMine.refusal.code).toBe('E_NO_SUCH_FLEET')
})

// ── the bargain (migration 0022) ───────────────────────────────────────────────────────────────
//
// THESE TWO RUN BEFORE THE FLEET GOES TO SEA, and they say so rather than relying on it: a bargain
// is struck on the quay, so DOCKED is a precondition, and a precondition a proof does not own is
// the class of bug docs/NO_SPAGHETTI.md §4 exists to stop.
//
// THE OUTCOME IS FORCED, NOT WISHED FOR. `cmd.haggle` rolls `voyage.rng` against odds seeded from
// the world secret, so a proof that simply haggled and hoped would pass ~73% of the time and would
// be exactly the "probe picked its subject by lottery" defect 0010 and 0014 both shipped once. So
// the knobs are set to 0 for a certain refusal and to 1 for a certain win, inside the test, and put
// back afterwards. What is proven is then the RULE, at both ends, every run.

test('world.haggle_state() answers "how much negotiation can be done", in the server\'s own numbers', async () => {
  const fleet = expectOk(await worldFleets())[0]
  expect(fleet.status).toBe('DOCKED') // the precondition this test owns, stated
  const port = expectOk(await worldSnapshot()).ports.find((p) => p.code === fleet.port)!
  const market = expectOk(await worldMarket(port.id))
  // A DETERMINISTIC SUBJECT: the first tradeable good with stock, by code. Never `limit 1` on
  // whatever the heap hands back.
  const good = market.goods
    .filter((g) => g.available && g.stock > 0)
    .sort((a, b) => a.code.localeCompare(b.code))[0]
  expect(good).toBeDefined()

  const state = expectOk(await worldHaggleState(fleet.id, good.good_id))
  expect(state.docked).toBe(true)
  if (!state.docked) throw new Error('unreachable')

  // Every field src/lib/rpc/types.ts declares, read back out of a payload a real PostgreSQL made.
  expect(state.port).toBe(port.code)
  expect(state.good).toBe(good.code)
  expect(isNum(state.day)).toBe(true)
  expect(state.attempts_used).toBe(0)
  expect(state.attempts_left).toBe(state.attempts_max)
  expect(state.attempts_max).toBeGreaterThan(0)
  expect(state.wins).toBe(0)
  expect(state.concession).toBe(0)
  expect(state.concession_pct).toBe(0)
  expect(state.concession_max).toBeGreaterThan(0)
  expect(state.concession_max_pct).toBeCloseTo(state.concession_max * 100, 6)
  expect(state.step_pct).toBeGreaterThan(0)
  // THE ODDS SHOWN ARE THE ODDS ROLLED. `haggle_odds` is read by BOTH this and cmd.haggle, so a
  // panel drawn from this read cannot promise what the verb will not do — assert the range and
  // the pct/fraction agreement rather than a seeded value.
  expect(state.next_odds).toBeGreaterThan(0)
  expect(state.next_odds).toBeLessThanOrEqual(1)
  expect(state.next_odds_pct).toBeCloseTo(state.next_odds * 100, 1)
  // With no bargain struck and no purser posted, the executed spread IS the published one.
  expect(state.spread_published).toBeGreaterThan(0)
  expect(state.spread_effective).toBeCloseTo(state.spread_published, 6)
  expect(state.spread_floor).toBeLessThan(state.spread_published)
  expect(state.at_floor).toBe(false)
  expect(isStr(state.spent_on)).toBe(true)

  // A FLEET THAT IS NOT YOURS IS A REFUSAL, not a disclosure.
  const notMine = await worldHaggleState('00000000-0000-4000-8000-0000000000ff', good.good_id)
  expect(notMine.ok).toBe(false)
  if (notMine.ok) throw new Error('unreachable')
  expect(notMine.refusal.code).toBe('E_NOT_YOURS')
})

test('cmd.haggle() spends an attempt whether it wins or loses, and a win really moves the price', async () => {
  const fleet = expectOk(await worldFleets())[0]
  expect(fleet.status).toBe('DOCKED')
  const port = expectOk(await worldSnapshot()).ports.find((p) => p.code === fleet.port)!
  const market = expectOk(await worldMarket(port.id))
  const good = market.goods
    .filter((g) => g.available && g.stock > 0)
    .sort((a, b) => a.code.localeCompare(b.code))[0]

  // THE KNOBS THIS TEST OWNS WHILE IT RUNS. `haggle_odds` is
  // `(base + skill) × (1 − hardening × fails)`, clamped by `success_max` — so forcing an outcome
  // means setting THREE knobs, not one, and the hardening term is exactly the thing that made the
  // first draft of this test pass a forced win at 0.75 odds and fail on the roll.
  const knob = async (key: string, v: number) =>
    db.pg.query('update public.world_config set value = $1::jsonb where key = $2', [String(v), key])
  const before = expectOk(await worldHaggleState(fleet.id, good.good_id))
  if (!before.docked) throw new Error('unreachable')

  // WHAT THE LOT COSTS BEFORE ANY BARGAIN — the real quote, through the verb itself, rolled back.
  const quoted = (r: Awaited<ReturnType<typeof cmdPreview>>) => Number(expectOk(r).estimate!.total)
  // Moved deliberately 2026-10-19 with 0208 (goods a fifth the price): ten units cost ~158 and a 15 % shave of the
  // half-spread is under one ducat, which the whole-ducat total can round away — 50 units (or what the hold takes)
  // make the bargain several ducats, so "cheaper" is a fact of the total and not of the rounding.
  const lot = Math.min(50, Math.floor(fleet.free_hold / expectOk(await worldSnapshot()).goods.find((g) => g.code === good.code)!.bulk))
  expect(lot).toBeGreaterThanOrEqual(10)
  const totalPlain = quoted(await cmdPreview(fleet.id, `BUY ${good.code} ${lot}`))
  expect(totalPlain).toBeGreaterThan(0)

  try {
    // ── A CERTAIN REFUSAL. It still costs an attempt: 0022 writes the attempt and increments the
    //    count BEFORE it rolls, which is what makes save-scumming structurally impossible.
    await knob('haggle_base_success', 0)
    await knob('haggle_success_max', 0)
    const lost = expectOk(await cmdHaggle(fleet.id, good.good_id, 'buy'))
    expect(lost.ok).toBe(true)
    expect(lost.won).toBe(false)
    expect(lost.attempt).toBe(1)
    expect(lost.attempts_left).toBe(lost.attempts_max - 1)
    expect(lost.concession).toBe(0)
    expect(lost.good).toBe(good.code)
    expect(lost.side).toBe('buy')
    expect(isStr(lost.message)).toBe(true)
    expect(lost.spread_effective).toBeCloseTo(lost.spread_published, 6)
    // The count the panel prints is the server's, and it moved.
    const afterLoss = expectOk(await worldHaggleState(fleet.id, good.good_id))
    if (!afterLoss.docked) throw new Error('unreachable')
    expect(afterLoss.attempts_used).toBe(1)
    expect(afterLoss.wins).toBe(0)
    // …and it moved no money.
    expect(quoted(await cmdPreview(fleet.id, `BUY ${good.code} ${lot}`))).toBe(totalPlain)

    // ── A REFUSAL HARDENS THE NEXT ATTEMPT, and that is asserted AT THE SHIPPED KNOBS.
    // The first draft compared the odds while `haggle_base_success` was still forced to 0, which
    // proved only that this test had turned a knob down. Put the base back and the hardening term
    // is the only thing left that can have moved the number: one refusal multiplies the odds by
    // (1 - haggle_hardening_per_fail), and the read must show it BEFORE a try is spent on it.
    await knob('haggle_base_success', 0.45)
    await knob('haggle_success_max', 0.85)
    const hardened = expectOk(await worldHaggleState(fleet.id, good.good_id))
    if (!hardened.docked) throw new Error('unreachable')
    expect(hardened.next_odds).toBeLessThan(before.next_odds)
    const perFail = await db.pg.query<{ v: number }>(
      "select public.wc_num('haggle_hardening_per_fail')::float8 as v",
    )
    expect(hardened.next_odds).toBeCloseTo(before.next_odds * (1 - perFail.rows[0].v), 4)

    // ── A CERTAIN WIN, and the price has to actually move. The hardening goes to 0 as well: with
    //    one refusal already taken, odds of 1 would still only be 0.75 and the roll could beat it.
    await knob('haggle_base_success', 1)
    await knob('haggle_success_max', 1)
    await knob('haggle_hardening_per_fail', 0)
    const won = expectOk(await cmdHaggle(fleet.id, good.good_id, 'buy'))
    expect(won.won).toBe(true)
    expect(won.attempt).toBe(2)
    expect(won.attempts_left).toBe(won.attempts_max - 2)
    expect(won.concession).toBeGreaterThan(0)
    expect(won.concession_pct).toBeCloseTo(won.concession * 100, 1)
    // THE COMPOSITION RULE, checked rather than trusted: with no purser posted the executed spread
    // is the published one less the concession, MULTIPLICATIVELY (0022 decision 5).
    expect(won.spread_effective).toBeCloseTo(won.spread_published * (1 - won.concession), 5)
    expect(won.spread_effective).toBeLessThan(won.spread_published)

    // AND THE MONEY. The same lot, through the same verb, cost less than they did.
    const totalHaggled = quoted(await cmdPreview(fleet.id, `BUY ${good.code} ${lot}`))
    expect(totalHaggled).toBeLessThan(totalPlain)

    // ── FINITE. The third attempt is allowed; the fourth is refused, in the server's words.
    expectOk(await cmdHaggle(fleet.id, good.good_id, 'buy'))
    const spent = await cmdHaggle(fleet.id, good.good_id, 'buy')
    expect(spent.ok).toBe(false)
    if (spent.ok) throw new Error('unreachable')
    expect(spent.refusal.code).toBe('E_HAGGLE_SPENT')
    expect(spent.refusal.source).toBe('server')
    expect(spent.refusal.fixes.length).toBeGreaterThanOrEqual(1)
  } finally {
    // The knobs go back whatever happened, so a failure here cannot poison the tests after it.
    // The values are 0022's own seeds; the day they are retuned this restore is what goes stale,
    // which is why it sits beside the migration's name rather than in a helper somewhere else.
    await knob('haggle_base_success', 0.45)
    await knob('haggle_success_max', 0.85)
    await knob('haggle_hardening_per_fail', 0.25)
    await db.pg.query('delete from public.haggle_daily')
  }
})

// THE SELL SIDE (owner row 76, slice 3 — docs/QUAY_LEDGER.md Appendix A). `p_side = 'sell'` has
// been in the verb since 0022, gated on the CARGO rather than the stock, and until slice 3 no
// client and no test ever called it. The thread now stands on the SELL face and stakes two served
// figures from the dry run — `avg_price` and `haggle_saved` (0083) — so this is the contract it
// draws: a won sell-side bargain RAISES what the quay pays for the same lot, and `haggle_saved` on
// the SELL preview IS that difference. Same forced-win knobs as above; the precondition this test
// owns — she must carry the good — is bought here and sold back in `finally`.
test('cmd.haggle(…, "sell") moves the bid: a won sell-side bargain raises the SELL preview, and haggle_saved is the difference', async () => {
  const fleet = expectOk(await worldFleets())[0]
  expect(fleet.status).toBe('DOCKED')
  const subject = await aTradeSubject(fleet)
  const port = expectOk(await worldSnapshot()).ports.find((p) => p.code === fleet.port)!
  const good = expectOk(await worldMarket(port.id)).goods.find((g) => g.code === subject.code)!
  const qty = Math.min(10, subject.fits)
  expectOk(await cmdIssue(fleet.id, `BUY ${subject.code} ${qty}`))

  const knob = async (key: string, v: number) =>
    db.pg.query('update public.world_config set value = $1::jsonb where key = $2', [String(v), key])
  const sellLine = `SELL ${subject.code} ${qty}`
  const est = (r: Awaited<ReturnType<typeof cmdPreview>>) => saleEstimate(expectOk(r).estimate)
  const before = est(await cmdPreview(fleet.id, sellLine))
  expect(before.qty).toBe(qty)
  expect(before.total).toBeGreaterThan(0)
  // The two keys slice 3 added to the one reading of a trade estimate, served on a SELL.
  expect(before.avg_price).toBeGreaterThan(0)
  expect(before.haggle_saved).toBe(0)

  try {
    await knob('haggle_base_success', 1)
    await knob('haggle_success_max', 1)
    await knob('haggle_hardening_per_fail', 0)
    const won = expectOk(await cmdHaggle(fleet.id, good.good_id, 'sell'))
    expect(won.won).toBe(true)
    expect(won.side).toBe('sell')
    expect(isStr(won.message)).toBe(true)
    expect(won.spread_effective).toBeLessThan(won.spread_published)

    const after = est(await cmdPreview(fleet.id, sellLine))
    expect(after.qty).toBe(qty)
    // THE BID MOVED, for this house, on this lot: more per unit than before, and never fewer ducats.
    // 0211 FLOORS a sale's total to the ducat (the house keeps the fraction), so on a ten-tun lot of a
    // cheap good a bargain worth under a ducat shows in avg_price and haggle_saved, not in the total.
    expect(after.total!).toBeGreaterThanOrEqual(before.total!)
    expect(after.avg_price!).toBeGreaterThan(before.avg_price!)
    // …and `haggle_saved` says by how much, to the rounding the unit price carries (0083's own
    // tolerance for the same claim on the BUY side).
    expect(after.haggle_saved!).toBeGreaterThan(0)
    expect(Math.abs(after.haggle_saved! - (after.total! - before.total!))).toBeLessThanOrEqual(1)
  } finally {
    await knob('haggle_base_success', 0.45)
    await knob('haggle_success_max', 0.85)
    await knob('haggle_hardening_per_fail', 0.25)
    await db.pg.query('delete from public.haggle_daily')
    // The hold goes back the way it was found, so the tests after this one meet the fleet they expect.
    expectOk(await cmdIssue(fleet.id, `SELL ${subject.code} ALL`))
  }
})

test('cmd.issue() / cmd.cancel_at() / cmd.clear() return the queue and the new version', async () => {
  const fleet = expectOk(await worldFleets())[0]

  const subject = await aTradeSubject(fleet)
  const bought = expectOk(await cmdIssue(fleet.id, `BUY ${subject.code} 1`, fleet.version))
  expect(bought.order.status).toBe('done')
  expect(bought.order.seq).toBeGreaterThanOrEqual(1)
  expect(bought.order.result).toMatchObject({ qty: 1, good: subject.code })
  // The issue payload carries the order WITHOUT its text or verb; the queue beside it carries both.
  expect('verb' in bought.order).toBe(false)
  expect(bought.version).toBeGreaterThan(fleet.version)
  expect(bought.error_code).toBeNull()
  expect(Array.isArray(bought.queue)).toBe(true)

  // Queue two orders behind a SAILING fleet, then take them back apart.
  // Addressed by CODE: "Porto" is ambiguous with Portobelo in the real world, and a three-letter
  // code is exact by construction, so this tests the queue rather than the parser.
  const lisPort = expectOk(await worldSnapshot()).ports.find((p) => p.code === 'LIS')!
  const cadPort = expectOk(await worldSnapshot()).ports.find((p) => p.code === 'CAD')!
  const sailed = expectOk(
    await cmdIssue(fleet.id, 'SAIL Gaivota TO CAD', null, courseBetweenPorts(await seaNav(), lisPort, cadPort)),
  )
  expect(sailed.order.status).toBe('done')
  const queued = expectOk(await cmdIssue(fleet.id, `SELL ${subject.code} ALL`))
  expect(queued.order.status).toBe('pending')
  expectOk(await cmdIssue(fleet.id, 'BUY hides 10'))

  const cancelled = expectOk(await cmdCancel(fleet.id))
  expect(cancelled.cancelled).toBeGreaterThanOrEqual(1)
  expect(cancelled.queue.every((o) => o.status !== 'cancelled')).toBe(true)

  const cleared = expectOk(await cmdClear(fleet.id))
  expect(cleared.cancelled).toBeGreaterThanOrEqual(1)
  expect(cleared.queue).toHaveLength(0)
  // §F.3: CLEAR drops the pending orders and LEAVES THE ACTIVE VOYAGE RUNNING.
  expect(expectOk(await worldFleets())[0].status).toBe('SAILING')

  const clearedAll = expectOk(await cmdClear(fleet.id, true))
  expect(clearedAll.active_left_running).toBe(true)
  expect(clearedAll.note).toContain('RECALL')
})

test('a fleet at sea reports its voyage and its closed-form position', async () => {
  const snap = expectOk(await worldSnapshot())
  const fleet = expectOk(await worldFleets())[0]
  expect(fleet.status).toBe('SAILING')
  expect(fleet.port).toBeNull()
  const v = fleet.voyage!
  expect(v).not.toBeNull()
  expect(isStr(v.id) && isStr(v.eta)).toBe(true)
  expect(v.to).toBe('CAD')
  expect(v.dest_point).toBeNull()
  // 0039: the SAILED distance of the verified course, never the straight line — 188 nm is the
  // great circle and Cape St Vincent is in the way. The quay's own reach figure and the voyage's
  // measured total are one generator, two roundings: within half a per cent of each other.
  const lis = snap.ports.find((p) => p.code === 'LIS')!
  const quoted = expectOk(await worldReach(lis.id)).reaches['CAD']
  expect(v.total_nm).toBeGreaterThan(188)
  expect(Math.abs(v.total_nm - quoted)).toBeLessThan(Math.max(0.5, quoted * 0.005))
  expect(v.nm_done).toBeGreaterThanOrEqual(0)
  expect(v.nm_done).toBeLessThanOrEqual(v.total_nm)
  // THE WHOLE COURSE is served — the chart draws exactly this line (src/chart/route.ts).
  //
  // RE-CUT 2026-09-04 FOR 0076, and it is a STRONGER claim than the one it replaces, not a weaker
  // one. It read `toBeCloseTo(lis.lat, 1)` — the QUAY, to one decimal — and after 0076 a course to
  // or from a harbour begins and ends at her ROADS: Lisbon's own cell is land, and she is reached
  // from 38.625, -9.625, which is 23.30 nm off her quay and 0.085° from it, so the old tolerance
  // caught the change. The endpoint is now asserted EXACTLY, against the two numbers the wire
  // serves, because that is the whole of what the owner's row 72 asked the mover to do: *"create a
  // point there, and when the ship arrive at that point, consider it as the ship have landed on
  // land."* The last point is checked too, or only half the passage would be proven.
  expect(Array.isArray(v.course)).toBe(true)
  expect(v.course.length).toBeGreaterThanOrEqual(2)
  expect(lis.roadstead.nm).toBeGreaterThan(15) // …or the assertion below would prove nothing new
  expect(v.course[0]).toEqual([lis.roadstead.lat, lis.roadstead.lon])
  const cad = snap.ports.find((p) => p.code === 'CAD')!
  expect(v.course[v.course.length - 1]).toEqual([cad.roadstead.lat, cad.roadstead.lon])
  const p = v.position!
  expect(p).not.toBeNull()
  expect(isNum(p.lat) && isNum(p.lon)).toBe(true)
  expect(p.leg_frac).toBeGreaterThanOrEqual(0)
  expect(p.leg_frac).toBeLessThanOrEqual(1)
  expect(p.seg_index).toBeGreaterThanOrEqual(0)
  expect(p.seg_index).toBeLessThan(v.course.length - 1)
})

// ── the dispatcher ─────────────────────────────────────────────────────────────────────────────

test('one catalogue builds both backends, and only one backend is ever in use', async () => {
  expect(backendKind()).toBe('local')

  // The SQL and the PostgREST call are derived from the same row — they cannot drift.
  expect(localSql('worldMarket')).toBe('select world.market($1::uuid) as result')
  expect(localSql('worldSnapshot')).toBe('select world.snapshot() as result')
  expect(localSql('cmdIssue')).toBe('select cmd.issue($1::uuid, $2::text, $3::int, $4::jsonb) as result')
  expect(namedArgs('cmdIssue', ['f', 'BUY salt 10'])).toEqual({
    p_fleet: 'f',
    p_text: 'BUY salt 10',
    p_expected_version: null,
    p_path: null,
  })
  expect(rpcLabel('worldLedger')).toBe('world.ledger(p_cursor, p_limit)')

  // The catalogue is the whole vocabulary. Server-only functions are deliberately not in it.
  // The COUNT is not the point — what a client may call is. The list is asserted by name so that
  // adding one is a deliberate edit here, and the server-only entry points below stay out.
  //
  // FOUNDING A HOUSE IS THE LINE WORTH BEING PRECISE ABOUT (0011). `public.new_house(uid, …)` takes
  // an arbitrary uid, so a client holding it could found a house on somebody else's account — it is
  // revoked from every client role, permanently, and stays out of this list. `cmd.found_house(name)`
  // takes NO uid and reads auth.uid() server-side, so the only house a caller can found is their
  // own. One of those belongs to a browser and the other never can; the difference is the argument.
  const names = Object.keys(RPCS)
  expect(names.sort()).toEqual(
    [
      'cmdCancel', 'cmdClear', 'cmdFoundHouse', 'cmdIssue', 'cmdPreview', 'cmdVerbSchema',
      // Pin moved deliberately 2026-09-11 with migration 0083 (a manifest is one order): the
      // manifest's dry run and its commit. Quay verbs like cmd.haggle - client-direct, no orders
      // row - and, like it, landed WITH the face that reads them (ManifestTray) rather than as a
      // door nobody opens. Neither takes a player id; both refuse a fleet that is not yours with
      // cmd.issue's own E_NO_SUCH_FLEET.
      'cmdPreviewBasket', 'cmdTradeBasket',
      // Pin moved deliberately 2026-09-14 with migration 0087 (a port asks for what it does not
      // sell): the request board — `world.contracts(p_port)`, a READ with no fleet and no player
      // id that also WINDS the board on that port (the read is the catch-up) — and the delivery's
      // two doors, `cmd.preview_fulfil` / `cmd.fulfil`, quay verbs like the basket's: client-direct,
      // no orders row, a fleet that is not yours refused with E_NO_SUCH_FLEET. Landed WITH the face
      // that reads them (PORT › Trade › Requests), never as a door nobody opens.
      'worldContracts', 'cmdPreviewFulfil', 'cmdFulfil',
      'worldBuyCapacity', 'worldFleets', 'worldLedger', 'worldMarket', 'worldSnapshot',
      // Pin moved deliberately 2026-09-13 with migration 0086 (crew are let go in port, and the
      // wage is one sum): `world.crew_cost(p_fleet, p_crew)` — a READ, no player id (a fleet
      // that is not yours is E_NOT_YOURS), what a crew of N costs per voyage-day at sea from the
      // SAME function voyage.settle charges. It lands WITH the face that reads it (the Inn's
      // caption), and the verb it pairs with — DISMISS — is a row of the grammar, not a door here.
      'worldCrewCost',
      // Pin moved deliberately 2026-10-26 with migration 0227 (owner row 211, who bought what): a city's
      // recent trades of one good, read by the one list both trays a city's good opens render.
      'worldCityGoodTrades',
      // Pin moved deliberately 2026-10-30 with migration 0278 (owner row 173): a city's giving by
      // month — a READ at the city's sixth tab, no player id, what a city serves about itself.
      // Lands WITH the face that reads it (CityHistory.tsx). The month clock (world.month_of /
      // world.month_start) and the book's writer (public.city_month_post) are server-only and are
      // NOT here — they live in the server-only list below.
      'worldCityHistory',
      // 0019's `worldTradeRoutes` was REMOVED 2026-09-02 with 0071. It ranked every port in reach
      // by what it would pay for what is on this quay — the same comparison as the nearby index,
      // and the same answer the owner asked the game to stop giving (DESIGN_V1 §13, decision 3:
      // does NEARBY's removal take `pays at` and `Where to sail`? "Yes"). The catalogue entry goes
      // with the screens that read it, and 0071 REVOKES the grant, so it is not left as a door
      // nobody opens — which is the defect the note two blocks down was written about.
      // 0013-0016. Each of the three cmd.* entries takes NO player id — identity is the JWT's,
      // the same property that makes cmd.found_house safe for a browser to hold. 0226 replaced
      // `worldPriceHistory` (one port, every good, twelve hours of one side) with `worldPriceSeries`
      // (one good at one city, both sides, by span) and added the press that keeps a city's price for
      // a good it does not sell.
      'worldPriceSeries', 'cmdWatchPrice', 'worldPlayer', 'worldOfficers', 'worldSkills',
      'cmdHireOfficer', 'cmdStudySkill',   // 0166 (K9): cmdPostOfficer retired with cmd.post_officer
      // Pin moved deliberately 2026-08-23 with migration 0022, `a_bargain_is_struck_on_the_quay`:
      // `world.haggle_state` (the read) and `cmd.haggle` (the verb). They land together because
      // they are ONE feature, and because 0022 GRANTS EXECUTE to `authenticated` on exactly the
      // entry points this catalogue names — 0018's sweep reads it BY NAME, so a grant with no row
      // here is a door nobody opens. That is precisely what 0022 shipped as until this pin moved:
      // a complete server mechanic with no client at all.
      // Neither takes a player id; both read `current_player_id()` and refuse a fleet that is not
      // yours, which is the same property that makes `cmd.found_house` safe for a browser to hold.
      'worldHaggleState', 'cmdHaggle',
      // Pin moved deliberately 2026-09-02 with 0068, `a_fitting_is_made_not_found`:
      // `world.workstation(p_port, p_fleet)`. It is a READ and takes no player id — what a player
      // owns comes from `current_player_id()`, so naming somebody else's port tells you what the
      // city can make and nothing about their stock. The fleet argument is optional and only
      // decides whether the recipe lines say what is aboard.
      //
      // It lands in the SAME commit as the face that reads it, which is 0022's lesson written
      // down: a complete server mechanic with no client at all is a door nobody opens.
      'worldWorkstation',
      'worldYardSources',
      // Pin moved deliberately 2026-11-22 with migration 0465 (content plan slice C, "the yard takes an order"): world.hull_quote(port,
      // class) - a READ, no player id: the price and the wait of an order, {on: false} dark - and its two doors cmd.order_hull(port,
      // class) and cmd.launch_hull(fleet, name), neither taking a player id. Dark the order door refuses E_NOT_IN_USE. Landed WITH the
      // Yard's Order and Launch (live/PortYard.tsx).
      'worldHullQuote', 'cmdOrderHull', 'cmdLaunchHull',
      // Pin moved deliberately 2026-12-07 with migration 0556 (owner row 403, "Growth = Fast start"): world.starter_fleet(port) - a READ,
      // no player id: the starter fleet's offer to the caller at that harbour, {on: false} dark - and its one door
      // cmd.buy_starter_fleet(port), which takes no player id and no name. Dark the door refuses E_NOT_IN_USE. Landed WITH the faces
      // (live/StarterFleet.tsx on the Yard and on HQ's desk).
      'worldStarterFleet', 'cmdBuyStarterFleet',
      // 0070 — world.warehouse(p_port, p_fleet). A READ, no player id: what is ashore comes from
      // current_player_id(), so naming another house's port tells you the shed's SIZE and nothing
      // about what is in it. Lands with the face that reads it.
      'worldWarehouse',
      // Pin moved deliberately 2026-10-30 with migration 0281 (the City page's Forge): the goods
      // forge's read and its one verb. Both land WITH the face that reads them (PortForge.tsx).
      // `world.goods_forge(p_port)` is a READ with no player id (what YOU keep comes from
      // current_player_id()); `cmd.forge_good(p_port, p_product, p_qty)` is fleet-gated like
      // cmd.invest — no player id, no money moves, refused E_NOT_DOCKED with no fleet lying there.
      // The ITEM forge docs/CORP_STORAGE_FORGE.md plans (world.forge / cmd.forge) is not this.
      'worldGoodsForge', 'cmdForgeGood',
      // Pin moved deliberately 2026-10-31 with migration 0288 (the Market face's Request, the
      // owner's own instruction: *"Request i press, a page shows up … merchants will come and sell
      // it to you if the price is reasonable"* · *"should only be done in your home country- home
      // city"*): `world.requests(p_port)` — a READ of the caller's own open requests there, plus
      // whether that port is her home city — and its two verbs `cmd.request_place(p_port, p_good,
      // p_qty, p_price)` / `cmd.request_cancel(p_request)`. All three land WITH the face that reads
      // them (the City's Market › Requests), take no player id (identity is the JWT's), and the
      // place verb refuses E_NOT_HOME away from the home city ON THE SERVER — hiding the door is
      // not the enforcement. Registry: 81 → 84 entry points.
      'worldRequests', 'cmdRequestPlace', 'cmdRequestCancel',
      // 0072 — world.building_yard(p_port). A READ, no player id and no FLEET: a hull is built out
      // of the CITY, so what she is carrying is not part of the question. What YOU keep here comes
      // from current_player_id().
      'worldBuildingYard',
      // 0073 — world.inn(p_port). A READ with no fleet and NO DAY argument: the day is the world's
      // own, because an inn that took one could be asked about tomorrow, and looking ahead is the
      // same defect as re-rolling. What YOU already keep comes from current_player_id().
      'worldInn',
      // Pin moved deliberately 2026-08-23 with 0025 (the table of captains) and 0026 (the fair at
      // the quay). Both are READS and neither takes a player id.
      //
      // `world.standings(p_limit)` bounds how many LINES come back and cannot widen one: what a
      // board row may carry is settled on the server, and `public.standings` carries RLS with no
      // policy and no grant to any client role — a house's purse and the harbour her fleet lies in
      // are physically unreachable through it, which is 0025's own break-test.
      //
      // `world.buffs(p_port)` is the one on this list with a SIDE EFFECT, and it is deliberate:
      // reading it winds the fair calendar where pg_cron is absent (0009's catch-up idiom). It is
      // not the only winder any more — 0028 put the same call in `world.fleets()` so a fair happens
      // because the game is played rather than because one tab was opened — but it is still a
      // writer reached through a read, and that is worth knowing before anyone "optimises" it.
      'worldStandings', 'worldBuffs',
      // Pin moved deliberately 2026-11-22 with migration 0467 (the houses' board): world.houses_week()
      // - a READ, no argument, no player id: the merchant houses ranked by this week's profit, test
      // companies off, {on: false} dark behind houses_board_enabled. Landed WITH the face that reads
      // it (src/features/rank/WeekBoard.tsx).
      'worldHousesWeek',
      // The book of standing orders (0034: `worldProvisionPresets` and its three verbs) LEFT this list
      // deliberately 2026-10-25 with migration 0225 (owner row 203): supplies are bought by every SAIL
      // through public.supply_need, the verbs are revoked and out of the registry, and FLEETS has no
      // keep control. A door with no screen behind it is a door nobody opens.
      // Pin moved deliberately 2026-08-23 with migration 0037 (she answers her helm at sea):
      // `cmd.divert` — change a SAILING fleet's destination NOW. Not a verb: it acts on the
      // queue and the voyage like cancel_at and clear, which is why it is an entry point and not
      // a row in the grammar. It takes no player id; the server reads current_player_id() and
      // refuses a fleet that is not yours. The onward passage it queues goes through cmd.issue
      // (the one parser) and is gated at the turn node by voyage.sail_refusal (the one refusal
      // authority), so this entry point carries no second grammar and no second legality path.
      'cmdDivert',
      // Pin moved deliberately 2026-08-24 with migrations 0038-0039 (the free sea): the raster
      // the client's pathfinder proposes over — the SAME row the server verifies every course
      // against — and one place's sailed distances to everywhere (the SAIL picker's figures).
      // Both are reads; neither takes a player id. In the same change, cmd.issue and cmd.preview
      // gained `p_path` (the PROPOSED course — verified and measured server-side, so it can make
      // nothing legal, only findable), cmd.divert gained a dest_point and a course, and
      // world.trade_routes' third argument became a sailed radius in nm.
      'worldSeaRaster', 'worldReach',
      // Pin moved deliberately 2026-09-30 with migration 0092 (a route is a standing order that
      // sails): the company's routes — one read and four verbs, landed WITH the face that reads
      // them (COMMAND's RouteFold). None takes a player id; assign with a null fleet takes a route
      // off its fleet, so that is not a sixth entry point. The refill, the enqueuer and the renderer
      // are server-only and are not here.
      'worldStandingRoutes', 'cmdStandingRouteSave', 'cmdStandingRouteDelete', 'cmdStandingRouteAssign',
      'cmdStandingRoutePause',
      // Pin moved deliberately 2026-10-08 with migration 0099 (merchant companies, owner rows
      // 109-111, docs/NPC_TRADERS.md §7): where the merchants are, and one merchant fleet's card.
      // Both READS, no player id, dark until the owner's switch; neither answers for a player's
      // fleet. Landed WITH the faces that read them (the chart's merchant hulls, the merchant sheet,
      // PORT's "Merchants in port"). The founding, planning and upkeep cores are server-only and
      // are not here.
      // Pin moved deliberately 2026-10-14 with migration 0118: `world.sea_roster(p_since)` replaces the
      // window read — the whole roster once, then what moved. sea_traffic stays on the server for
      // older builds and leaves this catalogue.
      'worldSeaRoster', 'worldNpcFleetCard',
      // Pin moved deliberately with migration 0310: one cargo ship's card, a read at a tap (src/live/CargoSheet.tsx).
      'worldCargoShipCard',
      // Pin moved deliberately with migration 0331: one navy ship's card, a read at a tap (src/live/NavySheet.tsx).
      'worldNavyShipCard',
      // Pin moved deliberately with migration 0339 (docs/WORLD_POWERS.md §7.3): one pirate ship's card, a read at a tap (src/live/PirateSheet.tsx). Landed WITH the face that reads it.
      'worldPirateShipCard',
      // Pin moved deliberately 2026-11-22 with migration 0471: THE NAMED PIRATES and their bounties. A read; no arguments, no player id;
      // dark {on: false}. Landed WITH the faces (src/features/rank/BountyBoard.tsx, the pirate sheet, the fight and arrival cards).
      'worldPirateBounties',
      // Pin moved deliberately 2026-11-23 with migration 0476 (first voyages): world.first_voyages() - no argument, no player id; dark
      // {on: false}; lit a read that pays a starter step met, once (its row the guard). Landed WITH the face (FirstVoyageLine.tsx).
      'worldFirstVoyages',
      // Pin moved deliberately 2026-11-23 with migration 0477 (early sighting): world.early_sighting() - no argument, no player id; dark
      // {on: false}; lit her row's state and its report. A read. Landed WITH the faces (IfAttacked.tsx on the Buy & sell sheet, the arrival card).
      'worldEarlySighting',
      // Pin moved deliberately 2026-11-23 with migration 0478 (the logbook): world.logbook() - no argument, no player id; dark
      // {on: false}; lit her firsts. A read. Landed WITH the faces (the Logbook page and You's door, the arrival card's lines).
      'worldLogbook',
      // Pin moved deliberately 2026-11-25 with migration 0526 (the fog): world.chart() - no argument, no player id; dark {on: false};
      // lit her sight, her charted squares and her logbook's harbours. A read. Landed WITH the faces (the map and the Trade map).
      'worldChart',
      // Pin moved deliberately 2026-11-23 with migration 0479 (goods mastery): world.goods_mastery() - no argument, no player id; dark
      // {on: false}; lit her ladder per good and her specialty. A read. Landed WITH the faces (the logbook's Goods rings, You's plate,
      // the gold names, the arrival card's level chip and the level-up toast).
      'worldGoodsMastery',
      // Pin moved deliberately 2026-11-23 with migration 0481 (standing fleet jobs): world.away_report() - no argument, no player id; dark
      // {on: false}; lit her fleets' jobs and what each did since she last read it. A read. And its three doors, none taking a player id:
      // cmd.set_fleet_job(fleet, kind, params), cmd.clear_fleet_job(fleet), cmd.fleet_jobs_seen(); a fleet not hers refused; dark
      // E_NOT_IN_USE. Landed WITH the faces (HQ's away card, each fleet row's job and a trade card's Repeat).
      'worldAwayReport', 'cmdSetFleetJob', 'cmdClearFleetJob', 'cmdFleetJobsSeen',
      // Pin moved deliberately 2026-12-07 with migration 0567 (what needs her is read once; owner row 406, Leg 5): world.needs_me() - no
      // argument, no player id; one item for each thing she can act on now. A READ. Asked by live/useNeeds.ts for the tab badges and the
      // While away card.
      'worldNeedsMe',
      // Pin moved deliberately 2026-12-11 with migration 0571 (the guided first week; owner rows 412 s5 / 413 R1b): world.quests() - no
      // argument, no player id; each step's done read from what she did. A READ. And cmd.hide_quests(hidden), her one flag. Asked by
      // live/useQuests.ts for the quest bar and the Menu's Quests press.
      'worldQuests', 'cmdHideQuests',
      // Pin moved deliberately 2026-12-14 with migration 0577 (a player reports a problem): cmd.report_problem(text, name, email), no player id;
      // signed in or out (the one door anon may execute). Asked by live/ReportProblem.tsx (Account, and the sign-in screen).
      'cmdReportProblem',
      // Pin moved deliberately 2026-12-08 with migration 0569 (a new company sails with her first cargo): world.first_cargo() - no argument,
      // no player id; dark {on: false}; lit the caller's own record of the good bought for her at the founding. A READ. Asked once by
      // Trade (live/useFirstCargo.ts) to open on that good's best sale.
      'worldFirstCargo',
      // Pin moved deliberately 2026-12-11 with migration 0572 (the price list turns once a week; owner row 411): world.week_prices() - no
      // argument, no player id; the week, the next turn, her ledger by fleet this week and last; lit the list standing. A READ. The My route card.
      // and world.port_prices(port) - a harbour's id, no player id; dark {on: false}; one city's prices she knows. A READ (the card's Buy / Sell).
      'worldWeekPrices', 'worldPortPrices',
      // Pin moved deliberately 2026-12-21 with migration 0589 (a city pays less the more it is sold; the owner's launch decision 1):
      // world.sale_totals(fleet, sales) - her fleet's id and her plan's sales, no player id; dark {on: false}; what each planned sale pays
      // by the server's one rule. A READ: the Send tray's Planned (live/useWeek.ts useSaleTotals).
      'worldSaleTotals',
      // Pin moved deliberately 2026-12-27 with migration 0603 (a planned route goes on): world.plan_buys(fleet, plan) - her fleet's id and
      // her plan's steps, no player id; what each planned buy will really take (the most that fits, why fewer, the lot's own cost).
      // A READ: the Send tray (live/useWeek.ts usePlanBuys).
      'worldPlanBuys',
      // Pin moved deliberately 2026-12-28 with migration 0609 (an honest idle): cmd.move_stored(fleet, text, version) - a STORE or TAKE
      // order's text run AT ONCE for a fleet of hers, no player id (through cmd.issue it was queued behind a standing job's orders).
      // Called by the Cargo tab (live/GoodPanel.tsx). And world.away_done(since, until) - no player id; what her fleets did in a
      // window she names. A READ: the While away card's Done lines and its records (live/useAwayReport.ts useAwayDone).
      'cmdMoveStored', 'worldAwayDone',
      // Pin moved deliberately 2026-12-28 with migration 0612 (extra supplies go ashore): cmd.land_stores(fleet, dry) - no player id; the
      // stores a fleet of hers in port holds over the days she needs go ashore, for nothing; dry answers the lines and moves nothing.
      // Called by Make ready's bill (live/MakeReady.tsx).
      'cmdLandStores', 'cmdPreviewLandStores',
      // Pin moved deliberately 2026-12-28 with migration 0613 (a wreck is dived): world.wrecks() - no argument, no player id; dark
      // {on: false}; the wrecks of her voyages under way. A READ. And its two doors, no player id (a wreck not hers refused E_NO_WRECK):
      // cmd.wreck_dive(wreck, n) and cmd.wreck_take(wreck). Called by her fleet's row at sea (live/WreckAhead.tsx).
      'worldWrecks', 'cmdWreckDive', 'cmdWreckTake',
      // Pin moved deliberately 2026-12-14 with migration 0576 (the week tells its news; owner row 413 R2): world.week_news() - no argument, no
      // player id; the weekly turn's WEEK_PRICE lines (at most two) in the news shape, dark {on: false, items: []}. A READ. HQ's My route and Trade.
      'worldWeekNews',
      // and world.company_rate() (0493's, granted to the client by 0572) - no argument, no player id; her rate with its lines, null signed out.
      // A READ: HQ's hero, asked alone now that Best move is gone.
      'worldCompanyRate',
      // Pin moved deliberately 2026-12-04 with migration 0544 (a job starts when pressed): cmd.start_fleet_job(fleet), no player id; a fleet not hers
      // refused; dark E_NOT_IN_USE. Called by the press that set the job (src/live/useAwayReport.ts).
      'cmdStartFleetJob',
      // Pin moved deliberately 2026-12-07 with migration 0548 (stored goods are sold at their city's market; owner row 401):
      // cmd.sell_stored(port, good, qty, dry), no player id (her own Storage); dry runs and rolls back. Called by HQ's Storage tray.
      'cmdSellStored', 'cmdPreviewSellStored',
      // Pin moved deliberately 2026-12-07 with migration 0562 (cargo is read once, and moves between two fleets in one port; owner row 406,
      // Leg 2): world.cargo() - no argument, no player id; her holds and Storages with their worth. A read. cmd.move_cargo(from, to, good,
      // qty) - no player id; both fleets hers, alongside in one port. The server lands first: the Cargo tab hooks them up after Leg 0.
      'worldCargo', 'cmdMoveCargo',
      // 0564 (owner row 406, Leg 1): the basket whose every line answers on its own, and its dry run (the same door, p_dry).
      // A quay verb like the basket's: no player id, a fleet that is not yours refused E_NO_SUCH_FLEET. The server half lands first;
      // Trade's two faces (Sell on the hold, the Buy basket) read them next.
      'cmdTradeEach', 'cmdPreviewTradeEach',
      // 0566 (owner row 406, Leg 4): one press makes her ready (crew, supplies, repair for one fleet or every fleet of hers in port;
      // no player id, a fleet not hers refused E_NO_SUCH_FLEET), its dry run (the same door, p_dry), and the danger of a trip she is
      // about to send (world.course_risk(codes), a READ). Landed WITH the faces that call them (src/live/MakeReady.tsx, the Send sheet).
      'cmdMakeReady', 'cmdPreviewMakeReady', 'worldCourseRisk',
      // Pin moved deliberately 2026-12-08 with migration 0568 (a city's Storage comes home at one press; owner row 408): cmd.bring_home(port,
      // fleet) - no player id; fleet null = her nearest free fleet. Dark behind bring_home_enabled. The Cargo tab's press is its own PR.
      'cmdBringHome',
      // Pin moved deliberately 2026-11-24 with migration 0496 (the workers and their actions): world.workers() - no argument, no player
      // id; her fleets and land party, each with her action in the one shape. world.actions(worker) - a row's id; only what the doors
      // would take, priced by the server's own quotes. Both READS. The server lands first: the HQ worker list (H1) hooks them up after.
      'worldWorkers', 'worldActions',
      // Pin moved deliberately 2026-11-25 with migration 0519 (rounds): world.rounds(fleet) - a fleet of hers or none, no player id; dark {on: false};
      // her runs and the works with what a round costs, never odds. A read. Its two doors, none taking a player id: cmd.round_send(fleet, work,
      // stop), cmd.round_home(fleet); a fleet not hers refused; dark E_NOT_IN_USE. The server lands first.
      'worldRounds', 'cmdRoundSend', 'cmdRoundHome',
      // Pin moved deliberately 2026-11-25 with migration 0535: world.round_quote(fleet, work, base, stop) - a read; her own fleet alone; dark {on: false}.
      'worldRoundQuote',
      // Pin moved deliberately 2026-11-25 with migration 0524 (artifacts): cmd.artifact_report(fleet) - no player id; a fleet not hers refused; dark
      // E_NOT_IN_USE; docked in her country's capital alone.
      'cmdArtifactReport',
      // Pin moved deliberately 2026-11-23 with migration 0483 (courier contracts): world.courier_contracts() - no argument, no player id;
      // dark {on: false}; lit her posted and carried contracts. A read. And its five doors, none taking a player id: cmd.take_contract(fleet,
      // contract, version) (HQ's card, one press), cmd.deliver_contract(contract), cmd.fail_contract(contract), cmd.post_contract(from, to,
      // good, qty, reward, collateral, hours) ("Post a contract"), cmd.cancel_contract(contract); dark E_NOT_IN_USE. Landed WITH the faces
      // (HQ's contract cards, the Requests face's door and her contracts' rows).
      'worldCourierContracts', 'cmdTakeContract', 'cmdDeliverContract', 'cmdFailContract', 'cmdPostContract', 'cmdCancelContract',
      // Pin moved deliberately 2026-11-23 with migration 0484 (the country race): world.nation_race() - no argument, no player id; dark
      // {on: false}; lit this week's countries and contested cities, her points, place and title. A read. Landed WITH the faces (HQ's race
      // strip and Influence chips, the map's Race layer).
      'worldNationRace',
      // Pin moved deliberately 2026-11-23 with migration 0485 (a fleet that grows to five ships): world.ship_roles() - no argument, no
      // player id; dark {on: false}; lit her hulls' roles, slots, the pick and the ladder. A read. And its door, no player id:
      // cmd.set_ship_role(ship, role); a hull not hers refused; dark E_NOT_IN_USE. Landed WITH the faces (HQ's fleet rows' role chips, the
      // board's role card and the yard card's next role, the goal card's ladder).
      'worldShipRoles', 'cmdSetShipRole',
      // Pin moved deliberately 2026-11-23 with migration 0486 (choices at sea): world.sea_choices() - no argument, no player id; dark
      // {on: false}; lit her open and lately settled choices. A read. And its door, no player id: cmd.sea_choose(choice, option); a choice
      // not hers refused; dark E_NOT_IN_USE. Landed WITH the faces (HQ's decision card, While away's lines, the arrival card's line).
      'worldSeaChoices', 'cmdSeaChoose',
      // Pin moved deliberately 2026-12-07 with migration 0554 (owner row 402: sea choices answered before she sails): world.sea_orders(fleet,
      // cargo, to: 0597, the code of the harbour she sails for) - her own fleet, no player id; dark {on: false}; lit her standing answer with the options' coin. A read.
      // And its door, no player id: cmd.sea_order(fleet, kind, option); a fleet not hers refused; dark E_NOT_IN_USE. Landed WITH the face
      // (0597: src/live/StormOrder.tsx on the Send tray and the Buy & sell sheet).
      'worldSeaOrders', 'cmdSeaOrder',
      // Pin moved deliberately 2026-12-07 with migration 0561 (owner row 405: the Report is a voyage log): world.report_log(before, limit) -
      // no player id (the company is the caller's); her fleets' last stops, newest first, bundled by stop. A read. Landed WITH the face
      // (src/features/command/report/Report.tsx, HQ's Report).
      'worldReportLog',
      // Pin moved deliberately with migration 0327 (docs/WORLD_POWERS.md §4.2): A FLEET ATTACKS A CARGO SHIP, and its dry run. No player id; dark (E_NOT_IN_USE) until
      // attack_enabled. Landed WITH the face (src/live/AttackSection.tsx).
      'cmdAttack', 'cmdPreviewAttack',
      // 0353: a fleet's standing order when raiders close, and the read beside its picker
      'cmdRaidOrder', 'worldRaidRead',
      // Pin moved deliberately 2026-11-12 with migration 0356 (docs/REPUTATION.md section 5, R4): THE CALLER'S LEVEL CROSSINGS PAID, cmd.level_up().
      // No argument and no player id. Asked by the shell alone (src/live/worldStore.ts), once, when a served level stands above its served mark.
      'cmdLevelUp',
      // Pin moved deliberately with migration 0357 (docs/COMBAT_LOG.md 3.3, 3.4): a battle fought round by round: her stance, and the read the battle card polls. No player id; dark
      // (E_NOT_IN_USE, {on: false}) until attack_enabled. Landed WITH the face (src/live/BattleCard.tsx).
      'cmdBattleStance', 'worldBattle',
      // Pin moved deliberately 2026-11-13 with migration 0364 (owner row 321): every battle being fought, for the map's red rings, and any battle's log for a watcher. Reads, no
      // player id; dark ({on: false}) until attack_enabled. Landed WITH the faces (src/chart/FightRingsLayer.tsx, src/live/FightSheet.tsx).
      'worldFights', 'worldFight',
      // Pin moved deliberately 2026-11-15 with migration 0435 (docs/design/tick-combat.md 9.2): a battle fought tick by tick: its timeline for the battle screen (a read, any
      // signed-in player) and the close at its end (a nudge any reader may send; battle_resolve under the battle's lock decides). No player id.
      'worldBattleTicks', 'cmdBattleEnd',
      // Pin moved deliberately 2026-11-15 with migration 0436 (docs/design/tick-combat.md 8): JOINING A BATTLE is a choice, cmd.battle_join(battle, fleet, side).
      // No player id; a fleet not yours is E_NOT_YOUR_FLEET, a side against a player E_HUMAN_TARGET. Landed WITH the face that presses it (src/live/battle/JoinBar.tsx).
      'cmdBattleJoin',
      // Pin moved deliberately 2026-11-15 with migration 0439 (docs/design/tick-combat.md 9.2): THE ACTION BAR, cmd.battle_act(battle, fleet, code, tick). No player id;
      // a fleet not hers or not in the battle is E_NOT_YOUR_BATTLE, and an act adds no side (no PvP). Landed WITH the face that presses it (src/live/battle/BattleScreen.tsx).
      'cmdBattleAct',
      // Pin moved deliberately 2026-10-11 with migration 0104 (owner row 121, docs/NPC_FLEET_SCALE.md
      // §1 slice E): ONE HARBOUR'S MERCHANTS — which merchant companies this quay concerns and what
      // each one is DOING there. A READ, no player id, dark until the owner's switch, and a player's
      // fleet is never a row. It is read at a TAP (a city opened), never on the shell's beat, which
      // is the whole argument for it being its own entry point instead of a wider sea_traffic.
      // Landed WITH the face that reads it (PORT's "Merchants" section).
      'worldPortMerchants',
      // Pin moved deliberately 2026-10-11 with migration 0106 (owner row 115,
      // docs/NPC_FLEET_SCALE.md §1 slice F): EVERY LANE THE WORLD SAILS — her standing routes and
      // the merchants', with the distance and the earnings to rank them by. A READ that composes no
      // order: the server serves every figure and the ROUTES screen sorts, because a sort is a view
      // the player changes three times in ten seconds. Never another captain's route (DESIGN §E.5).
      // Landed WITH the face that reads it (the ROUTES tab in the Cabin group).
      'worldRouteBoard',
      // Pin moved deliberately 2026-10-15 with migration 0121 (owner: *"click on laps, so far, a lap
      // and so on which tells me what the ship has bought and sold, where it sold"*): ONE FLEET'S
      // TRADING — her newest seven laps stop by stop, the lap under way, the last real day. A READ at
      // a tap, a merchant's (switch on) or the caller's own fleet; anything else refuses E_NOT_FOUND
      // as the card does. Landed WITH the face that reads it (TradeHistoryPanel).
      'worldFleetTrades',
      // Pin moved deliberately 2026-10-15 with migrations 0122/0123 (owner: *"a building called town
      // hall, where you click and can invest, and see who or what npcs invested"*): THE TOWN HALL —
      // the read (purse, works, investors, your holdings) and the buy with its dry run. Neither verb
      // takes a fleet or a player id: the caller's company buys, docked at that harbour only
      // (E_NOT_DOCKED). Landed WITH the face that reads them (CityTownHall).
      'worldTownHall', 'cmdPreviewInvest', 'cmdInvest',
      // Pin moved deliberately 2026-10-16 with migration 0131 (docs/SHIPS_AND_SKILLS.md §5, step S9):
      // THE SKILLS SCREEN — enrol where a skill is taught (the fleet names where you are) and set the
      // whole training queue. Neither takes a player id; the queue is validated whole by the one rule
      // world.skills answers from. Landed WITH the face that reads them (PORT › Academy → Skills).
      'cmdSkillEnroll', 'cmdSkillQueueSet',
      // Pin moved deliberately 2026-10-17 with migration 0143 (docs/INFLUENCE.md I1, owner: "country
      // region influences and all like uncharted [waters]"): EVERY HARBOUR'S FLAG (the read the city
      // title line and the map print) and a company's CHANGE OF COUNTRY (once every seven days; it
      // takes no player id — the caller's company changes). Landed WITH the faces that read them
      // (CityFlag, Profile → Country).
      'worldAllegiance', 'cmdChangeCountry',
      // Pin moved deliberately 2026-10-17 with migration 0144 (docs/INFLUENCE.md I2): DONATE — a gift
      // to a city, counted as influence for the giver's country, and its dry run. No player id; docked
      // there only (E_NOT_DOCKED); dark until the race is lit. Landed WITH the face (TownHallInfluence).
      'cmdDonate', 'cmdPreviewDonate',
      // Pin moved deliberately 2026-11-06 with migration 0319 (docs/WORLD_POWERS.md §2.1): A FINE paid at a capital, docked there. No
      // player id; dark (E_NOT_IN_USE) until regard is lit. Landed WITH the face (src/live/FineRow.tsx).
      'cmdPayFine',
      // Pin moved deliberately 2026-10-17 with migration 0147 (docs/INFLUENCE.md I5): THE MAYOR sets the
      // city's profit tax, 0–20 %, once a day; no player id — the caller must be the city's mayor.
      'cmdSetTax',
      // Pin moved deliberately 2026-10-17 with migration 0148 (docs/INFLUENCE.md I6): Rank's COUNTRIES
      // board — every country's cities and its biggest givers. A read; no player id.
      'worldNationStandings',
      // Pin moved deliberately 2026-11-22 with migration 0469: THE WORLD EVENTS (a famine, a festival, a blockade) running or announced. A read; no
      // arguments, no player id; dark {on: false}. Landed WITH the faces (src/live/WorldEventLine.tsx: Trade and the quay; the map's rings).
      'worldWorldEvents',
      // Pin moved deliberately 2026-10-17 with migration 0152 (owner default: "a fleet that cannot
      // sail because its hulls are at 0 can be TOWED to the nearest harbour with a shipyard"): THE
      // TOW and its dry run. Both take the fleet (the caller's own, E_NO_SUCH_FLEET otherwise) and no
      // player id; the tow takes the version (E_STALE). Not a line of the grammar — a wreck cannot
      // run its queue. Landed WITH the face that reads them (src/live/TowNote.tsx, PORT and the city panel).
      'cmdPreviewTow', 'cmdTow',
      // Pin moved deliberately 2026-11-06 with migration 0321 (docs/FLEETS_AND_SLOTS.md section 2.4): A SHIP CHANGES FLEETS, and what the fleet
      // page may offer. No player id; dark (E_NOT_IN_USE, {on: false}) until fleet_room_bite. Landed WITH the face (src/features/fleets/MoveShip.tsx).
      'worldShipMoves', 'cmdMoveShip',
      // Pin moved deliberately 2026-11-11 with migration 0354 (docs/FLEETS_AND_SLOTS.md F3 + F4): THE ROOM a company has and how more opens (a read, no arguments), ONE STEP OF ROOM
      // bought with gold (FLEET or SHIP; dark, E_NOT_IN_USE, until fleet_room_bite), and A FLEET RENAMED (the caller's own, E_NO_SUCH_FLEET otherwise). None takes a player id.
      // Landed WITH the faces (src/features/fleets/FleetRoom.tsx, RenameFleet.tsx).
      'worldHouseRoom', 'cmdBuyRoom', 'cmdRenameFleet',
      // Pin moved deliberately 2026-11-25 with migration 0503 (the owner's specification, docs/design/owner-spec-plan-2026-11-25.md A1): A COMPANY TAKES A NEW NAME. The name
      // alone, no player id: the caller's own company (E_NO_HOUSE otherwise). Landed WITH the face (src/features/profile/RenameCompany.tsx).
      'cmdRenameCompany',
      // Pin moved deliberately 2026-11-25 with migration 0509 (docs/dev-log/2026-11-25-restart-company.md): THE CALLER'S COMPANY IS CLOSED AND A NEW ONE FOUNDED. Her name typed, a
      // name, a country; no player id. Dark (E_NOT_IN_USE) until restart_enabled. Landed WITH the face (src/features/profile/RestartCompany.tsx).
      'cmdRestartCompany',
      // Pin moved deliberately 2026-11-30 with the desktop review (row 391): 0512's open-HQ read and door, live since batch 3 and called by no face
      // until now. `world.hq_open(p_port)` reads what the next HQ asks there for the caller; `cmd.open_hq(p_port)` opens it. Neither takes a player id.
      'worldHqOpen', 'cmdOpenHq',
      // Pin moved deliberately 2026-12-21 with migration 0591 (docs/dev-log/2026-12-21-a-company-opens-the-next-square.md; plan R3): A COMPANY OPENS THE NEXT MAP SQUARE FOR COINS.
      // `world.my_squares()` reads her own chart (no arguments), `world.square_offer(p_square)` what one square holds and costs her, `cmd.open_square(p_square)` opens it. None takes a
      // player id. Landed WITH the face (src/features/map/SquareTray.tsx).
      'worldMySquares', 'worldSquareOffer', 'cmdOpenSquare',
      // Pin moved deliberately 2026-11-13 with migration 0367 (docs/ARMADA.md; owner row 323): AN ARMADA, two to six of the caller's fleets as one: the read (no arguments), and the
      // doors to form (her fleet ids and a name), disband, send on one order to a port, and that order's dry run (the real order, run and thrown away). None takes a player id:
      // each acts on the caller's own (E_NO_SUCH_FLEET, E_NO_SUCH_ARMADA otherwise). Landed WITH the faces (src/features/fleets/Armadas.tsx, src/features/map/SendArmadaRow.tsx).
      'worldArmadas', 'cmdArmadaForm', 'cmdArmadaDisband', 'cmdArmadaSail', 'cmdPreviewArmadaSail',
      // Pin moved deliberately 2026-11-06 with migration 0325: THE LEVELS PAGE's one read, world.levels(). A READ, no arguments, no player id. Landed WITH the face (src/features/command/levels/Levels.tsx).
      'worldLevels',
      // Pin moved deliberately 2026-10-18 with migration 0157 (docs/SKILLS_AND_CAPTAINS.md K5): SEAT A
      // CAPTAIN in a cabin, move her, or put her ashore. Takes the officer code, a ship (the caller's
      // own, E_NOT_YOUR_SHIP otherwise) and a seat; no player id. Only in port (E_NOT_IN_PORT). Landed
      // WITH the face that presses it (src/live/ShipCabins.tsx, the ship panel's Cabins).
      'cmdSeatCaptain',
      // Pin moved deliberately 2026-10-18 with migration 0160 (K6): YOUR CAPTAINS (a read; no player id)
      // and choosing the traits one uses (the officer code and her traits; no player id; only ashore or in
      // port). Landed WITH the face that reads and presses them (src/live/YourCaptains.tsx, FLEETS).
      'worldCaptains', 'cmdCaptainTraitsSet',
      // Pin moved deliberately 2026-11-07 with migration 0337 (docs/WORLD_POWERS.md 2.4, W3): A CAPTAIN'S SHEET, world.captain_stats(code). A READ; the officer code, no player id; null when the caller keeps no such
      // captain. Landed WITH the lines that print it (src/live/YourCaptains.tsx).
      'worldCaptainStats',
      // Pin moved deliberately 2026-10-18 with migration 0162 (K8): PROMOTE a captain (the officer code; no
      // player id; her ship docked, her level, the items in storage there). Landed WITH its button
      // (src/live/YourCaptains.tsx).
      'cmdPromoteCaptain',
      // Pin moved deliberately 2026-11-12 with migration 0355 (docs/REPUTATION.md R2, owner row 317): A CAPTAIN'S SKILLS, world.captain_skills(code), a READ (the officer
      // code, no player id; null when the caller keeps no such captain), and THE STEP, cmd.captain_skill_up(code, skill): one step of one skill bought with Reputation
      // (no player id; only ashore or in port; refused by the same reading the read prints). Landed WITH the rows that print and press them (src/live/CaptainSkills.tsx).
      'worldCaptainSkills', 'cmdCaptainSkillUp',
      // Pin moved deliberately 2026-11-25 with migration 0528 (dark): A CAPTAIN LEADS A LAND PARTY, cmd.captain_land(code, party). Her own captain only (no player id).
      'cmdCaptainLand',
      // Pin moved deliberately 2026-11-25 with migration 0529 (dark): the next captain place, and a captain let go (no player id).
      'cmdCaptainPlace', 'cmdCaptainDismiss',
      // Pin moved deliberately 2026-11-25 with migration 0533 (dark): a captain's upgrade for HONOR BADGES (no player id).
      'cmdCaptainUpgrade',
      // Pin moved deliberately 2026-11-25 with migration 0534 (dark): the land expeditions, a read and a door (her own captain; no player id).
      'worldLandExpedition', 'cmdLandExpedition',
      // Pin moved deliberately 2026-10-18 with migration 0163 (docs/SHIPS_AND_SKILLS.md S16): AUGMENT A
      // FITTING with a perk the player chooses, paid in kits. Takes a ship (the caller's own,
      // E_NOT_YOUR_SHIP otherwise), the item, the perk and the rank; no player id. Only docked at a level 3
      // workshop. Landed WITH the face that presses it (src/live/ShipAugments.tsx, the ship panel's Perks).
      'cmdAugmentFitting',
      // Pin moved deliberately 2026-10-18 with migrations 0170 / 0171 (docs/COMMAND_DESK.md, D1–D3): THE
      // DESK's three reads — a good's estimate at one city, one good at every city for your fleet, and
      // every good once. All READS, no player id (the board refuses a fleet that is not yours
      // E_NOT_YOURS). Landed WITH the face that reads them (features/command/markets).
      'worldPriceOutlook', 'worldGoodBoard',
      // (world.watchlist's wrapper, the third, had no caller from the day it landed; it was deleted 2026-12-07 with the Prices table,
      // owner row 406 Leg 3: the pin is `world.pins` / `cmd.pin_good`)
      // Pin moved deliberately 2026-12-07 with migration 0563 (owner row 406, the convenience plan's Leg 3 "Prices"): world.good_prices(good,
      // fleet, sort) - her own fleet or none, no player id; dark {on: false}; lit one good across the cities she knows a price of (live in
      // her light, else the last a fleet of hers saw). A read. world.pins() - no argument; her pinned goods. And the pin's door, no player
      // id: cmd.pin_good(good, on); dark E_NOT_IN_USE. Landed BEFORE the faces (the server part of Leg 3; the Prices table, the pin on Trade
      // and the Map's colours are the next PR of the same leg).
      'worldGoodPrices', 'worldPins', 'cmdPinGood',
      // Pin moved deliberately 2026-11-11 with migration 0348 (owner row 307): THE BEST SALE OF EVERY GOOD A CITY SELLS,
      // world.best_sales(fleet, port) — a READ built from world.good_board's own sell rows; no player id (a fleet that is not
      // yours: E_NOT_YOURS). Landed WITH the line that prints it (features/command/buysell/TradeBoard.tsx).
      'worldBestSales',
      // Pin moved deliberately 2026-12-07 with migration 0560 (owner row 404: her fleet's sheet says what her hold sells for):
      // world.fleet_hold(fleet) - her own fleet, no player id; a fleet not hers answers {fleet: null, cargo: []}. A read built from world.quote.
      // Landed WITH the face (src/features/city/corp/HoldBills.tsx on her sheet).
      'worldFleetHold',
      // Pin moved deliberately 2026-10-18 with migration 0175 (docs/COMMAND_DESK.md D4): a PLAN's lines,
      // queued together or not at all — every line parsed by the one grammar and queued by the one
      // enqueuer. No player id; the fleet must be yours (E_NO_SUCH_FLEET), as cmd.issue's. Landed WITH
      // the face that presses it (features/command/plans/PlanBuilder.tsx).
      'cmdIssueLines',
      // Pin moved deliberately 2026-12-18 with migration 0582 (a refused route leaves her orders): cmd.replace_lines(fleet, lines, version,
      // turn), no player id; the fleet must be hers (E_NO_SUCH_FLEET). The clear or the turn and the plan's lines in one act. Landed WITH
      // the face that presses it (the Send tray's Sail, src/live/route/useRouteBuilder.ts).
      'cmdReplaceLines',
      // Pin moved deliberately 2026-12-18 with migration 0584 (the week is kept on the server, UX plan step A1): cmd.plan_week(fleet, stops,
      // planned), no player id; the fleet must be hers (E_NO_SUCH_FLEET). Her plan for the week, kept. Landed WITH the face that presses it
      // (the Send tray's Sail, src/app/SendBody.tsx) and the faces that read it back (HQ's rows and Last week, History).
      'cmdPlanWeek',
      // Pin moved deliberately 2026-11-11 with migration 0346 (owner row 209, docs/ROUTE_BUILDER.md B1): A ROUTE'S LEGS JUDGED, world.route_legs(fleet, legs).
      // A READ; no player id; null for a fleet not yours. Landed WITH the face that reads it (src/features/map/RouteBar.tsx, the map's route mode).
      'worldRouteLegs',
      // Pin moved deliberately 2026-11-13 with migration 0360 (owner, the Map's Send fleet): WHAT A TRIP TAKES AND COSTS, world.trip_cost(fleet, legs).
      // A READ; no player id; null for a fleet not yours. Landed WITH the faces that read it (src/features/map/SendFleetRow.tsx; the Trade panel's days).
      'worldTripCost',
      // Pin moved deliberately 2026-10-18 with migration 0176 (docs/COMMAND_DESK.md D6): WHAT YOU HOLD in every
      // city — a READ, no arguments (the caller's company). Landed WITH the face that reads it (the desk's Invest).
      'worldHoldings',
      // Pin moved deliberately 2026-11-05 with migration 0316 (owner row 289): THE RECORD BY DAY, WEEK AND MONTH — world.history(what, subject, period),
      // a READ over the small per-day history tables; no player id. Landed WITH the card that reads it (src/live/HistoryChart.tsx).
      'worldHistory',
      // Pin moved deliberately 2026-10-31 with migration 0286 (docs/COMMAND_REDESIGN.md §4; owner rows
      // 192, 244): THE REPORT — the caller's ledger by the design's eight sections and by point (port,
      // else voyage, else Earlier), over a day / week / all span. A READ, no player id. Landed WITH the
      // face (the desk's Report). It REPLACES 0177's worldBooks: 0286 removes that row and retires its
      // client grant (the body stays for frozen 0232's owner-run timing probe).
      'worldReport',
      // Pin moved deliberately 2026-10-18 with migration 0185 (docs/PRICE_FACTORS.md §5, slice P1): WHY THIS
      // PRICE — a good's market price at one city and each term it is made of. A READ, no player id. Landed
      // WITH the face that reads it (features/command/markets/GoodPage.tsx, "Why this price").
      'worldPriceWhy',
      // Pin moved deliberately 2026-10-20 with migration 0213 (a cargo can be insured): INSURANCE — the
      // caller's insured voyages under way and what the insurance paid. A READ, no arguments. Landed WITH the
      // faces that read it (the desk's Plans; the SAIL's own estimate carries the price).
      'worldInsurance',
      // Pin moved deliberately 2026-10-20 with migration 0214 (the owner: "a statistic tab along with command,
      // map etc. … updated regularly"; "a statistic info of a city is added only when you invest certain
      // amount"): THE STATS TAB's six reads over the fifteen-minute rollup. All READS, no player id; the
      // city reads served a city's figures only at the CALLER's tier until 0223 (the owner, 2026-10-25,
      // row 197: "all the info without investment") removed that gate; tests/rpc.stats.spec.ts proves
      // every city is served whole to a company with no stake anywhere.
      // Landed WITH the faces that read them (features/stats).
      'worldStatsOverview', 'worldStatsMarkets', 'worldStatsCities', 'worldStatsCity', 'worldStatsCityPeople', 'worldStatsMerchants', 'worldStatsMe',
      // Pin moved deliberately 2026-11-15 with migration 0419 (the owner: "in stats, show like merchants navy, pirates, anad cargo"): the Stats face
      // Ships' one READ, world.stats_fleets, over the count's small row (public.stats_fleets). No arguments. Landed WITH the face (features/stats/Ships.tsx).
      'worldStatsFleets',
      // Pin moved deliberately 2026-11-15 with migration 0431 (the owner: "a separate tab for navy, pirates, and cargoships like merchants"): the faces
      // Navy, Pirates and Cargo read world.stats_fleet_list (a kind's list, one row by key) and world.stats_fleet (one fleet's page). Landed WITH the
      // faces (features/stats/Fleets.tsx).
      'worldStatsFleetList', 'worldStatsFleet',
      // Pin moved deliberately 2026-11-15 with migration 0424 (the owner: "in port, there should be a beginner's gear for ships"):
      // STARTER GEAR, world.starter_gear(fleet) - a READ, no player id (her fleet's ships and each piece's state) - and its door
      // cmd.buy_starter(fleet, ship, item), a quay verb like the basket's: client-direct, no orders row, a fleet that is not
      // yours refused. Landed WITH the face that reads them (live/PortGear.tsx).
      'worldStarterGear', 'cmdBuyStarter',
      // Pin moved deliberately 2026-11-18 with migration 0455 (the owner: "sending expeditions to land site (mountains), for minerals
      // like rs3"): THE LAND, world.land(skill) - a READ, no player id - and its four doors cmd.land_send(action), cmd.land_collect(),
      // cmd.land_home(), cmd.land_tool(tool), none taking a player id. Dark (land_enabled false) the read is {enabled: false} and
      // every door refuses E_NOT_IN_USE. Landed WITH the face that reads them (features/land).
      'worldLand', 'cmdLandSend', 'cmdLandCollect', 'cmdLandHome', 'cmdLandTool',
      // Pin moved deliberately 2026-11-19 with migration 0458 (land slice L1c): cmd.land_pack() buys the party's next mule and
      // cmd.land_repeat(on) turns Repeat on or off; neither takes a player id; dark both refuse E_NOT_IN_USE. Landed WITH the Party face.
      'cmdLandPack', 'cmdLandRepeat',
      // Pin moved deliberately 2026-10-26 with migration 0224 (owner row 200, "updated every second"): the Stats
      // tab's one LIVE read — the counters every writer keeps, asked each second while the tab is open. A READ.
      'worldStatsNow',
      // Pin moved deliberately 2026-10-26 with migration 0235 (owner row 219, "the live log of each happenings that
      // cause money"): every money move of both books, newest first, asked each second beside World money. A READ.
      'worldMoneyFeed',
      // Pin moved deliberately 2026-11-11 with migration 0347 (owner row 216, "a point on the chart ... press it to see what
      // caused it"): the News face's read and the news a chart is about (its dots). Both READS.
      'worldNewsFeed', 'worldNewsMarks',
      // Pin moved deliberately 2026-10-20 with migration 0215 (docs/SEA_CONDITIONS_AND_REGIONS.md, S1): THE SEA
      // CONDITIONS — every zone's title and wave asks, the caller's title, her fleets' wave, the switch. A READ, no
      // arguments. Served dark (sea_conditions_bite false) ahead of the Codex "Seas" face and the map's shading (C3).
      'worldSeaConditions',
      // Pin moved deliberately 2026-11-13 with migration 0396 (owner rows 166 and 324, the sea conditions made workable):
      // WHERE EACH SEA LIES — the zone raster run-length coded, for the map's shading of closed seas. A READ, no arguments.
      'worldSeaZoneMap',
    ].sort(),
  )
  expect(JSON.stringify(RPCS)).not.toContain('new_house')
  expect(JSON.stringify(RPCS)).not.toContain('assume_identity')
  expect(JSON.stringify(RPCS)).not.toContain('settle')
  expect(JSON.stringify(RPCS)).not.toContain('tick_')
})

// 2026-10-08, 0096 (docs/NPC_TRADERS.md §3.1): THE REGISTRY AND THE GRANTS ARE ONE SET. Until 0096
// a registry row that `authenticated` could NOT execute passed unseen — `world.trade_routes`, revoked
// by the owner in 0071, sat in `client_rpc_entry_points()` for five weeks. Now both directions are
// asserted: every registry row is executable by `authenticated`, and every function `authenticated`
// can execute that WRITES is a registry row. And the server-only cores a merchant is made of — the
// sliced founding, officer, skill, preset, route and clear cores, and every npc_* function — are
// executable by nobody but the server.
test('the registry and the client grants are one set, and the merchant cores are server-only', async () => {
  const notGranted = await db.callAs<string[] | null>(
    `select jsonb_agg(coalesce(e.fn::text, e.schema_name || '.' || e.function_name)) as result
       from public.client_rpc_entry_points() e
      where e.fn is null or not has_function_privilege('authenticated', e.fn, 'execute')`,
  )
  expect(notGranted ?? []).toEqual([])
  expect(await db.callAs<number>(`select count(*)::int as result from public.client_executable_writers()`)).toBe(0)
  const names = await db.callAs<string[]>(`select jsonb_agg(function_name) as result from public.client_rpc_entry_points()`)
  expect(names).toContain('sea_traffic')
  expect(names).toContain('npc_fleet_card')
  expect(names).toContain('insurance')   // 0213: the one client read of the insurance book
  expect(names).not.toContain('trade_routes')
  // 0102: THE REGISTRY NAMES THE ARGUMENT, AND THE 0-ARG FORM IS GONE. Two overloads, one with a
  // default, is an ambiguous call — a runtime 42725 for every caller that says `sea_traffic()` —
  // and a registry row whose arg_types no longer resolve is the drift 0096 was written to catch.
  expect(
    await db.callAs<string | null>(
      `select arg_types as result from public.client_rpc_entry_points() where function_name = 'sea_traffic'`,
    ),
  ).toBe('jsonb')
  expect(await db.callAs<string | null>(`select to_regprocedure('world.sea_traffic()')::text as result`)).toBeNull()
  expect(
    await db.callAs<string | null>(`select to_regprocedure('world.sea_traffic(jsonb)')::text as result`),
  ).toBe('world.sea_traffic(jsonb)')
  const cores = [
    'public.new_house(uuid, text, text, text, text, text, text, bigint, boolean)',
    // 0276: the roll (the signature gained the probe's id, `p_ship uuid default null`; the old
    // overload is DROPPED — two overloads with a default would be the ambiguous call 0102's own
    // comment warns about, and the six-argument callers resolve through the default).
    'public.commission_ship(uuid, uuid, text, text, boolean, boolean, uuid)',
    'public.form_fleet(uuid, text, uuid)',
    'public.sign_officer(uuid, text, uuid)',
    'public.raise_skill(uuid, text, text)',
    // 0131: the skill cores — enrolment, the queue's one writer, the Academy button's core.
    'public.skill_enroll_for(uuid, text, uuid)',
    'public.skill_queue_set_for(uuid, jsonb)',
    'public.skill_study_for(uuid, text, uuid)',
    'cmd.provision_preset_save_for(uuid, uuid, text, integer)',
    'cmd.provision_preset_apply_for(uuid, uuid, uuid)',
    'cmd.standing_route_save_for(uuid, uuid, text, jsonb, bigint, integer, integer)',
    'cmd.standing_route_assign_for(uuid, uuid, uuid)',
    'cmd.standing_route_pause_for(uuid, uuid, boolean, text, text)',
    'cmd.clear_for(uuid, uuid, boolean)',
    'public.npc_found(jsonb)',
    'public.npc_plan(timestamptz, uuid)',
    'public.npc_tend(timestamptz, uuid)',
    'public.npc_compact(timestamptz)',
    'public.npc_traders_switch(boolean)',
    'public.route_earnings(uuid)',
    'public.npc_buy_ceiling(uuid, uuid, numeric, numeric, numeric, numeric, numeric)',
    'public.fleet_crew_shortfall(uuid)',
    'world.voyage_view(uuid, boolean)',
    'public.tick_arrivals(timestamptz)',
    // 0102: the longitude window on a round sea. world.sea_traffic is its one caller and it is
    // reachable by nobody — a helper a client can call is a helper a client can be told about.
    'public.lon_in_view(double precision, double precision, double precision)',
    // 0106: how far a loop sails. Sums the leg lengths the save door measured; server-only, so the
    // board is the one place a client can learn a route's distance and there is one reading of it.
    'public.route_nm(uuid)',
    // 0114: whether the hourly merchant upkeep's budget is spent. Server-only: the deadline is
    // transaction-local and set by tick_reconcile alone.
    'public.npc_upkeep_spent()',
    // 0137: the merchant upkeep's steps and the two committing jobs. Server-only.
    'public.npc_tend_roster()',
    'public.npc_tend_route(timestamptz, uuid, uuid, bigint)',
    'public.npc_tend_houses(timestamptz)',
    'public.npc_tend_sum(jsonb, jsonb)',
    'public.npc_step_failed(jsonb, text)',
    'public.npc_upkeep_scope(timestamptz)',
    'public.tick_reconcile(boolean)',
    'public.tick_market_drift(timestamptz, uuid)',
    'public.tick_market_drift_each_port()',
    // 0409: whose turn the drift job's minute is. Server-only.
    'public.drift_ports_due(timestamptz)',
    // 0416: the one reading of a route's window (the hour book and the part-hours' lap rows). Server-only.
    'public.route_day(uuid, timestamptz, timestamptz)',
    'public.route_day_full(uuid, timestamptz)',
    // 0182: the waiting merchants' queue and the arrivals sweep's ask. Server-only.
    'public.npc_waiting_queue(timestamptz)',
    'public.npc_ask_waiting(timestamptz, timestamptz)',
    // 0248: the arrivals job's one session a minute (a procedure). Server-only.
    'public.tick_arrivals_each_second(int)',
    // 0249: the compactor's two pieces and the quay lock the beats and the hourly steps share. Server-only.
    'public.npc_compact_orders(timestamptz)',
    'public.npc_compact_house(uuid, timestamptz)',
    'public.hold_the_quay()',
    // 0257: the compaction rules, set-based for a batch of houses. Server-only.
    'public.npc_compact_houses(uuid[], timestamptz)',
    // 0266: the lap-start job (a procedure), its two steps and its due set. Server-only.
    'public.tick_lap_starts(boolean)',
    'public.lap_start_plan(uuid)',
    'public.lap_start_open(uuid)',
    'public.lap_starts_due()',
    // 0405: the waiting-asks job (a procedure) and its two steps. Server-only.
    'public.tick_waiting_asks(boolean, uuid)',
    'public.waiting_ask_plan(uuid)',
    'public.waiting_ask_open(uuid, timestamptz)',
    // 0267: the companies' two passes cut at the company, and the quay's tally. Server-only.
    'public.npc_invest_roster(uuid)',
    'public.npc_invest_one(timestamptz, uuid)',
    // 0313: what one merchant may put into shares. Server-only.
    'public.npc_share_budget(timestamptz, uuid, bigint)',
    'public.capital_gift_roster(timestamptz, uuid)',
    'public.capital_gift_one(timestamptz, uuid)',
    'public.quay_tally(jsonb, timestamptz, timestamptz)',
    // 0268: the mint gate the guard holds shared and the economy switch exclusive. Server-only.
    'public.mint_gate(boolean)',
    // 0278: the month clock and the city book's one writer. Server-only — a client reads the month
    // through the town hall and the history tab, never computes one.
    'world.month_of(timestamptz)',
    'world.month_start(bigint)',
    'public.city_month_post(uuid, uuid, text, bigint)',
    // 0300: the hourly upkeep's hard end, a pure rule read by public.tick_reconcile alone. Server-only.
    'public.upkeep_hard_end(timestamptz, numeric, numeric)',
    // 0413: the one door that moves the clock's rate (and re-times the voyages at sea with it). Owner only.
    'public.clock_set(integer, timestamptz)',
    // 0413: the one counter of the market's periods and its inverse. Server-only: the readers that need them are definers.
    'public.clock_count(text, timestamptz)',
    'public.clock_start(text, bigint)',
    // 0588: the game's health as of an instant. Server-only: anon asks public.health_ping() (below), never the reading itself.
    'public.health_at(timestamptz)',
  ]
  const reachable = await db.callAs<string[] | null>(
    `select jsonb_agg(f) as result from unnest($1::text[]) f
      where has_function_privilege('anon', f, 'execute') or has_function_privilege('authenticated', f, 'execute')`,
    [cores],
  )
  expect(reachable ?? []).toEqual([])
  // 0588: the game's health for anyone (.github/workflows/health-alert.yml asks it with the anon key): a STABLE read, for anon alone,
  // and no client call (not in the catalogue, not in the registry).
  expect(
    await db.callAs<Record<string, boolean>>(
      `select jsonb_build_object(
         'anon', has_function_privilege('anon', 'public.health_ping()', 'execute'),
         'authenticated', has_function_privilege('authenticated', 'public.health_ping()', 'execute'),
         'stable', (select p.provolatile = 's' from pg_proc p where p.oid = 'public.health_ping()'::regprocedure),
         'registered', exists (select 1 from public.client_rpc_entry_points() e where e.function_name = 'health_ping')) as result`,
    ),
  ).toEqual({ anon: true, authenticated: false, stable: true, registered: false })
})

test('a fault crosses the boundary as a refusal, not as a stack trace', async () => {
  // Nothing installed: the surface answers, it does not explode.
  clearBackend()
  const nobody = await worldSnapshot()
  expect(nobody.ok).toBe(false)
  if (nobody.ok) throw new Error('unreachable')
  expect(nobody.refusal.code).toBe('E_NO_BACKEND')
  setBackend(createLocalBackend(db))

  // A raised E_CODE (the parser's shape) keeps its code and its sentence.
  const raised = fromError(new Error('E_AMBIGUOUS: "s" could be Safi, Sevilla'))
  expect(raised.code).toBe('E_AMBIGUOUS')
  expect(raised.sentence).toBe('"s" could be Safi, Sevilla')
  expect(raised.source).toBe('raised')

  // A permission failure is named as one — this is the SQLSTATE the lockdown produces.
  const denied = fromError(Object.assign(new Error('permission denied for table ports'), { code: '42501' }))
  expect(denied.code).toBe('E_FORBIDDEN')
  expect(denied.detail).toContain('42501')

  // A missing RPC upstream is what an unexposed schema looks like from PostgREST.
  expect(fromError(Object.assign(new Error('not found'), { code: 'PGRST202' })).code).toBe('E_NO_SUCH_RPC')

  // Anything else is a fault, and says so rather than pretending to be a game rule.
  const broken = await worldMarket('not-a-uuid')
  expect(broken.ok).toBe(false)
  if (broken.ok) throw new Error('unreachable')
  expect(broken.refusal.source).toBe('fault')
  expect(broken.refusal.detail).toContain('local · world.market(p_port)')
})

// ── signing the book (0011) ────────────────────────────────────────────────────────────────────
//
// This is the ONE path by which a signed-in player on a real project gets a house at all, and
// until 0011 it did not exist: `public.new_house()` takes a uid and is revoked from every client
// role, so cloud mode would have dropped a captain into an empty world with nothing to press.
//
// LOCAL MODE ALREADY FOUNDED ITS ONE CAPTAIN AT BOOT, which makes this fixture the exact case the
// client must survive on every sign-in: call it, and read the refusal rather than asking first.

test('cmd.found_house() refuses a second house on an account that already keeps one', async () => {
  const r = await cmdFoundHouse('Casa Duplicada')
  expect(r.ok, 'the local captain already has a house, so this must be a refusal').toBe(false)
  if (r.ok) return
  expect(r.refusal.code).toBe('E_ALREADY_FOUNDED')
  // DESIGN F.5: a refusal is a code, a SENTENCE and a fix — not a code the screen has to translate.
  expect(r.refusal.sentence.length).toBeGreaterThan(10)
  expect(r.refusal.source).toBe('server')
})

test('cmd.found_house() refuses an unknown nation, and names the ones that exist', async () => {
  const r = await cmdFoundHouse('Casa Sem Bandeira', 'ZZZ')
  expect(r.ok).toBe(false)
  if (r.ok) return
  // The already-founded check runs FIRST for the local captain, so this asserts the refusal
  // contract rather than the ordering: whichever bites, it arrives typed, with a sentence.
  expect(['E_NO_SUCH_NATION', 'E_ALREADY_FOUNDED']).toContain(r.refusal.code)
  expect(r.refusal.sentence.length).toBeGreaterThan(10)
})

test('the catalogue spells found_house the way the migration does', () => {
  expect(RPCS.cmdFoundHouse.schema).toBe('cmd')
  expect(RPCS.cmdFoundHouse.fn).toBe('found_house')
  // PostgREST calls by NAME: these two strings are the wire contract with 0011's signature.
  expect(RPCS.cmdFoundHouse.args.map((a) => a.name)).toEqual(['p_company_name', 'p_nation_code'])
  // And no uid crosses the wire — that is the whole security property of 0011.
  expect(rpcLabel('cmdFoundHouse')).not.toContain('uid')
})

// 0131 — THE SKILLS BOOK AND THE QUEUE THROUGH THE CLIENT'S OWN DOORS (docs/SHIPS_AND_SKILLS.md §5).
// Every key SkillBook / Skill declare is read back off a real answer; a level is queued and the book
// serves it back; a refusal is typed; the queue is left as it was found. Nothing here is paid for.
test("world.skills() serves the groups, the queue and the verbs' own answers; the queue round-trips (0131)", async () => {
  const book = expectOk(await worldSkills())
  // the groups and the skills the catalogue authors (data/skills.json — the world guard holds the
  // database to it), never a count typed from one day's world (0150 grew it 92 → 107, SOCIAL added)
  const authored = JSON.parse(readFileSync(new URL('../data/skills.json', import.meta.url), 'utf8')) as {
    groups: { code: string }[]
    skills: { code: string }[]
  }
  expect(book.groups.map((g) => g.code)).toEqual(authored.groups.map((g) => g.code))
  expect(book.skills).toHaveLength(authored.skills.length)
  expect(isNum(book.queue_max) && isNum(book.sp_per_hour) && isStr(book.now)).toBe(true)
  for (const s of book.skills) {
    for (const k of [
      'code', 'name', 'effect', 'pct_per_level', 'blurb', 'level', 'next_cost', 'takes_effect', 'group', 'rank',
      'prereqs', 'enrolled', 'enrol_cost', 'enrol_where', 'enrol_fleet', 'enrol_refusal', 'can_enrol',
      'queued_to', 'next_level', 'sp', 'sp_next', 'train_seconds', 'can_queue', 'queue_refusal',
    ]) expect(s, `${s.code}.${k}`).toHaveProperty(k)
    expect(book.groups.some((g) => g.code === s.group)).toBe(true)
  }
  // a hull skill is taught at its line's build yards, and says so; its prerequisite is served
  const light = book.skills.find((s) => s.code === 'NLD_LIGHT')!
  expect(light.enrolled).toBe(false)
  expect(light.enrol_where).toContain('build yard')
  expect(light.prereqs).toEqual([expect.objectContaining({ code: 'NLD_SMALL', level: 3 })])

  // QUEUE the next level of a live skill (needs no enrolment) after whatever is queued already.
  const sea = book.skills.find((s) => s.code === 'SEAMANSHIP')!
  expect(sea.enrolled).toBe(true)
  const start = book.queue.map((q) => ({ code: q.code, level: q.level }))
  if (sea.next_level !== null && start.length < book.queue_max) {
    expect(sea.can_queue).toBe(true)
    const set = expectOk(await cmdSkillQueueSet([...start, { code: 'SEAMANSHIP', level: sea.next_level }]))
    expect(set.queue.at(-1)!.code).toBe('SEAMANSHIP')
    expect(isStr(set.eta)).toBe(true)
    const after = expectOk(await worldSkills())
    expect(after.queue).toHaveLength(start.length + 1)
    expect(isStr(after.queue.at(-1)!.finishes_at)).toBe(true)
    expect(after.eta).toBe(set.eta)
    expect(after.skills.find((s) => s.code === 'SEAMANSHIP')!.queued_to).toBe(sea.next_level)
  }

  // REFUSALS ARE TYPED: a skill not enrolled; a fleet that is not yours.
  const notEnrolled = await cmdSkillQueueSet([{ code: 'HULL_UPKEEP', level: 1 }])
  expect(notEnrolled.ok).toBe(false)
  if (notEnrolled.ok) throw new Error('unreachable')
  expect(notEnrolled.refusal.code).toBe('E_NOT_ENROLLED')
  expect(notEnrolled.refusal.sentence).toContain('Hull Upkeep')
  const ghost = await cmdSkillEnroll('GUNNERY', '00000000-0000-4000-8000-0000000000ab')
  expect(ghost.ok).toBe(false)
  if (ghost.ok) throw new Error('unreachable')
  expect(ghost.refusal.code).toBe('E_NOT_YOUR_FLEET')

  // and the queue as it was found
  expectOk(await cmdSkillQueueSet(start))
  expect(expectOk(await worldSkills()).queue).toHaveLength(start.length)
})

// 0092 — THE STANDING ROUTE THROUGH THE CLIENT'S OWN DOORS. Every field StandingRouteBook declares is
// read back off a real answer. The switch ships OFF (dark-first), so this test turns it on in its own
// database, proves the dark refusal first, and turns it off again. It sails the house's fleet, so it
// stands LAST in this file.
test('a standing route round-trips: dark refusal, save, assign, the served state, pause, take off, delete', async () => {
  // Earlier tests sailed the house's fleet; bring any voyage in (a warp in this test's own database,
  // the idiom the chain's probes use) and clear her queue, so the route starts from a quay.
  // A WHOLE REAL HOUR back, not a minute: voyage.arrival_at rolls each unresolved day's weather
  // (voyage.hazard_roll, seeded by the voyage's own id), and at 9,600× a minute is 160 game hours —
  // a heavy delay outran it and the fleet read SAILING (PR #151's acceptance 2/3, a flake that came
  // and went with the voyage id). An hour is 9,600 game hours: every delay is behind her.
  await db.pg.query(
    `update public.voyages set departed_at = departed_at - (eta - now()) - interval '1 hour',
                               eta = now() - interval '1 hour' where status = 'SAILING'`,
  )
  const first = expectOk(await worldFleets())[0]
  expectOk(await cmdClear(first.id))
  const fleet = expectOk(await worldFleets())[0]
  expect(fleet.status).toBe('DOCKED')
  const snap = expectOk(await worldSnapshot())
  const from = snap.ports.find((p) => p.code === fleet.port)!
  const to = snap.ports.find((p) => p.code === (from.code === 'FNC' ? 'LIS' : 'FNC'))!
  const nav = await seaNav()
  const stops = [
    { port: from.code, course: courseBetweenPorts(nav, from, to), lines: [{ kind: 'SELL' as const }] },
    { port: to.code, course: courseBetweenPorts(nav, to, from), lines: [{ kind: 'SELL' as const }] },
  ]

  // DARK: the switch as it ships.
  const dark = expectOk(await worldStandingRoutes())
  expect(dark.enabled).toBe(false)
  const refused = await cmdStandingRouteSave(null, 'Spec Route', stops)
  expect(refused.ok).toBe(false)
  if (refused.ok) throw new Error('unreachable')
  expect(refused.refusal.code).toBe('E_UNAVAILABLE')

  await db.pg.query(`update public.world_config set value = 'true'::jsonb where key = 'standing_routes_enabled'`)
  try {
    const saved = expectOk(await cmdStandingRouteSave(null, 'Spec Route', stops))
    expect(isStr(saved.id)).toBe(true)
    expect(saved.stops).toBe(2)

    // 0225: no keep level is asked any more (E_NO_KEEP is gone) — a fleet under no standing order is assigned.
    const assigned = expectOk(await cmdStandingRouteAssign(saved.id, fleet.id))
    expect(assigned.fleet).toBe(fleet.name)

    const book = expectOk(await worldStandingRoutes())
    expect(book.enabled).toBe(true)
    for (const k of ['max', 'stop_max', 'line_max', 'laps_per_game_day'] as const) expect(isNum(book[k])).toBe(true)
    const route = book.routes.find((r) => r.id === saved.id)!
    expect(route.name).toBe('Spec Route')
    expect(route.fleet).toEqual({ id: fleet.id, name: fleet.name })
    expect(route.state).toBe('sailing')
    expect(route.heading_to).toBe(to.code)
    expect(route.lap_no).toBe(1)
    expect(route.lap?.lap_no).toBe(1)
    expect(route.laps).toEqual([])
    expect(route.stops.map((s) => s.port)).toEqual([from.code, to.code])
    expect(route.stops[0].lines[0]).toEqual({ ord: 0, kind: 'SELL', good: null, qty: null, price_limit: null, at_profit: false })
    expect(Array.isArray(route.stops[0].course)).toBe(true)
    expect(route.paused_reason).toBeNull()
    expect(route.stopped).toBeNull()
    // The route's orders ARE the fleet's queue — the one queue, read by world.fleets.
    const sailing = expectOk(await worldFleets()).find((f) => f.id === fleet.id)!
    expect(sailing.status).toBe('SAILING')

    const paused = expectOk(await cmdStandingRoutePause(saved.id, true))
    expect(paused.paused).toBe(true)
    const pausedRoute = expectOk(await worldStandingRoutes()).routes.find((r) => r.id === saved.id)!
    expect(pausedRoute.state).toBe('paused')
    expect(pausedRoute.paused_reason).toBe('player')

    expect(expectOk(await cmdStandingRouteAssign(saved.id, null)).fleet).toBeNull()
    expect(expectOk(await cmdStandingRouteDelete(saved.id)).deleted).toBe('Spec Route')
    expect(expectOk(await worldStandingRoutes()).routes.find((r) => r.id === saved.id)).toBeUndefined()
  } finally {
    await db.pg.query(`update public.world_config set value = 'false'::jsonb where key = 'standing_routes_enabled'`)
  }
})

// 0106, owner row 115: THE ROUTE BOARD. Every lane the caller may know of — hers and the merchants'
// — with the figures to rank them by. What this pins that the migration cannot: the shape the TYPES
// claim, read back out of a payload a real PostgreSQL produced; and that the distance on the wire
// is the one `public.route_nm` holds rather than a second arithmetic on the way out.
test('world.route_board() serves every lane the caller may know of, with the figures to rank them by', async () => {
  const dark = expectOk(await worldRouteBoard())
  // The merchants ship dark, so the board is HER routes and nothing else — which is all the world
  // honestly holds then. Earlier tests in this file have saved her one.
  expect(dark.merchants).toBe(false)
  expect(Array.isArray(dark.routes)).toBe(true)
  expect(isNum(dark.total)).toBe(true)
  expect(isNum(dark.omitted)).toBe(true)
  expect(dark.omitted).toBe(dark.total - dark.routes.length)
  expect(dark.routes.every((r) => r.mine)).toBe(true)
  expect(dark.routes.every((r) => r.merchant === false)).toBe(true)
  expect(dark.routes.every((r) => r.company === null)).toBe(true)

  // BOTH SWITCHES, because `public.npc_traders_on()` (0097) is `npc_traders_enabled` AND
  // `standing_routes_on()` — "a merchant needs routes, so routes must be on too", in that
  // function's own words. This test used to set only the first and pass, because the test ABOVE it
  // left `standing_routes_enabled` on behind it; that test gained a `finally` that puts the key
  // back (2026-10-11, the 0108 commit), which was right of it and silently took this test's
  // precondition away. It then read `board.merchants === false` with the chain entirely correct —
  // a dependency on the previous test's leftovers, which is the kind of order-coupling that makes a
  // suite mean less the longer it gets. Set here, restored here, dependent on nobody.
  await db.pg.query(`update public.world_config set value = 'true'::jsonb
                      where key in ('npc_traders_enabled', 'standing_routes_enabled')`)
  try {
    const board = expectOk(await worldRouteBoard())
    expect(board.merchants).toBe(true)
    expect(board.routes.length).toBeGreaterThan(20)
    expect(isStr(board.at)).toBe(true)

    const merchant = board.routes.find((r) => r.merchant)
    if (!merchant) throw new Error('the board carried no merchant route with the switch on')
    expect(isStr(merchant.id)).toBe(true)
    expect(isStr(merchant.name)).toBe(true)
    expect(isStr(merchant.company ?? '')).toBe(true)
    expect(isStr(merchant.nation_code ?? '')).toBe(true)
    expect(isStr(merchant.ink ?? '')).toBe(true)
    expect(merchant.mine).toBe(false)
    // 2 to 8 harbours, and the loop closes on the first (0101, owner row 122).
    expect(merchant.stops.length).toBe(merchant.stop_count)
    expect(merchant.stop_count).toBeGreaterThanOrEqual(2)
    expect(merchant.stop_count).toBeLessThanOrEqual(8)
    expect(new Set(merchant.stops).size).toBe(merchant.stops.length)
    expect(merchant.regions).toBeGreaterThanOrEqual(1)
    expect(isStr(merchant.state)).toBe(true)
    expect(typeof merchant.assigned).toBe('boolean')
    // 0108, owner row 117: WHAT THE LANE ASKS, and whether it is shut to the caller. The migration
    // holds `closed` to agreeing with public.passage_gate on every row; what this pins is the SHAPE
    // the types claim, and that the requirement is the server's own reading and not re-derived here.
    // 0218 (owner row 204): the region door is gone, so a lane asks NAVIGATION alone — no `exploration` key.
    expect(Object.keys(merchant.requires)).toEqual(['navigation'])
    expect(merchant.requires.navigation === null || merchant.requires.navigation >= 1).toBe(true)
    expect(typeof merchant.closed).toBe('boolean')
    const req = await db.callAs<{ navigation: number | null }>(
      `select public.route_requirement($1::uuid) as result`,
      [merchant.id],
    )
    expect(merchant.requires).toEqual(req)
    // THE DISTANCE ON THE WIRE IS public.route_nm'S, not a second arithmetic: asked of the server
    // directly and compared. A loop the sea disputes measures null, which is why this may be null
    // at all — so the check is "equal to what route_nm says", including when that is nothing.
    const nm = await db.callAs<number | null>(`select public.route_nm($1::uuid) as result`, [merchant.id])
    expect(merchant.nm === null ? null : Number(merchant.nm)).toBe(nm === null ? null : Number(nm))
    if (merchant.nm !== null) expect(merchant.nm).toBeGreaterThan(0)
    // the earnings object is public.route_earnings' own shape, absences included
    for (const k of ['day', 'day_laps', 'day_full', 'lap_basis', 'laps_done', 'total'] as const) {
      expect(merchant.earnings[k]).not.toBeUndefined()
    }
    expect(merchant.earnings.lap === null || isNum(merchant.earnings.lap)).toBe(true)
    expect(Array.isArray(merchant.earnings.laps_recent)).toBe(true)

    // THE CAP IS NEVER SILENT, and her own route is never what it drops.
    await db.pg.query(`update public.world_config set value = to_jsonb(3) where key = 'route_board_max'`)
    const capped = expectOk(await worldRouteBoard())
    expect(capped.routes).toHaveLength(3)
    expect(capped.total).toBe(board.total)
    expect(capped.omitted).toBe(board.total - 3)
    const hers = board.routes.filter((r) => r.mine).map((r) => r.id)
    for (const id of hers) expect(capped.routes.some((r) => r.id === id)).toBe(true)
  } finally {
    await db.pg.query(`update public.world_config set value = to_jsonb(400) where key = 'route_board_max'`)
    await db.pg.query(`update public.world_config set value = 'false'::jsonb
                        where key in ('npc_traders_enabled', 'standing_routes_enabled')`)
  }
})

// 0121 (owner, 2026-10-15): ONE FLEET'S TRADING. What this pins that the migration cannot: the
// shape the TYPES claim (`FleetTrades`), read back out of a payload a real PostgreSQL produced —
// for a merchant with the switch on, and the refusal for her with it off.
test("world.fleet_trades(fleet) serves a merchant fleet's laps, the lap under way and the day", async () => {
  const fleetId = await db.callAs<string>(
    `select nf.fleet_id as result from public.npc_fleets nf where nf.route_id is not null order by nf.roster_ord limit 1`,
  )
  const dark = await worldFleetTrades(fleetId)
  expect(dark.ok).toBe(false)
  if (!dark.ok) expect(dark.refusal.code).toBe('E_NOT_FOUND')

  await db.pg.query(`update public.world_config set value = 'true'::jsonb
                      where key in ('npc_traders_enabled', 'standing_routes_enabled')`)
  try {
    const t = expectOk(await worldFleetTrades(fleetId))
    if (!t.route) throw new Error('a merchant fleet with a route served no route')
    expect(isStr(t.route.name)).toBe(true)
    expect(t.route.stops.length).toBeGreaterThanOrEqual(2)
    expect(t.laps.length).toBeLessThanOrEqual(7)
    for (const l of t.laps) {
      for (const k of ['lap_no', 'sold', 'bought', 'supplies', 'repairs', 'wages', 'stock_in', 'stock_out', 'net'] as const) {
        expect(isNum(l[k])).toBe(true)
      }
      expect(l.stops === null || Array.isArray(l.stops)).toBe(true)
    }
    expect(t.open === null || Array.isArray(t.open.stops)).toBe(true)
    if (!t.day) throw new Error('a route served no day')
    for (const k of ['laps', 'laps_traded', 'sold', 'bought', 'supplies', 'repairs', 'wages', 'stock_in', 'stock_out', 'net'] as const) {
      expect(isNum(t.day[k])).toBe(true)
    }
    expect(typeof t.day.full).toBe('boolean')
    expect(Array.isArray(t.day.goods)).toBe(true)
  } finally {
    await db.pg.query(`update public.world_config set value = 'false'::jsonb
                        where key in ('npc_traders_enabled', 'standing_routes_enabled')`)
  }
})
