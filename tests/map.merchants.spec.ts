// ═══════════════════════════════════════════════════════════════════════════════════════════════
// MERCHANTS ON THE CHART, AND THE SHEET (owner rows 109-111, docs/NPC_TRADERS.md §8, §11)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// UNIT: the merchants arrive through their OWN list (`model.traffic`) and nothing that is about the
// player's fleets — `model.fleets`, the roles, the opening frame's focus and motion points — ever
// sees one; `buildChartModel.length` stays 2; an own fleet wins a tie hit; a merchant's position is
// COPIED from the served one; only the open merchant (the card lent her whole course — even a
// straight two-vertex leg) draws a track; the eight nation inks exist and stand off the sea.
//
// BROWSER, with the merchants switched on (tests/npcOn.fixture.ts): at 390 × 844 from a Lisbon
// start, merchant hulls are on the opening frame; a sailing one MOVES between beats; a tap opens the
// read-only sheet (company, route, earnings, laps, ships, officers, Skills) with no button but the
// tray's own; the player's own fleet tray does not open (the command draft is not touched); PORT at
// Lisbon lists the merchant laid up there and opens the same sheet. With the shipped image (switch
// OFF) there are no merchant hulls and no "Merchants in port". Screenshots land in docs/npc-traders/.

import { test, expect, type Page } from '@playwright/test'
import { mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { PHONE, reachable, ready } from './appReady.fixture'
import { RESTING_AT_PORTO, RESTING_PORT_CODE, serveNpcOn } from './npcOn.fixture'
import { pullBackUntilMerchants, TAP_ZONE, WHOLE_GLASS, type GlassZone } from './seaFrame.fixture'
import {
  GLYPH,
  buildChartModel,
  dotPorts,
  hitTest,
  mapPortsOf,
  mapTrafficOf,
  minTierForSpan,
  visiblePorts,
  type MapFleet,
  type MapPort,
} from '../src/chart'
import type { MerchantDoing, PortMerchant, TrafficFleet } from '../src/lib/rpc'
import { project, type ViewBox } from '../src/lib/geo'
import { REAL_PORTS, portAt } from './mapWorld.fixture'
import { harbourSides, merchantsSummary } from '../src/live/merchantGroups'
import { hiddenAtLaunch } from './launchList.fixture'

// the skills every company's sheet shows whether or not she holds them (data/skills.json, enrol "none")
const ALWAYS_SHOWN_SKILLS = (JSON.parse(readFileSync(path.join(process.cwd(), 'data/skills.json'), 'utf8')) as {
  skills: { code: string; enrol: string }[]
}).skills.filter((k) => k.enrol === 'none').map((k) => k.code)

const SHOTS = path.resolve('docs', 'npc-traders')

// ── UNIT ───────────────────────────────────────────────────────────────────────────────────────

const LIS: MapPort = {
  code: 'LIS', name: 'Lisbon', country: 'Portugal', lat: 38.7, lon: -9.14, sizeTier: 5, kind: 'HARBOUR',
  roadstead: { lat: 38.6, lon: -9.4 }, roadsteadNm: 12,
}
const FNC: MapPort = {
  code: 'FNC', name: 'Funchal', country: 'Portugal', lat: 32.65, lon: -16.9, sizeTier: 3, kind: 'HARBOUR',
  roadstead: { lat: 32.6, lon: -16.95 }, roadsteadNm: 3,
}
const OWN: MapFleet = { kind: 'docked', id: 'own-1', name: 'Gaivota', enduranceDays: 20, portCode: 'LIS' }

function sailingRow(id: string, course: [number, number][], at: [number, number]): TrafficFleet {
  return {
    id, company: 'Casa da Prova', nation_code: 'PRT', ink: 'prt', name: `Prova ${id}`, status: 'SAILING',
    ships: 2, hulls: ['nau', 'barca'],
    port: null, roadstead: null, anchor: null, next_lap_at: null, lane: null,
    voyage: {
      to: 'FNC', dest_point: null, course, eta: new Date(Date.now() + 60_000).toISOString(), total_nm: 500, nm_done: 100,
      waters: [], departed_at: new Date(Date.now() - 30_000).toISOString(),
      position: { seg_index: 0, leg_frac: 0.25, nm_done: 100, total_nm: 500, lat: at[0], lon: at[1], seg_nm: 400 },
    },
  }
}
const dockedRow: TrafficFleet = {
  id: 'm-dock', company: 'Casa da Prova', nation_code: 'PRT', ink: 'prt', name: 'Prova Doca', status: 'DOCKED',
  ships: 2, hulls: ['carlat', 'barca'],
  port: 'LIS', roadstead: [38.6, -9.4], anchor: null, voyage: null, next_lap_at: new Date(Date.now() + 90_000).toISOString(),
  lane: null,
}

test('merchants live in their own list and nothing about your fleets sees them', () => {
  expect(buildChartModel.length).toBe(2)
  const rows = [sailingRow('m-1', [[38.6, -9.4], [32.6, -16.95]], [37.1, -11.3]), dockedRow]
  const traffic = mapTrafficOf(rows)
  const bare = buildChartModel([OWN], [LIS, FNC])
  const withTraffic = buildChartModel([OWN], [LIS, FNC], [], null, traffic)
  // RESTING MERCHANTS ARE NOT ON THE CHART (owner, 2026-10-13): a merchant in port is counted in her city's tray instead.
  expect(withTraffic.traffic).toHaveLength(1)
  expect(withTraffic.fleets).toEqual(bare.fleets)
  expect(withTraffic.focusPoints).toEqual(bare.focusPoints)
  expect(withTraffic.motionPoints).toEqual(bare.motionPoints)
  expect([...withTraffic.portRoles]).toEqual([...bare.portRoles])
  expect([...withTraffic.destinationPoints]).toEqual([...bare.destinationPoints])
  // POSITION COPIED for a merchant at sea: the served point, exactly.
  expect(withTraffic.traffic[0].at).toEqual({ lat: 37.1, lon: -11.3 })
  // A MERCHANT IN PORT is still mapped (her berth is kept for her card), but the model drops her.
  expect(withTraffic.traffic.some((t) => t.fleet.id === dockedRow.id)).toBe(false)
  expect(traffic[1].docked).toBe(true)
  expect(traffic[1].berthCode).toBe('LIS')
  // NO TRACK for a merchant served the current segment only; one for the open merchant's full course
  expect(withTraffic.traffic[0].track).toBeNull()
  const openRows = [sailingRow('m-1', [[38.6, -9.4], [36, -12]], [37.1, -11.3]), dockedRow]
  const open = mapTrafficOf(openRows, {
    id: 'm-1',
    voyage: { ...openRows[0].voyage!, course: [[38.6, -9.4], [36, -12], [32.6, -16.95]] },
  })
  const openModel = buildChartModel([OWN], [LIS, FNC], [], null, open)
  expect(openModel.traffic[0].track).not.toBeNull()
  expect(openModel.traffic).toHaveLength(1)
})

// THE CARD LENDS A TRACK AND NEVER A POSITION. The card is re-asked on the beat and lands after it,
// so a selected hull placed from the card's own voyage stepped BACKWARDS on every beat and then
// leapt forward when the new card arrived (measured at 390: -25.2 / -20.0 / -6.5 px, each followed
// ~70 ms later by a +20.9..+24.6 px leap; no unselected hull ever moved backwards). These two hold
// the rule: the position is the beat's, the polyline may be the card's, and a card that does not
// contain the served segment lends nothing at all.
test('the open merchant takes her TRACK from the card and her POSITION from the beat', () => {
  const row = sailingRow('m-1', [[38.6, -9.4], [36, -12]], [37.1, -11.3])
  const stale = {
    ...row.voyage!,
    course: [[38.6, -9.4], [36, -12], [32.6, -16.95]] as [number, number][],
    // the card is a beat behind AND further along: neither figure may reach the chart
    position: { ...row.voyage!.position!, seg_index: 1, leg_frac: 0.8, lat: 34.2, lon: -14.1 },
  }
  const [m] = mapTrafficOf([row], { id: 'm-1', voyage: stale })
  if (m.kind !== 'sailing') throw new Error('the probe merchant is at sea')
  expect(m.voyage.at).toEqual({ lat: 37.1, lon: -11.3 })
  expect(m.voyage.legFrac).toBe(0.25)
  // the WHOLE course, with the served segment located inside it
  expect(m.voyage.course).toHaveLength(3)
  expect(m.voyage.segIndex).toBe(0)
  const model = buildChartModel([OWN], [LIS, FNC], [], null, [m])
  expect(model.traffic[0].at).toEqual({ lat: 37.1, lon: -11.3 })
  expect(model.traffic[0].track).not.toBeNull()
})

// THE STRAIGHT LEG (CI, 2026-10-25, main run 40198593243 and PR #298's). Whether the card lent the
// course used to be read off the vertex count — "more than two points" — and Funchal → Cadiz is two
// vertices whole, so the open merchant on it had her card, had her segment found in it, and drew
// NO line; the browser test below then waited 30 s for `map-merchant-track` and went red on a hull
// with 77 s still to sail. The fact is now carried (`tracked`), and a two-point leg draws like any other.
test('the open merchant on a STRAIGHT two-vertex leg still draws her track', () => {
  const row = sailingRow('m-1', [[32.65, -16.92], [36.53, -6.29]], [34.5, -11.5])
  const card = { ...row.voyage!, course: [[32.65, -16.92], [36.53, -6.29]] as [number, number][] }
  const [open, other] = mapTrafficOf([row, sailingRow('m-2', [[32.65, -16.92], [36.53, -6.29]], [33.1, -15.7])], { id: 'm-1', voyage: card })
  expect(open.tracked).toBe(true)
  expect(other.tracked).toBe(false)
  const model = buildChartModel([OWN], [LIS, FNC], [], null, [open, other])
  expect(model.traffic.find((t) => t.fleet.id === 'm-1')!.track).not.toBeNull()
  // the same two points, served by the beat alone, lend nothing: no card, no line
  expect(model.traffic.find((t) => t.fleet.id === 'm-2')!.track).toBeNull()
  // and a card that names another leg lends nothing on a straight leg either
  const [stale] = mapTrafficOf([row], { id: 'm-1', voyage: { ...card, course: [[36.53, -6.29], [34.02, -6.84]] } })
  expect(stale.tracked).toBe(false)
  expect(buildChartModel([OWN], [LIS, FNC], [], null, [stale]).traffic[0].track).toBeNull()
})

test('the open merchant draws the whole loop she runs, not only the leg she is on', () => {
  // OWNER ROW 112: "show routes for the ships of npcs as well". The card serves the BAKED courses
  // of her loop (0099); the chart draws them under the leg she is on, and for a merchant in port
  // as well — a route is what she runs, not what she is doing this minute.
  const row = sailingRow('m-1', [[38.6, -9.4], [36, -12]], [37.1, -11.3])
  const legs = [
    { course: [[38.6, -9.4], [36, -12]] as [number, number][] },
    { course: [[36, -12], [32.6, -16.95]] as [number, number][] },
    { course: [[32.6, -16.95], [38.6, -9.4]] as [number, number][] },
  ]
  const open = mapTrafficOf([row, dockedRow], { id: 'm-1', voyage: row.voyage, legs })
  expect(open[0].loop).toHaveLength(3)
  expect(open[1].loop).toBeNull()
  const model = buildChartModel([OWN], [LIS, FNC], [], null, open)
  expect(model.traffic[0].loopD).toBeTruthy()
  expect(model.traffic).toHaveLength(1)
  // a merchant lying in PORT is not on the chart at all, loop or not (owner, 2026-10-13)
  const berthed = mapTrafficOf([dockedRow], { id: dockedRow.id, voyage: null, legs })
  expect(berthed[0].loop).toHaveLength(3)
  expect(buildChartModel([], [LIS, FNC], [], null, berthed).traffic).toHaveLength(0)
  // a leg of fewer than two points is never drawn as a guessed line
  const degenerate = mapTrafficOf([row], { id: 'm-1', voyage: row.voyage, legs: [{ course: [[38.6, -9.4]] }] })
  expect(degenerate[0].loop).toHaveLength(0)
})

test('a card that does not hold the served segment lends nothing', () => {
  // she has moved on to the next leg; the card still carries the one before it
  const row = sailingRow('m-1', [[36, -12], [32.6, -16.95]], [34, -14])
  const behind = {
    ...row.voyage!,
    course: [[38.6, -9.4], [36, -12]] as [number, number][],
    position: { ...row.voyage!.position!, lat: 38, lon: -10 },
  }
  const [m] = mapTrafficOf([row], { id: 'm-1', voyage: behind })
  if (m.kind !== 'sailing') throw new Error('the probe merchant is at sea')
  expect(m.voyage.course).toEqual([{ lat: 36, lon: -12 }, { lat: 32.6, lon: -16.95 }])
  expect(m.voyage.at).toEqual({ lat: 34, lon: -14 })
  expect(m.voyage.segIndex).toBe(0)
})

test('merchants lying at one berth are fanned, and the harbour keeps its own dot', () => {
  const second: TrafficFleet = { ...dockedRow, id: 'm-dock-2', name: 'Prova Doca II' }
  const third: TrafficFleet = { ...dockedRow, id: 'm-dock-3', name: 'Prova Doca III' }
  const traffic = mapTrafficOf([dockedRow, second, third])
  const at = traffic.map((t) => (t.kind === 'anchored' ? `${t.at.lat},${t.at.lon}` : 'sailing'))
  expect(new Set(at).size).toBe(3)
  // AND HER PLACE IS HERS: the same three, with one of them gone and a fourth arrived, leave every
  // remaining hull exactly where she was. A slot counted off the served list moved them all.
  const fourth: TrafficFleet = { ...dockedRow, id: 'm-dock-4', name: 'Prova Doca IV' }
  const later = mapTrafficOf([second, fourth, third])
  const placeOf = (rows: ReturnType<typeof mapTrafficOf>, id: string) => {
    const m = rows.find((t) => t.id === id)
    return m && m.kind === 'anchored' ? `${m.at.lat},${m.at.lon}` : null
  }
  expect(placeOf(later, 'm-dock-2')).toBe(placeOf(traffic, 'm-dock-2'))
  expect(placeOf(later, 'm-dock-3')).toBe(placeOf(traffic, 'm-dock-3'))
  // and none of the three is on the chart to be tapped: RESTING MERCHANTS ARE NOT ON THE CHART (owner, 2026-10-13): a merchant in port is counted in her city's tray instead.
  const model = buildChartModel([], [LIS, FNC], [], null, traffic)
  expect(model.traffic).toHaveLength(0)
  for (const t of traffic) {
    if (t.kind !== 'anchored') continue
    expect(hitTest(model, [], project(t.at), 1)?.kind).not.toBe('merchant')
  }
  // THE DOT CITY KEEPS ITS TAP: Lisbon is drawn as a dot, a merchant is moored on it, and a tap on
  // the mark opens the PORT — the hull answers only at the dot's own reach.
  const onLisbon = mapTrafficOf([{ ...dockedRow, roadstead: [LIS.lat, LIS.lon] }])
  const dotModel = buildChartModel([], [LIS, FNC], [], null, onLisbon)
  const atMark = project({ lat: LIS.lat, lon: LIS.lon })
  expect(hitTest(dotModel, [], atMark, 40, [LIS], 20)).toEqual({ kind: 'port', code: 'LIS' })
  // AND THE REACH ITSELF, which the tie above cannot see: a tap BETWEEN the dot's reach and the
  // full mark reach used to open the merchant moored on the city. It now answers nothing, which is
  // the tap landing on open water beside the harbour.
  const berthed = onLisbon[0]
  if (berthed.kind !== 'anchored') throw new Error('the probe merchant lies in port')
  const off = project(berthed.at)
  expect(hitTest(dotModel, [], { x: off.x + 30, y: off.y }, 40, [LIS], 20)).toBeNull()
})

// THE CITY'S PORT TAB (owner, 2026-10-15: *"by clicking on [port] it should show incomming ships,
// resting ships"*). The harbour's ranked list is split by WHERE each merchant is — the one rule,
// src/domain/fleet/where.ts — into In port (soonest rest-end first) and Incoming (soonest ETA
// first); one away on her loop is in neither, and nothing is counted twice.
test("a harbour's merchants split into in port and incoming by the one where-rule", () => {
  const docked = (id: string, doing: MerchantDoing, next_lap_at: string | null = null): PortMerchant => {
    const facts: Omit<TrafficFleet, 'lane'> = dockedRow
    return { ...facts, id, name: `Prova ${id}`, port: 'LIS', next_lap_at, doing, level: 3, stops: ['LIS', 'FNC'] }
  }
  const sailing = (id: string, doing: MerchantDoing, to: string, etaInMs: number): PortMerchant => {
    const { lane: _lane, ...facts } = sailingRow(id, [[38.6, -9.4], [32.6, -16.95]], [36, -12])
    void _lane
    return { ...facts, voyage: { ...facts.voyage!, to, eta: new Date(Date.now() + etaInMs).toISOString() }, doing, level: 3, stops: ['LIS', 'FNC'] }
  }
  const soon = new Date(Date.now() + 60_000).toISOString()
  const later = new Date(Date.now() + 300_000).toISOString()
  const rows = [
    docked('a', 'laid_up', later), docked('b', 'resting', later), docked('c', 'resting', soon), docked('d', 'starting'),
    sailing('e', 'ending', 'LIS', 600_000), sailing('f', 'passing', 'LIS', 120_000), sailing('g', 'away', 'FNC', 60_000),
  ]
  const sides = harbourSides(rows, 'LIS')
  // IN PORT, SOONEST FIRST; a laid-up merchant's hold is not a promise, and `starting` lies here too
  expect(sides.inPort.map((r) => r.id)).toEqual(['c', 'b', 'a', 'd'])
  // INCOMING, SOONEST ARRIVAL FIRST; one bound elsewhere is in neither list
  expect(sides.incoming.map((r) => r.id)).toEqual(['f', 'e'])
  expect(harbourSides([], 'LIS')).toEqual({ inPort: [], incoming: [] })
  // THE PEEK LINE counts everyone the city concerns before the ones lying here — the Port tab's count
  expect(merchantsSummary(rows, 'LIS')).toBe('7 merchants · 4 in port')
  expect(merchantsSummary([sailing('e', 'ending', 'LIS', 1)], 'LIS')).toBe('1 merchant')
  expect(merchantsSummary([], 'LIS')).toBe('')
})

test('an own fleet wins a tie with a merchant; a merchant wins over open water', () => {
  const own: MapFleet = { kind: 'anchored', id: 'own-2', name: 'Gaivota', enduranceDays: 20, at: { lat: 37.1, lon: -11.3 } }
  const traffic = mapTrafficOf([sailingRow('m-1', [[38.6, -9.4], [32.6, -16.95]], [37.1, -11.3])])
  const model = buildChartModel([own], [LIS, FNC], [], null, traffic)
  const at = project({ lat: 37.1, lon: -11.3 })
  expect(hitTest(model, [], at, 1)).toEqual({ kind: 'fleet', id: 'own-2' })
  const alone = buildChartModel([], [LIS, FNC], [], null, traffic)
  expect(hitTest(alone, [], at, 1)).toEqual({ kind: 'merchant', id: 'm-1' })
})

// A HULL IS WEIGHED AGAINST THE NEAREST HARBOUR, NOT THE NAME RULE'S PICK (2026-10-16, found by
// #131). At the globe on a 390 px phone a tap ON Acapulco's dot chose Veracruz by the name rule
// (4.4° off — a named mark within half a touch beats a dot) and then lost to a merchant 0.74° off,
// because the hull was compared with Veracruz's 4.4° and not with Acapulco's 0°. The tap opened
// her. It must open the city — the one the name rule names — and a tap on HER still opens her.
// Moved deliberately 2026-11-15 (#696, the owner: the details stay as long as possible): the middling tier 3 is full
// at every span, so Acapulco wears its name at the globe and is no longer the dot this law needs. The same geometry on
// a tier-2 dot: Accra, Elmina's name 1.25° off (the name rule's pick), a merchant 0.74° south of the dot.
test('a tap on a dot at the globe (Accra) opens the city, not a merchant passing beside it', () => {
  const world: ViewBox = { x: -180, y: -90, width: 360, height: 180 }
  const upp = world.width / 390
  const accra = portAt('ACC')
  const offshore: [number, number] = [accra.lat - 0.74, accra.lon]
  const traffic = mapTrafficOf([sailingRow('m-acc', [[5.375, -0.125], [0, -0.2]], offshore)])
  const ports = mapPortsOf(REAL_PORTS)
  const model = buildChartModel([], ports, [], null, traffic)
  const minTier = minTierForSpan(world.width)
  const named = visiblePorts(ports, model.portRoles, world, minTier)
  const dots = dotPorts(ports, model.portRoles, world, minTier)
  const reach = GLYPH.hitRadius * upp
  const dotReach = GLYPH.dotHitRadius * upp
  // The geometry the bug needs, so this test cannot pass by the world moving under it: Accra is
  // a dot, a named harbour is within half a touch (the name rule picks it), and the merchant is
  // nearer to the thumb than that named harbour.
  expect(dots.map((p) => p.code)).toContain('ACC')
  const at = project(accra)
  const nameRulePick = named
    .map((n) => ({ code: n.code, d: Math.hypot(project(n).x - at.x, project(n).y - at.y) }))
    .sort((a, b) => a.d - b.d)[0]
  expect(nameRulePick.d).toBeLessThanOrEqual(dotReach)
  expect(0.74).toBeLessThan(nameRulePick.d)
  // ON the dot: a harbour, never the hull beside it.
  expect(hitTest(model, named, at, reach, dots, dotReach)).toEqual({ kind: 'port', code: nameRulePick.code })
  // ON the hull: she is nearer than any harbour, so she still answers.
  expect(hitTest(model, named, project({ lat: offshore[0], lon: offshore[1] }), reach, dots, dotReach)).toEqual({
    kind: 'merchant',
    id: 'm-acc',
  })
})

// ── BROWSER ────────────────────────────────────────────────────────────────────────────────────

test.use({ viewport: PHONE })

async function merchantsInView(page: Page): Promise<{ total: number; inView: number; sailing: number }> {
  return page.evaluate(() => {
    const chart = document.querySelector('[data-testid="map-chart"]')!.getBoundingClientRect()
    const hulls = [...document.querySelectorAll('[data-testid="map-merchant"]')]
    let inView = 0
    let sailing = 0
    for (const h of hulls) {
      const r = h.getBoundingClientRect()
      const cx = r.left + r.width / 2
      const cy = r.top + r.height / 2
      if (cx >= chart.left && cx <= chart.right && cy >= chart.top && cy <= chart.bottom) inView++
      if (h.getAttribute('data-merchant-docked') === 'false') sailing++
    }
    return { total: hulls.length, inView, sailing }
  })
}


/**
 * WAIT FOR TWO MERCHANTS ON THE GLASS, PULLING BACK A STEP AT A TIME IF THE SEA HERE IS EMPTY
 * (2026-10-16). Everything near Lisbon SAILS, on the real clock: each tab's first tick settles every
 * voyage-day since the merchants-on world was dumped, so how many hulls stand inside a frame close
 * on Lisbon depends on how many minutes into its shard a test runs. CI run 38784220784 waited 60 s
 * at 1280 and at 1440 with one merchant in view. The spec sets its own precondition instead of
 * assuming the sea's: up to four presses of Zoom out (each a sea-wider frame, where a 320-merchant
 * roster always has ships), and the count asked is still two. Returns how many presses it took, so
 * a caller that needs the opening frame back (a harbour's NAME is tapped on it) presses Zoom in as
 * many times — the zoom is about the glass's centre, so that is the same frame.
 *
 * IN THE REGION THE CALLER WILL USE (2026-10-17). A caller that goes on to TAP a hull passes
 * `TAP_ZONE`, the region `hullInView` hunts in: CI runs 38810111728 and 38831207542 waited for two on
 * the whole glass, found them in the margins, and then threw "no merchant hull on the glass" from
 * the smaller tap zone. The loop itself is ./seaFrame.fixture.ts's, shared with map.hulls.
 */
async function merchantsOnTheGlass(page: Page, zone: GlassZone = WHOLE_GLASS): Promise<number> {
  return pullBackUntilMerchants(page, { zone })
}

/** Back to the frame `merchantsOnTheGlass` started from. */
async function backIn(page: Page, presses: number): Promise<void> {
  for (let i = 0; i < presses; i++) await page.getByLabel('Zoom in').click()
  if (presses > 0) await page.waitForTimeout(800)
}

/** A merchant hull whose centre is on the chart's glass, so a tap can land on it. */
async function hullInView(page: Page, sailing: boolean | null, skip: ReadonlySet<string> = new Set(), floorMs = 0): Promise<string> {
  // OPEN WATER FIRST, THEN ANYWHERE. A hull within a harbour's reach loses the tap to the harbour —
  // correctly — so a hull clear of every mark is the one to aim at. But on a frame where every
  // visible merchant is lying at a quay there is no such hull, and refusing to pick one at all
  // turned a crowded sea into "no merchant hull on the glass" (CI, 2026-10-11). So the clear ones
  // are preferred and the rest are the fallback; `tapHull` proves the tap landed either way.
  //
  // AND WITH TIME LEFT ON HER LEG FIRST (2026-10-20). npcOn.fixture warps every merchant's legs to
  // end at the instant the world is dumped, so every hull on the sea DEPARTED at that instant, and
  // the short hops round Lisbon — the opening frame — end a few minutes later: inside the npc shard.
  // A merchant tapped then can dock during the 30-s wait for her course line, leave the chart (a
  // merchant in port is not drawn, chartModel.ts) and take her line with her. (That was the SUSPECTED
  // cause of the red in 2 local runs of 3 on main, PR #277's comment; the trace of main run
  // 40198593243 showed the actual one — a straight two-vertex leg drew no line at all, fixed in
  // chartModel.ts — on a hull with 77 s still to sail.) The line is drawn only while she is at sea, so the hull aimed at is one whose
  // served eta (`data-merchant-eta`) is more than LEG_LEFT_MS away; a frame with none falls back to
  // `floorMs` — the caller's own floor: the sheet test, which waits 30 s for her line, asks for
  // TRACK_LEFT_MS so the hull it aims at cannot dock mid-wait (and polls until one exists); a
  // caller that only opens a sheet for a picture takes any hull (0), as the clear-of tiers do.
  for (const minLeftMs of [LEG_LEFT_MS, floorMs]) {
    const id =
      (await hullInViewClearOf(page, sailing, skip, 48, minLeftMs)) ||
      (await hullInViewClearOf(page, sailing, skip, 20, minLeftMs)) ||
      (await hullInViewClearOf(page, sailing, skip, 0, minLeftMs))
    if (id) return id
  }
  return ''
}

/** Long enough for everything the sheet test does after the tap, with room to spare. */
const LEG_LEFT_MS = 5 * 60_000
/** The floor: the 30-s wait for her course line, twice over, so the hull aimed at cannot dock inside it. */
const TRACK_LEFT_MS = 60_000

async function hullInViewClearOf(
  page: Page,
  sailing: boolean | null,
  skip: ReadonlySet<string>,
  clearPx: number,
  minLeftMs: number,
): Promise<string> {
  const id = await page.evaluate(
    ({ wantSailing, seen, clear, z, minLeft }) => {
      const chart = document.querySelector('[data-testid="map-chart"]')!.getBoundingClientRect()
      for (const h of document.querySelectorAll('[data-testid="map-merchant"]')) {
        if (wantSailing !== null && (h.getAttribute('data-merchant-docked') === 'false') !== wantSailing) continue
        const mid = h.getAttribute('data-merchant-id')
        if (mid && seen.includes(mid)) continue
        // An empty eta is a hull with no voyage (at anchor): she is going nowhere, so she has time.
        const eta = Number(h.getAttribute('data-merchant-eta') || Infinity)
        if (minLeft > 0 && !(eta - Date.now() > minLeft)) continue
        const r = h.getBoundingClientRect()
        const cx = r.left + r.width / 2
        const cy = r.top + r.height / 2
        // TAP_ZONE (./seaFrame.fixture.ts) — the same region `merchantsOnTheGlass(page, TAP_ZONE)` waits on.
        if (!(cx >= chart.left + z.left && cx <= chart.right - z.right && cy >= chart.top + z.top && cy <= chart.bottom - z.bottom)) continue
        // AND IN OPEN WATER. A hull lying within a harbour's own reach loses the tap to the
        // harbour — correctly: a mark as near as a hull is the city (hitTest.ts, and a berthed
        // merchant answers only at the dot's reach). With 76 fleets on the sea that case is common
        // enough that a spec which ignores it taps a port six times and calls the feature broken.
        // The tie rule has its own unit test; this one is about opening a merchant.
        let nearMark = false
        if (clear > 0) {
          // YOUR OWN FLEETS COUNT AS MARKS HERE. An own fleet wins a tie with a merchant by the
          // chart's own rule (hitTest.ts), so a merchant drifting over Gaivota at her quay cannot
          // be opened — correctly — and a spec that aims there taps the player's own tray six times.
          for (const own of document.querySelectorAll('[data-testid="map-ship"]')) {
            const orr = own.getBoundingClientRect()
            if (orr.width === 0 && orr.height === 0) continue
            const dx = orr.left + orr.width / 2 - cx
            const dy = orr.top + orr.height / 2 - cy
            if (Math.hypot(dx, dy) < clear) { nearMark = true; break }
          }
          if (nearMark) continue
          for (const p of document.querySelectorAll('[data-port-code]')) {
            const pr = p.getBoundingClientRect()
            if (pr.width === 0 && pr.height === 0) continue
            const dx = pr.left + pr.width / 2 - cx
            const dy = pr.top + pr.height / 2 - cy
            if (Math.hypot(dx, dy) < clear) { nearMark = true; break }
          }
        }
        if (!nearMark) return mid
      }
      return null
    },
    { wantSailing: sailing, seen: [...skip], clear: clearPx, z: TAP_ZONE, minLeft: minLeftMs },
  )
  if (!id && skip.size === 0 && clearPx === 0 && minLeftMs === 0) {
    throw new Error(`no ${sailing === null ? '' : sailing ? 'sailing ' : 'docked '}merchant hull on the glass`)
  }
  return id ?? ''
}

/**
 * Open a merchant the record can say something about — one with a LAP AVERAGE on her sheet.
 *
 * The owner read `docs/npc-traders/merchant-sheet-1280.png` on 2026-10-08 and found an earnings
 * sheet showing `0` and `no lap yet`: a true reading of a merchant that had not finished anything,
 * and a useless picture of the feature. The fixture warps a few legs, so WHICH merchants have laps
 * behind them depends on their loops; this tries the hulls on the glass until one of them has a
 * figure, and settles for the last one if none has (the shot is still taken, the test still
 * passes — a screenshot is not an assertion).
 *
 * Returns the id that is open.
 */
async function openMerchantWorthReading(page: Page, sailing: boolean | null, floorMs = 0): Promise<string> {
  const tried = new Set<string>()
  let opened = ''
  // THE LAST HULL WHOSE SHEET DID OPEN, kept when the loop closes it to try another (2026-10-16).
  // The "is there another candidate?" check and the next pass's pick are two reads of a moving sea:
  // PR #130's CI trace shows the sheet OPEN (body visible, no lap average yet), a second hull
  // present at the check, gone 0.4 s later at the pick — and the helper then reported "1 merchant
  // hull(s) were tapped and none opened her sheet", a false account of a working tap. The
  // contract above — settle for the last one if none has a figure — is kept by re-opening her.
  let lastOpened = ''
  let seen = 0
  // WALK THE HULLS, not one hull repeatedly. A tap can be lost to a harbour or to one of your own
  // fleets — both outrank a merchant by the chart's own rule — and no amount of re-aiming at that
  // hull will win it. So each candidate gets a few aims and then the NEXT hull is tried; the first
  // that opens is kept, and the first that ALSO has a lap average to show is preferred, because
  // these screenshots are the record of the feature (the owner read `0 / no lap yet` off one).
  const MAX_HULLS = 8
  for (let attempt = 1; attempt <= MAX_HULLS; attempt++) {
    const id = await hullInView(page, sailing, tried, floorMs)
    if (!id) break
    tried.add(id)
    seen += 1
    if (!(await tapHull(page, id))) continue
    await expect(page.getByTestId('merchant-sheet-body')).toBeVisible({ timeout: 60_000 })
    opened = id
    lastOpened = id
    const lap = await page.getByTestId('merchant-earnings-lap').textContent()
    // a lap average is printed as `≈ <figure>`; the two absences say so in words
    if (lap && lap.includes('≈')) return id
    // Keep this one unless there is another to try: a closed sheet and no candidate left would
    // hand the caller nothing, which is how this helper went red on its first run.
    // AND THE LAST ATTEMPT IS "NO CANDIDATE LEFT" TOO (2026-10-13). PR #94's CI opened the sheet on
    // SEVEN of eight hulls — every tap landed, every sheet rendered (trace of run 38312840082) — but
    // none of the eight had a lap average yet, so the eighth was closed because a ninth hull was on
    // the glass, the loop then ran out, and the helper reported "8 merchant hull(s) were tapped and
    // none opened her sheet": a false account of a working feature. With 837 merchants and the
    // window-capped read (0102) most hulls on the opening frame are on their first lap, which is
    // what made it bite now. The contract in this helper's own doc comment — settle for the last one
    // if none has a figure — is what is kept here; nothing about the assertion is loosened.
    if (attempt === MAX_HULLS || !(await hullInView(page, sailing, tried, floorMs))) break
    await closeOpenTray(page)
    opened = ''
  }
  if (!opened) opened = lastOpened
  if (!opened) {
    if (seen === 0) throw new Error('no merchant hull on the glass to open')
    throw new Error(`${seen} merchant hull(s) were tapped and none opened her sheet`)
  }
  if (!(await page.getByTestId('merchant-sheet').isVisible().catch(() => false))) {
    if (!(await tapHull(page, opened))) throw new Error(`merchant ${opened} would not re-open`)
  }
  await expect(page.getByTestId('merchant-sheet-body')).toBeVisible({ timeout: 60_000 })
  return opened
}

/**
 * Tap a merchant hull where it is drawn NOW, and PROVE the tap landed on her.
 *
 * A hull at sea drifts every frame, so a click aimed at a box measured a moment ago can land beside
 * her — and if she has drifted over one of YOUR fleets, the chart gives the tap to your fleet by its
 * own tie rule (hitTest.ts: an own fleet wins a tie). That is correct behaviour and a race this
 * suite used to lose about one run in five, opening `Gaivota · Lisbon` instead of the sheet. So the
 * tap is AIMED AGAIN at her new place, with whatever else it selected closed first, instead of
 * being asserted once and hoped for.
 */
async function tapHull(page: Page, id: string): Promise<boolean> {
  const sheet = page.getByTestId('merchant-sheet')
  for (let aim = 1; aim <= 3; aim++) {
    const box = await page.locator(`[data-merchant-id="${id}"]`).boundingBox()
    if (!box) return false
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    try {
      await sheet.waitFor({ state: 'visible', timeout: 3_000 })
      return true
    } catch {
      // Something else took the tap. Close it and aim again at where she is NOW — she drifts — but
      // only a few times: if the thing that took it is a harbour or one of your own fleets, which
      // both outrank a merchant by the chart's own rule, aiming at the same hull again will keep
      // losing. The caller moves to a DIFFERENT hull, which is the only thing that can help.
      await closeOpenTray(page)
    }
  }
  return false
}

/** A press on a tray's ✕ that says so within a minute when the tray is stuck, instead of holding a shard for the whole test. */
const CLOSE_MS = 60_000

/**
 * Close whatever tray is open AND WAIT UNTIL IT IS GONE, before the next aim.
 *
 * A side panel slides out for 240 ms before it is gone (Tray.tsx, `leaving`), and for that time three things are true at once:
 * the sheet is still on the page (so "is a merchant sheet visible?" says yes), it takes no tap, and the chart's corner controls
 * still stand shifted to its left edge — over water the hunt for the next hull counts as open (measured at 1,280: with a sheet
 * open or leaving, (865, 165) is `map-view-controls`, which answers no tap; with none it is the sea). Run 43103929440 (npc 1/2,
 * 2026-11-11) hit all three: it closed one sheet, tapped the next hull 174 ms later at (865, 166) — on the controls, so nothing
 * was selected and no card was asked — took the LEAVING sheet for hers, read it, pressed its ✕ as the slide ended ("element was
 * detached from the DOM, retrying", once) and then waited the whole 40-minute test for a tray that was never coming back.
 * Waiting for the tray to be gone is the real condition: the controls are back at the edge and no old sheet can answer for a new one.
 */
async function closeOpenTray(page: Page): Promise<void> {
  const close = page.getByTestId('tray-close')
  if (!(await close.isVisible().catch(() => false))) return
  // a tray that went on its own between the look and the press is closed, which is what was wanted
  await close.click({ timeout: CLOSE_MS }).catch(async (err: unknown) => {
    if ((await close.count()) > 0) throw err
  })
  await expect(close, 'the tray did not go when its ✕ was pressed').toHaveCount(0, { timeout: CLOSE_MS })
}

test('the merchants sail on the chart, and a tap opens a read-only sheet', async ({ page, request, baseURL }) => {
  hiddenAtLaunch('otherShips')  // a test of the other ships' sheet: hidden (UX plan s.7 Map table); the ships stay drawn
  test.setTimeout(600_000)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
  mkdirSync(SHOTS, { recursive: true })
  await serveNpcOn(page)
  await page.goto('map')
  await ready(page)

  // ON THE OPENING FRAME of a Lisbon start: merchant hulls, at sea and at anchor.
  await expect.poll(async () => (await merchantsInView(page)).inView, { timeout: 60_000 }).toBeGreaterThanOrEqual(2)
  const seen = await merchantsInView(page)
  // SINCE 2026-10-14 THE CHART DRAWS ONLY THE MERCHANTS ON THE GLASS (src/chart/shipMarks.ts culls
  // to the view, with the same margin the harbours keep), so the DOM holds the sheet's merchants
  // and not the roster's 800: the honest count is the one in view, and it is at least the two the
  // poll above waited for. `total` ≥ `inView` is the margin.
  expect(seen.inView).toBeGreaterThanOrEqual(2)
  expect(seen.total).toBeGreaterThanOrEqual(seen.inView)
  await page.screenshot({ path: path.join(SHOTS, 'map-merchants-390.png') })

  // A SAILING HULL MOVES between beats (the served segment, drifted by the one clock).
  const sailingId = await hullInView(page, true)
  const hull = page.locator(`[data-merchant-id="${sailingId}"]`)
  const t0 = await hull.getAttribute('transform')
  await expect.poll(async () => hull.getAttribute('transform'), { timeout: 30_000 }).not.toBe(t0)

  // A TAP OPENS THE SHEET — and never the player's own fleet tray. The merchant opened is one with
  // something in her books if any hull on the glass has (the shots below are the feature's record).
  // THE PRECONDITION THE LINE NEEDS, GUARANTEED FIRST: her line is waited for 30 s below, and a
  // merchant that docks inside that wait leaves the chart and takes her line with her. So the hull
  // aimed at has at least TRACK_LEFT_MS to sail — and if the opening frame has none (the fixture
  // warps every leg to end at the dump, so the short hops round Lisbon all end within minutes),
  // the sea is given time to serve one: merchants depart on fresh, longer legs every beat.
  await expect
    .poll(() => hullInView(page, true, new Set(), TRACK_LEFT_MS), {
      timeout: 180_000,
      message: `no sailing merchant hull with ${TRACK_LEFT_MS / 1000} s or more left on her leg came onto the glass`,
    })
    .not.toBe('')
  const openedId = await openMerchantWorthReading(page, true, TRACK_LEFT_MS)
  const sheet = page.getByTestId('merchant-sheet')
  await expect(sheet).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('map-detail-tray')).toHaveCount(0)
  await expect(page.getByTestId('merchant-sheet-body')).toBeVisible({ timeout: 60_000 })
  // her leg is drawn while she is open
  const leftMs = async () =>
    Number((await page.locator(`[data-merchant-id="${openedId}"]`).getAttribute('data-merchant-eta').catch(() => null)) || NaN) - Date.now()
  await expect(
    page.getByTestId('map-merchant-track'),
    `merchant ${openedId}'s leg, with ${Math.round((await leftMs()) / 1000)} s left on it when the wait began`,
  ).toHaveCount(1, { timeout: 30_000 })

  // half: earnings, laps, route, fortune, blurb
  await expect(page.getByTestId('merchant-earnings-day')).toBeVisible()
  await expect(page.getByTestId('merchant-route')).toContainText('→')
  await expect(page.getByTestId('merchant-blurb')).not.toBeEmpty()
  // full: ships, officers, Skills
  await expect(page.getByTestId('merchant-ship-tile').first()).toBeAttached()
  expect(await page.getByTestId('merchant-ship-tile').count()).toBeGreaterThanOrEqual(1)
  // HER SKILLS, as world.npc_fleet_card serves them: the four every company is shown (the skills that need no
  // enrolment, data/skills.json `enrol: none`) plus every skill she HOLDS — S18 (0167) fixed hull-line
  // skills for the English and French houses, so a merchant of those flags shows more than four. Derived
  // from the data and the served levels, never a pinned count (the sheet does not read skills_bite).
  for (const code of ALWAYS_SHOWN_SKILLS) await expect(sheet.getByTestId(`skill-${code}`)).toBeAttached()
  const tiles = sheet.locator('[data-testid^="skill-"]')
  expect(await tiles.count()).toBeGreaterThanOrEqual(ALWAYS_SHOWN_SKILLS.length)
  for (const t of await tiles.all()) {
    const code = ((await t.getAttribute('data-testid')) ?? '').replace(/^skill-/, '')
    if (ALWAYS_SHOWN_SKILLS.includes(code)) continue
    const label = (await t.locator('[aria-label]').first().getAttribute('aria-label')) ?? ''
    expect(label, `${code} is shown though she does not hold it`).toMatch(/level [1-9]d* of/)
  }
  await expect(sheet.getByText('Skills', { exact: true })).toBeAttached()
  await expect(sheet.getByText('Captains', { exact: true })).toBeAttached()
  // READ-ONLY: the tray's own buttons (its handle and its close), and since 2026-10-15 openers of
  // READ panels — her ships (PR #113), her figures and lap pills (0121's trades). None is a verb.
  const labels = await sheet.locator('button').evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label') ?? b.textContent ?? ''))
  // (A SIDE panel has no Resize handle — src/components/ui/Tray.tsx — so only Close is required.)
  expect(labels).toContain('Close')
  for (const l of labels) expect(l).not.toMatch(/\b(Buy|Sell|Sail|Fit|Unfit|Hire|Dismiss|Send|Assign|Save|Delete|Repair|Board)\b/i)
  await page.screenshot({ path: path.join(SHOTS, 'merchant-sheet-peek-390.png') })

  // open it to full (the handle steps the detent from the keyboard) and record the ships, officers, Skills
  const resize = sheet.getByRole('button', { name: 'Resize' })
  if ((await resize.count()) > 0) {
    await resize.press('ArrowUp')
    await resize.press('ArrowUp')
  }
  await page.waitForTimeout(600)
  await page.screenshot({ path: path.join(SHOTS, 'merchant-sheet-full-390.png') })
  // the officers and the company's Skills, further down the same sheet
  await page.locator('[data-testid^="skill-"]').last().scrollIntoViewIfNeeded()
  await page.waitForTimeout(300)
  await page.screenshot({ path: path.join(SHOTS, 'merchant-sheet-officers-skills-390.png') })

  // 0124 — HER SHIP'S PANEL IS YOUR OWN SHIP'S PANEL: one builder (world.ship_view) serves both, so
  // a merchant's hull shows her whole equipment grid — every slot her class has, fitted or empty,
  // counted `n / m` with m the class's slots — and the six combat figures under Speed and Cargo.
  await page.getByTestId('merchant-ship-open').first().click()
  const panel = page.getByTestId('map-ship-panel')
  await expect(panel).toBeVisible({ timeout: 30_000 })
  const equipment = panel.getByTestId('ship-equipment')
  await expect(equipment).toBeVisible()
  const count = (await equipment.locator('h3 + span').textContent()) ?? ''
  const m = /^(\d+) \/ (\d+)$/.exec(count.trim())
  expect(m, `the equipment count reads "${count}"`).not.toBeNull()
  expect(Number(m![2])).toBeGreaterThanOrEqual(1)
  expect(Number(m![1])).toBeLessThanOrEqual(Number(m![2]))
  await expect(equipment.locator('.grid > div')).toHaveCount(Number(m![2]))
  const stats = panel.getByTestId('ship-stats')
  await expect(stats.locator('dt')).toHaveCount(8)
  for (const label of ['Speed', 'Cargo', 'Attack', 'Accuracy', 'Reach', 'Armour', 'Handling', 'Sighting']) {
    await expect(stats.getByText(label, { exact: true })).toBeVisible()
  }
  await page.screenshot({ path: path.join(SHOTS, 'merchant-ship-panel-390.png') })
})

// PORT went under COMMAND on 2026-10-18 (docs/COMMAND_DESK.md D8): PORT's "Merchants in port" section went with it. The map's city panel is the one
// list (COMMAND_DESK D8) — "Porto lists every merchant it concerns … and her row opens her sheet", below.

test.describe('wide', () => {
  test.use({ viewport: { width: 1280, height: 800 } })
  test('the merchants at 1280 × 800, with one open', async ({ page, request, baseURL }) => {
    hiddenAtLaunch('otherShips')  // a test of the other ships' sheet: hidden (UX plan s.7 Map table); the ships stay drawn
    test.setTimeout(600_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
    mkdirSync(SHOTS, { recursive: true })
    await serveNpcOn(page)
    await page.goto('map')
    await ready(page)
    // IN THE TAP ZONE, because the next step taps one (see `merchantsOnTheGlass`).
    await merchantsOnTheGlass(page, TAP_ZONE)
    await page.screenshot({ path: path.join(SHOTS, 'map-merchants-1280.png') })
    // the wide frame sits close on Lisbon: whichever merchant is on the glass, at sea or at anchor —
    // preferring one whose sheet has a lap figure to show (see openMerchantWorthReading)
    await openMerchantWorthReading(page, null)
    await page.waitForTimeout(800)
    await page.screenshot({ path: path.join(SHOTS, 'merchant-sheet-1280.png') })
  })
})

test('with the shipped image (merchants dark) there are no merchant hulls and no merchants in port', async ({ page, request, baseURL }) => {
  test.setTimeout(600_000)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
  await page.goto('map')
  await ready(page)
  await expect(page.getByTestId('map-chart')).toBeVisible({ timeout: 60_000 })
  // longer than one of the shell's 3-s beats, so a traffic read would have landed
  await page.waitForTimeout(7_000)
  await expect(page.getByTestId('map-merchant')).toHaveCount(0)
  // (PORT's "Merchants in port" section went with PORT, 2026-10-18; the map's list is the one list.)
})

test('the eight nation inks exist and stand off the sea', async ({ page, request, baseURL }) => {
  test.setTimeout(300_000)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
  await page.goto('map')
  await ready(page)
  for (const theme of ['dark'] as const) {
    const ratios = await page.evaluate(() => {
      const css = getComputedStyle(document.documentElement)
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 1
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!
      const rgb = (v: string) => {
        ctx.clearRect(0, 0, 1, 1)
        ctx.fillStyle = '#000'
        ctx.fillStyle = v
        ctx.fillRect(0, 0, 1, 1)
        const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
        return [r, g, b].map((c) => {
          const x = c / 255
          return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
        })
      }
      const lum = (v: string) => {
        const [r, g, b] = rgb(v)
        return 0.2126 * r + 0.7152 * g + 0.0722 * b
      }
      const sea = lum(css.getPropertyValue('--color-chart-sea').trim())
      const out: Record<string, number> = {}
      for (const n of ['prt', 'esp', 'nld', 'eng', 'han', 'ita', 'ott', 'east']) {
        const v = css.getPropertyValue(`--color-nation-${n}`).trim()
        if (!v) { out[n] = 0; continue }
        const l = lum(v)
        out[n] = (Math.max(l, sea) + 0.05) / (Math.min(l, sea) + 0.05)
      }
      return out
    })
    for (const [n, ratio] of Object.entries(ratios)) {
      expect(ratio, `${theme}: --color-nation-${n} against the sea`).toBeGreaterThanOrEqual(3)
    }
  }
})

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE CITY'S LIST (owner, 2026-10-11: *"By clicking the city, i get to see what trading ships
// started, resting, ending etc."* · 2026-10-13: *"when i press city … i want there to be a list,
// showing the total level, and its current time till the resting finishes."* · 2026-10-14: *"i
// press a city and i see no ship info. Why did this revert back?"*). A resting merchant is drawn
// nowhere on the chart since 2026-10-13, so the city's tray is the one place she shows on the map
// — and since 0116 she rests two real minutes, so a tray that listed only the merchants LYING in
// the city was blank on almost every city. The tray lists EVERY merchant the harbour's read serves,
// in groups (src/live/merchantGroups.ts), and a city with merchants is never blank.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

/** The PORT TAB's two sections (2026-10-15, owner: *"incomming ships, resting ships"*), split by
 *  where each merchant IS (src/live/merchantGroups.ts `harbourSides`), with the served words a
 *  merchant in each may carry. Away merchants are in neither. */
const GROUPS = [
  { id: 'map-harbour-in-port', heading: 'In port', words: ['Laid up', 'Resting', 'Starting', 'Passing'] },
  { id: 'map-harbour-incoming', heading: 'Incoming', words: ['Ending', 'Passing'] },
] as const

/**
 * THE NAMED HARBOURS ON THE GLASS, where each one's name is drawn — the tap targets a player has.
 */
async function harbourLabels(page: Page): Promise<{ id: string; x: number; y: number }[]> {
  const labels = await page.evaluate(() =>
    [...document.querySelectorAll('[data-label-id^="port:"]')].map((e) => {
      const r = e.getBoundingClientRect()
      return { id: e.getAttribute('data-label-id') ?? '', x: r.x + r.width / 2, y: r.y + r.height / 2 }
    }),
  )
  expect(labels.length, 'no harbour is named on the opening frame').toBeGreaterThan(0)
  return labels
}

async function closeTray(page: Page): Promise<void> {
  const x = page.getByTestId('tray-close')
  if (await x.isVisible().catch(() => false)) await x.click({ timeout: CLOSE_MS })
  await page.waitForTimeout(300)
}

/**
 * Tap ONE named harbour and read its tray (a side panel, its whole height: no press stands it at half).
 *
 *   'listed'  the city's tray is open with its merchant list on the glass
 *   'empty'   the city's tray is open and no list came (nobody's loop calls here)
 *   'taken'   the tap never opened the CITY: a merchant hull drifting over her mark, or one of your
 *             own fleets, won it by the chart's own tie rule (hitTest.ts) — three aims, a second
 *             apart, because a sailing hull moves on. Correct behaviour, not a defect, and it
 *             happened locally for Cadiz with `Flotte de Nantes` passing over the name.
 *
 * AIMED AT THE MARK, NOT AT THE MIDDLE OF THE WORD (2026-10-20). The press is on
 * `[data-port-mark][data-port-code=…]`, the triangle itself, re-read before every aim; the label's
 * box is the fallback for a harbour whose mark is not on the glass. The word was the target until
 * today, and the centre of a LONG word sits out on open water beside the mark — which is how CI run
 * 38776868688 opened "28.1°N 13.9°W · Open sea" off the Canaries for a city. That tap used to be
 * rescued by accident: open water wore a tray, a tray is a `CHART_CHROME` box, the label planner
 * keeps names out of those boxes (src/chart/useChartSurface.ts `useChromeBoxes`), so the miss MOVED
 * the word and the next aim landed somewhere else. Row 172 (the owner: *"I want to just move
 * around"*) made a single press on open water open nothing, which is right, and took that accident
 * away with it: three aims at one patch of water are three misses. The mark is what the player
 * presses and what hitTest.ts resolves, so it is what this drive presses.
 *
 * The caller decides what each means: for the fixture's harbour 'taken' and 'empty' are failures
 * it states; for a sweep they are a harbour that is not the city's to answer this second.
 */
async function openHarbour(
  page: Page,
  label: { id: string; x: number; y: number },
): Promise<'listed' | 'empty' | 'taken'> {
  const tray = page.getByTestId('map-detail-tray')
  const send = page.getByTestId('map-send-fleet')
  for (let aim = 1; aim <= 3; aim++) {
    await closeTray(page)
    // WHERE THE MARK IS NOW, every aim — the rule `tapHull` keeps for a drifting hull ("aim again
    // at where she is NOW"), and the header says why it is the MARK and not the word. Re-read each
    // time because the chart is alive: opening and closing a tray re-places every name through the
    // chrome boxes, and a go-to or a resize moves the marks themselves, while `harbourLabels`
    // measured its boxes once before the first tray was ever opened.
    //
    // THE COPY THE EYE IS ON (2026-10-14, the continuous chart): a harbour is drawn once per copy
    // of the sheet, so there can be two marks with one code. Only the ones ON the glass are
    // candidates, and of those the nearest to where her name was is hers.
    const at = await page.evaluate(
      ({ id, hint }: { id: string; hint: { x: number; y: number } }) => {
        const glass = document.querySelector('[data-testid="map-chart"]')?.getBoundingClientRect()
        if (!glass) return null
        const centre = (el: Element) => {
          const r = el.getBoundingClientRect()
          return r.width > 0 && r.height > 0 ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null
        }
        const onGlass = (p: { x: number; y: number } | null) =>
          !!p && p.x > glass.left && p.x < glass.right && p.y > glass.top && p.y < glass.bottom
        const code = id.slice('port:'.length)
        // The mark's group is concentric about the harbour's own point — the halo, the triangle and
        // the great-port ring are all drawn on it — so the box's centre IS the point.
        const marks = [...document.querySelectorAll(`[data-port-mark][data-port-code="${code}"]`)]
          .map(centre)
          .filter(onGlass) as { x: number; y: number }[]
        if (marks.length > 0) {
          marks.sort((a, b) => Math.hypot(a.x - hint.x, a.y - hint.y) - Math.hypot(b.x - hint.x, b.y - hint.y))
          return marks[0]
        }
        // No mark on the glass (she has been panned off, or is drawn as nothing at this zoom): the
        // word is the only target left, which is what this helper aimed at before today.
        const label = document.querySelector(`[data-label-id="${id}"]`)
        const word = label ? centre(label) : null
        return onGlass(word) ? word : null
      },
      { id: label.id, hint: { x: label.x, y: label.y } },
    )
    if (!at) {
      await page.waitForTimeout(1_000)
      continue
    }
    await page.mouse.click(at.x, at.y)
    // the city's tray, with its one control — anything else that opened took the tap
    // A CITY, NOT A POINT OF WATER (2026-10-16). Open sea wears the same tray and the same `Send
    // fleet` press, so those two alone took a tap that fell on WATER beside a long name (CI run
    // 38776868688: "28.1°N 13.9°W · Open sea" off the Canaries) for a city — which then never
    // answered with a harbour list. Only a city has `HQ here`; anything else took the tap.
    const city = await send.waitFor({ state: 'visible', timeout: 2_000 }).then(() => true, () => false)
    const hqHere = tray.getByTestId('map-hq-here')
    if (city && (await tray.isVisible()) && (await hqHere.isVisible())) {
      // THE PANEL IS A SIDE PANEL, its whole height at once (Tray `side`): the harbour's list is read without a press. `Send fleet`
      // opens the one Send sheet now (owner row 406, Leg 4), no longer the panel's own fold, so it is not pressed here.
      // THE HARBOUR'S READ IS WAITED FOR UNTIL IT ANSWERS, not for a fixed 8 s (2026-10-16). Until
      // it lands the tray shows a placeholder (`map-harbour-loading`), and only an ANSWER prints the
      // list or "No ships in port or bound here." The fixed wait was the flake on PR #130 and #131:
      // each tab's first reads run `tick_arrivals` over every voyage-day since the merchants-on
      // world was dumped, so the read slows as a shard goes on, and an unanswered read was being
      // reported as "Porto's tray lists no merchants". A city nobody's loop calls at still answers
      // with no list at all — 'empty' now means exactly that.
      // (`data-landed`: your own fleets are listed before the merchants' read answers, so a list
      // on the glass is not yet the answer either.)
      const answer = page.locator('[data-testid="map-harbour"][data-landed="true"], [data-testid="map-harbour-empty"]')
      await answer.first().waitFor({ state: 'visible', timeout: 60_000 })
      return (await page.getByTestId('map-harbour').isVisible()) ? 'listed' : 'empty'
    }
    await page.waitForTimeout(1_000)
  }
  return 'taken'
}

/**
 * THE FIXTURE'S HARBOUR — Porto, where tests/npcOn.fixture.ts put `RESTING_AT_PORTO` to rest with
 * a known rest end. Its name must be on the opening frame (it is, at 390 and at 1440: the frame is
 * built on your fleet at Lisbon), and it must not be under your own fleet's mark, which wins the tap
 * (hitTest.ts) — which is why the fixture chose Porto and not Lisbon. A frame without Porto's name
 * is a failed precondition and says so; it is never a pass.
 */
async function openPorto(page: Page): Promise<void> {
  const porto = (await harbourLabels(page)).find((l) => l.id === `port:${RESTING_PORT_CODE}`)
  if (!porto) throw new Error(`Porto (port:${RESTING_PORT_CODE}) is not named on the opening frame — the fixture rests ${RESTING_AT_PORTO} there`)
  const opened = await openHarbour(page, porto)
  if (opened === 'taken') throw new Error(`Porto's name could not be tapped: a hull or a fleet took the tap three times running`)
  if (opened === 'empty') throw new Error(`Porto's tray lists no merchants, but the fixture rests ${RESTING_AT_PORTO} there`)
}

/** Every row of one group section as the things a player reads on it. */
/** One merchant row as the list prints it. */
type Row = { name: string; level: string; doing: string; rest: string | null }

/**
 * THE LIST, READ BACK AS ITS CONTRACT: the groups that are printed stand in the server's rank with
 * no empty one among them; every row carries a level (0113) and a word that belongs to its group;
 * a resting merchant carries the time her rest ends and a laid-up one does not; in port the soonest
 * stands first; each heading's count is its rows; the head's count is every row. Holds for ANY
 * harbour with merchants — nothing here needs a particular merchant to be anywhere. Returns the
 * rows, grouped, for the caller.
 */
async function readCityList(page: Page, city: string) {
  const list = page.getByTestId('map-harbour')
  await expect(list).toBeVisible()
  // ONE SNAPSHOT OF THE WHOLE LIST, then every assertion on it. The npc clock is on, so the merchants sail
  // while a test reads: any two reads taken apart can disagree (2026-10-19: rows outside a section 13 vs 12,
  // a heading 5 vs 4, the head line's in-port count). The markup is one React commit; one synchronous read
  // of the DOM sees one commit, so the contract is checked against a single moment.
  const snap = await page.evaluate((ids: string[]) => {
    const rowOf = (row: Element) => {
      const read = (id: string) => (row.querySelector(`[data-testid="${id}"]`)?.textContent ?? '').trim()
      return {
        name: read('merchant-row-name'),
        level: read('merchant-row-level'),
        doing: read('merchant-row-doing'),
        rest: row.querySelector('[data-testid="merchant-row-rest"]') ? read('merchant-row-rest') : null,
      }
    }
    const listEl = document.querySelector('[data-testid="map-harbour"]')
    return {
      sections: ids.map((id) => {
        const el = document.querySelector(`[data-testid="${id}"]`)
        if (!el) return null
        return {
          id,
          h2: (el.querySelector('h2')?.textContent ?? '').trim(),
          count: (el.querySelector('[data-testid="map-harbour-count"]')?.textContent ?? '').trim(),
          own: el.querySelectorAll('[data-testid="map-harbour-own"]').length,
          rows: [...el.querySelectorAll('[data-testid="merchant-row"]')].map(rowOf),
        }
      }),
      all: listEl ? listEl.querySelectorAll('[data-testid="merchant-row"]').length : 0,
      // 2026-11-23 (visual overhaul slice 4): the head says its counts as a sail and an anchor with their figures; the numbers are
      // read off the unit's own data, its words off its accessible name
      head: (() => {
        const e = document.querySelector('[data-testid="map-place-merchants"]')
        return e ? { all: Number(e.getAttribute('data-all')), inPort: Number(e.getAttribute('data-in-port')), words: e.getAttribute('aria-label') ?? '' } : null
      })(),
    }
  }, GROUPS.map((g) => g.id))

  const printed: { heading: string; rows: Row[] }[] = []
  for (const [i, g] of GROUPS.entries()) {
    const sec = snap.sections[i]
    if (!sec) continue
    const rows = sec.rows
    expect(rows.length, `${city}: the ${g.heading} group is printed with nobody in it`).toBeGreaterThanOrEqual(1)
    expect(sec.h2).toBe(g.heading)
    // the heading counts every row in it — your own fleets (map-harbour-own) and the merchants
    expect(sec.count, `${city}: the ${g.heading} heading counts every row under it`).toBe(String(rows.length + sec.own))
    for (const r of rows) {
      expect(r.level, `${city}: the level of ${r.name}`).toMatch(/^\d+$/)
      expect(g.words as readonly string[], `${city}: "${r.doing}" on ${r.name} is not a ${g.heading} word`).toContain(r.doing)
      if (r.doing === 'Resting') {
        // `2 h 14 min`, `4.7 min`, or `ends soon` — src/lib/format's one real-span spelling.
        expect(r.rest, `${city}: ${r.name} is resting with no time`).toMatch(/(\d+ h( \d+ min)?|\d+(\.\d)? min|ends soon)/)
      }
      if (r.doing === 'Laid up') expect(r.rest, `${city}: a laid-up merchant's hold is not a promise`).toBeNull()
    }
    if (g.id === 'map-harbour-in-port') {
      // SOONEST FIRST: a row without a time never stands above one with.
      const timed = rows.map((r) => (r.rest ? '1' : '0')).join('')
      expect(timed, `${city}: a row without a time stands above one with`).not.toMatch(/01/)
    }
    printed.push({ heading: g.heading, rows })
  }
  // THE GROUPS STAND IN THE SERVER'S RANK — the order GROUPS lists them, which is 0104's.
  const order = printed.map((p) => GROUPS.findIndex((g) => g.heading === p.heading))
  expect(order).toEqual([...order].sort((a, b) => a - b))
  // Every row stands in a section; the head line's in-port count is the In port section's — one
  // rule (`harbourSides`) for both. The head still counts every merchant the city concerns, the
  // ones away on their loops too, so it is at least the rows listed.
  expect(snap.all, `${city}: rows outside every section`).toBe(printed.reduce((n, p) => n + p.rows.length, 0))
  expect(snap.all, `${city}: a list with no rows`).toBeGreaterThanOrEqual(1)
  const inPort = printed.find((p) => p.heading === 'In port')?.rows.length ?? 0
  const head = snap.head?.all ?? 0
  expect(head, `${city}: the head counts fewer merchants than the tab lists`).toBeGreaterThanOrEqual(snap.all)
  expect(snap.head?.inPort ?? 0, `${city}: the head's in-port figure is the In port section's`).toBe(inPort)
  if (inPort > 0) expect(snap.head?.words).toContain(`· ${inPort} in port`)
  else expect(snap.head?.words ?? '').not.toContain('in port')
  return printed
}

test('Porto lists every merchant it concerns, grouped — the fixture\'s resting one with the time her rest ends — and her row opens her sheet', async ({
  page,
  request,
  baseURL,
}) => {
  hiddenAtLaunch('otherShips')  // a test of the other ships' sheets / the city tray's list of them: hidden (UX plan s.7 Map table)
  test.setTimeout(600_000)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
  mkdirSync(SHOTS, { recursive: true })
  await serveNpcOn(page)
  await page.goto('map')
  await ready(page)
  await backIn(page, await merchantsOnTheGlass(page))

  // THE PRECONDITION IS THE FIXTURE'S, NOT THE CLOCK'S: Porto has RESTING_AT_PORTO at rest with
  // six hours on her hold, whatever the other merchants are doing this minute.
  await openPorto(page)
  await expect(page.getByTestId('map-place-name')).toHaveText('Porto')
  const printed = await readCityList(page, 'Porto')
  expect(printed[0].heading, 'the In port group stands first').toBe('In port')
  const resting = printed[0].rows.find((r) => r.name === RESTING_AT_PORTO)
  expect(resting, `${RESTING_AT_PORTO} is not in Porto's In port group: ${JSON.stringify(printed[0].rows)}`).toBeTruthy()
  expect(resting?.doing).toBe('Resting')
  // Hours, not minutes: the hold was written six hours out when the world was built, and a kept
  // world is at most ninety minutes old (NPC_ON_MAX_AGE_MS) — so at least 4 h 30 min remain.
  expect(resting?.rest, 'the time her rest ends').toMatch(/^\d+ h( \d+ min)?$/)
  expect(Number((resting?.rest ?? '0').split(' ')[0]), 'hours left on her rest').toBeGreaterThanOrEqual(4)
  // THE SEND is still here: the panel's one press opens the Send sheet (owner row 406, Leg 4; its list of fleets is the sheet's).
  await expect(page.getByTestId('map-send-fleet')).toBeVisible()
  await page.screenshot({ path: path.join(SHOTS, 'city-tray-half-390.png') })

  // HER ROW OPENS THE SAME READ-ONLY SHEET a hull on the water opens — and a resting merchant is
  // served by the harbour and not by the sea window, so this is the one way to reach her from the
  // map. The sheet's level is the number the row printed.
  const row = page.getByTestId('map-harbour-in-port').getByTestId('merchant-row').filter({ hasText: RESTING_AT_PORTO })
  await expect(row).toHaveCount(1)
  const level = ((await row.getByTestId('merchant-row-level').textContent()) ?? '').trim()
  await row.click()
  await expect(page.getByTestId('merchant-sheet')).toBeVisible()
  await expect(page.getByTestId('map-detail-tray')).toHaveCount(0)
  await expect(page.getByTestId('merchant-sheet-name')).toHaveText(RESTING_AT_PORTO, { timeout: 60_000 })
  await expect(page.getByTestId('merchant-sheet-body')).toBeVisible({ timeout: 60_000 })
  await expect(page.getByTestId('merchant-level')).toContainText(level)
  // her sheet flies her country's flag (moved here from flags.spec 2026-10-18: PORT's merchant list went
  // with PORT, and this is the one list a merchant's sheet opens from)
  await expect(page.getByTestId('merchant-sheet-flag').locator('img[data-testid="flag"]').first()).toBeVisible({ timeout: 60_000 })
  await page.screenshot({ path: path.join(SHOTS, 'city-tray-merchant-from-list-390.png') })
})

// THE REGRESSION THE OWNER HIT (2026-10-14). On main the list was `map-resting` — the merchants
// LYING in the city and nothing else — and it rendered NOTHING for a city whose merchants were all
// at sea, which with a two-minute rest is almost every city. This sweep fails there, on Porto at
// the latest. It asserts NOTHING about which cities have whom this minute: every named harbour on
// the frame is opened, and each one that has merchants must print them all, grouped, never blank.
// (Which harbours have nobody in port is the clock's business; the unit test above proves a list
// of merchants all at sea is still a list. The at-sea shot is taken if the frame offers one — a
// screenshot is a record, not an assertion.)
test('every named harbour with merchants lists them all, grouped, never blank', async ({ page, request, baseURL }) => {
  hiddenAtLaunch('otherShips')  // a test of the other ships' sheets / the city tray's list of them: hidden (UX plan s.7 Map table)
  test.setTimeout(600_000)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
  mkdirSync(SHOTS, { recursive: true })
  await serveNpcOn(page)
  await page.goto('map')
  await ready(page)
  await backIn(page, await merchantsOnTheGlass(page))

  const listed: string[] = []
  let atSeaShot = false
  // Every named harbour, Lisbon too: since 2026-10-15 a fleet DOCKED in a harbour yields the tap to
  // it (hitTest.ts), so Lisbon's label opens the city with your fleet first in its Port tab.
  for (const l of await harbourLabels(page)) {
    if ((await openHarbour(page, l)) !== 'listed') continue
    const printed = await readCityList(page, l.id)
    listed.push(l.id)
    if (!atSeaShot && !printed.some((p) => p.heading === 'In port')) {
      await page.screenshot({ path: path.join(SHOTS, 'city-tray-at-sea-390.png') })
      atSeaShot = true
    }
  }
  // At least Porto, by the fixture; the rest is whatever the frame named.
  expect(listed, 'no named harbour listed a merchant').toContain(`port:${RESTING_PORT_CODE}`)
})

test.describe('wide city tray', () => {
  test.use({ viewport: { width: 1440, height: 900 } })
  test('the city tray at 1440 × 900 lists the merchants in their groups', async ({ page, request, baseURL }) => {
    hiddenAtLaunch('otherShips')  // a test of the other ships' sheets / the city tray's list of them: hidden (UX plan s.7 Map table)
    test.setTimeout(600_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
    mkdirSync(SHOTS, { recursive: true })
    await serveNpcOn(page)
    await page.goto('map')
    await ready(page)
    await backIn(page, await merchantsOnTheGlass(page))
    await openPorto(page)
    const printed = await readCityList(page, 'Porto')
    expect(printed[0].rows.map((r) => r.name)).toContain(RESTING_AT_PORTO)
    await page.waitForTimeout(600)
    await page.screenshot({ path: path.join(SHOTS, 'city-tray-half-1440.png') })
  })
})
