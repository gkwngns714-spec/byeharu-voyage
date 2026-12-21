// ═══════════════════════════════════════════════════════════════════════════════════════════════
// WHAT DID THEY TAP — nearest wins, decided in ONE place.
//
// THE BUG THIS EXISTS TO PREVENT. The obvious way to make a glyph tappable is to give each one an
// invisible 44 px circle (the mobile touch floor) and let the browser sort it out. Measured on the
// opening view of a 390 px phone, the chart shows 38.7° across, so one pixel is 0.099° — and Cádiz
// to Sevilla is 54 nm, about 9 px. Every one of those 44 px circles overlaps three of its
// neighbours, and which port you get is decided by SVG paint order, not by where your thumb is.
// A player would tap Cádiz and open Sevilla, at the default zoom, on the commonest phone width.
//
// So the map does not hit-test with elements at all. One pure function takes the point the thumb
// landed on and returns the nearest thing to it, or nothing. Nearest is nearest at every zoom, and
// there is no paint order to lose to.
//
// A FLEET DOCKED IN A HARBOUR YIELDS TO THAT HARBOUR (owner, 2026-10-15). Her hull is drawn ON the
// harbour's mark, so the two are one target; until 2026-10-15 the fleet won that tie, and a player
// with a fleet in Lisbon could never open Lisbon — the city panel and its Market | Port | Inn
// tabs. Now the CITY opens, and she stands first in its Port tab (CityHarbour.tsx), a tap from
// her own panel; the Fleets corner opens her directly too. Anywhere else her hull wins a tie as
// before: a fleet at an open anchor, or at sea, or nearer to the thumb than the harbour is.
//
// TIES BETWEEN TWO HARBOURS are broken by the harbour, never by the array. Two ports exactly
// equidistant from a thumb used to be resolved by whichever came first in `ports` — which is seed
// order, i.e. the same "decided by something that is not where your thumb is" this file exists to
// abolish, one layer down from paint order. So: the GREATER harbour wins (`sizeTier` — it is drawn
// bigger and firmer, so it is the one the eye was on), and if they rank equally the lower `code`
// wins, which is a fact about the world and cannot be reordered by a later read. It matters more
// since the reach grew to 38 px (./glyphs.ts): more pairs are inside it at once.
//
// A DOT IS A CITY TOO (row 104, 2026-09-18), AT A SHORTER REACH. The names keep the full reach
// (`GLYPH.hitRadius`, mark + gap + word); a dot answers only within `GLYPH.dotHitRadius` — half
// a touch — because there is nothing beside it to aim at. Between a name and a dot both within
// their reach: the name wins outright when the thumb is within half a touch of its MARK, else
// the nearer of the two. So the owner's zoomed-out tap on a lone dot opens that city instead of
// the sea's coordinates, and the Cádiz/Sanlúcar theft (a dot 5 px north of the mark, nearer to
// the WORD "Cadiz" than the mark it names, row 94) cannot recur: that tap is well within half a
// touch of Cádiz's mark, so Cádiz it is.
//
// This is selection, and selection is a VIEW change (DESIGN §E.5). It cannot issue an order — the
// only value it can return is a `MapSelection`, which is a name, not a verb.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

import { project, shortLonDelta, type Point } from '../lib/geo'
import type { ChartModel } from './chartModel'
import type { MapPort, MapSelection } from './mapTypes'
import { boxDistance, onPlacedName, type PlacedName } from './placedNames'

/** Chart-unit distance, east–west THE SHORT WAY ROUND (2026-10-14, the continuous chart): a tap
 *  at 179.9°W is 0.2° from a harbour at 179.9°E, on whichever copy of the sheet either was drawn.
 *  `shortLonDelta` is the one modular rule (src/lib/geo), and x IS longitude on this projection. */
function distance(a: Point, b: Point): number {
  return Math.hypot(shortLonDelta(b.x, a.x), a.y - b.y)
}

/**
 * The nearest fleet or port to `at`, within `radius`. All three are in CHART UNITS — the caller
 * converts the touch reach from pixels (`GLYPH.hitRadius`, derived there and measured), so the
 * reach stays the same number of SCREEN pixels at every zoom while the paper under it scales.
 *
 * `ports` is the FULL half of the sheet (chartModel.visiblePorts — the marks that wear a name and
 * their roads), within `radius`. `dots` is the other half (chartModel.dotPorts), within
 * `dotRadius` — a smaller reach, because a dot has no name beside it to aim at — and behind a
 * name whose mark is within `dotRadius` of the thumb (see the header). A port not on the sheet at all is not tappable, which is the only
 * answer that can never surprise anyone: with 224 harbours in the table, hit-testing ports the
 * player cannot see would open a detail card for a mark that is not there.
 *
 * Returns `null` when the tap landed on open water, which clears the selection: tapping the sea to
 * dismiss is the gesture every map has, and it costs nothing.
 */
export function hitTest(
  model: ChartModel,
  ports: readonly MapPort[],
  at: Point,
  radius: number,
  dots: readonly MapPort[] = [],
  dotRadius = 0,
  /** THE MERCHANTS ACTUALLY DRAWN (2026-10-14, ./shipMarks.ts): on a wide sheet the merchants are
   *  thinned to one per cell, and a hull that is not on the paper is not a thing a tap can mean —
   *  the same rule the ports keep ("a port not on the sheet at all is not tappable"). Defaults to
   *  the whole list for a caller that draws everything. */
  traffic: ChartModel['traffic'] = model.traffic,
  /** THE HARBOUR NAMES AS DRAWN (2026-10-18, ./placedNames.ts) — each name's box, flag and letters,
   *  in chart units on the copy it was drawn on. A tap inside one is that harbour, before any
   *  reach is weighed: the name is the thing the thumb was on, and its far end lies beyond the
   *  mark's reach on a long name (PR #198 measured taps on a name's tail opening open water). */
  names: readonly PlacedName[] = [],
  /** THE HARBOUR IN HAND (2026-11-25): its name is drawn over everything, so on its letters nothing under them is seen. On a phone
   *  "Cadiz" stood over Dublin's mark (the same longitude, 15 px north), and a second press on the word opened Dublin. */
  held: string | null = null,
): MapSelection {
  // ON A NAME, OR WITHIN ITS FEW PIXELS OF MARGIN (./placedNames.ts: a tap just under "Gibraltar" was nearer Ceuta's mark and
  // opened Ceuta). Where two margins meet, the name whose box is nearer wins; inside a box the distance is 0.
  let onName: { code: string; d: number; pad: number } | null = null
  for (const n of names) {
    if (!onPlacedName(n, at)) continue
    const d = boxDistance(n.box, at)
    if (!onName || d < onName.d) onName = { code: n.code, d, pad: n.pad ?? 0 }
  }
  // ANOTHER HARBOUR'S OWN MARK, DEAD UNDER THE THUMB, IS THAT HARBOUR (2026-11-16). Since the names grew (2026-11-15) a word can lie
  // over a neighbour's mark: at 44 % on a phone "Santa Cruz de Tenerife" is set under Las Palmas's mark and a press ON that mark
  // opened Tenerife; one step out, Safi's word took it (tests/map.routebuilder.spec.ts, red since). A press within the names' own
  // margin (5 px, `pad`) of a full mark's centre is on the mark, whoever's letters run across it; anywhere else on the word the
  // name still answers. Only the full half is asked: a dot stays behind the names (the Cádiz/Sanlúcar rule in the header).
  if (onName && onName.d === 0 && onName.code === held) return { kind: 'port', code: onName.code }
  if (onName && onName.pad > 0) {
    const mark = nearestOf(ports, at, onName.pad)
    if (mark && mark.port.code !== onName.code) return { kind: 'port', code: mark.port.code }
  }
  // ON THE LETTERS' OWN BOX the name is the thing the thumb was on, whatever lies near.
  if (onName && onName.d === 0) return { kind: 'port', code: onName.code }
  // IN THE MARGIN ONLY (2026-11-16): the margin exists to settle a name against ANOTHER HARBOUR'S MARK. A hull that lies there,
  // under the thumb, is still the hull: a cargo ship a few miles out of Seville, standing just past the end of the word
  // "Seville", could not be pressed at all at any zoom (tests/battle.live.spec.ts, red from the day the margin came). So in the
  // margin a fleet or a merchant within HALF A TOUCH of the thumb and nearer than every harbour's mark answers first (the rule
  // every other press on the sheet has); with none, the margin's name answers as before.
  const margin = onName !== null
  const hullReach = margin ? (dotRadius > 0 ? Math.min(radius, dotRadius) : radius / 2) : radius
  let nearestFleet: { id: string; d: number; dockedAt: string | null } | null = null
  for (const f of model.fleets) {
    const d = distance(project(f.at), at)
    if (d <= hullReach && (!nearestFleet || d < nearestFleet.d)) nearestFleet = { id: f.fleet.id, d, dockedAt: f.dockedAtCode }
  }

  const named = nearestOf(ports, at, radius)
  const dot = nearestOf(dots, at, dotRadius)
  // A name within HALF A TOUCH of its mark is what the thumb meant, whatever dot is nearer (the
  // Cádiz/Sanlúcar theft: the name's word lies to the right of the mark, the dot 5 px north).
  // Beyond that — the thumb out on the tail of a word, or in open water inside the name's wide
  // reach — a dot under it is the nearer thing, and the nearer thing wins as it does everywhere.
  const nearestPort = !dot ? named : !named ? dot : named.d <= dotRadius || named.d <= dot.d ? named : dot
  // HOW FAR THE NEAREST HARBOUR IS — named or dot, whichever is nearer — which is what a hull is
  // weighed against. The name rule above decides WHICH harbour a harbour-tap opens; it is not the
  // distance to "a harbour". Weighing a hull against the name rule's pick let a thumb ON a dot lose
  // to a passing ship (2026-10-16: at the globe a tap on Acapulco's dot chose Veracruz, 4.4° off, by
  // the name rule, and a merchant 0.74° off then beat 4.4° — the tap opened her, not the city).
  const harbourD = !named ? dot?.d : !dot ? named.d : Math.min(named.d, dot.d)

  // THE ONE RULE (header): her hull on the mark of the harbour she is docked in is that harbour.
  const docksHere =
    nearestFleet !== null && ((nearestPort !== null && nearestFleet.dockedAt === nearestPort.port.code) || (onName !== null && nearestFleet.dockedAt === onName.code))
  if (nearestFleet && !docksHere && (harbourD === undefined || nearestFleet.d <= harbourD)) {
    return { kind: 'fleet', id: nearestFleet.id }
  }
  // 0099 — A MERCHANT, by the same reach, AFTER your fleets (one of yours already won any tie
  // above) and only when nearer than the nearest harbour: a merchant at anchor lies at the roads,
  // a few pixels off the port's mark, and a tap ON the mark still means the port.
  // A MERCHANT LYING AT A DOT CITY'S BERTH ANSWERS AT THE DOT'S OWN REACH (2026-10-10). At wide
  // zooms her 13-px hull covers the harbour's dot completely, and she carried the full mark reach
  // while the dot answered only within half a touch — so she took taps plainly meant for the city
  // she is moored at. Named harbours are unaffected: they answer at the full reach themselves.
  const dotCodes = new Set(dots.map((p) => p.code))
  let nearestMerchant: { id: string; d: number } | null = null
  for (const t of traffic) {
    const d = distance(project(t.at), at)
    const berthed = t.merchant.docked && t.merchant.berthCode !== null && dotCodes.has(t.merchant.berthCode)
    const reach = Math.min(hullReach, berthed && dotRadius > 0 ? Math.min(radius, dotRadius) : radius)
    if (d <= reach && (!nearestMerchant || d < nearestMerchant.d)) nearestMerchant = { id: t.fleet.id, d }
  }
  if (nearestMerchant && (harbourD === undefined || nearestMerchant.d < harbourD)) {
    return { kind: 'merchant', id: nearestMerchant.id }
  }
  if (onName) return { kind: 'port', code: onName.code }
  if (nearestPort) return { kind: 'port', code: nearestPort.port.code }
  return null
}

/** The nearest of `ports` to `at` within `radius`, ties broken by `beats` — the one rule for
 *  choosing among harbours, asked of the named half and then of the dots. */
function nearestOf(ports: readonly MapPort[], at: Point, radius: number): { port: MapPort; d: number } | null {
  let nearest: { port: MapPort; d: number } | null = null
  for (const p of ports) {
    const d = distance(project(p), at)
    if (d > radius) continue
    if (!nearest || d < nearest.d || (d === nearest.d && beats(p, nearest.port))) nearest = { port: p, d }
  }
  return nearest
}

/** Which of two EXACTLY equidistant harbours the tap meant — see the header. Never consulted for
 *  anything else: a nearer port has already won on distance before this is asked. */
function beats(candidate: MapPort, held: MapPort): boolean {
  if (candidate.sizeTier !== held.sizeTier) return candidate.sizeTier > held.sizeTier
  return candidate.code < held.code
}

/** Tapping the thing that is already selected clears it — one gesture, both directions, so nothing
 *  can get stuck open on a phone. */
export function toggleSelection(current: MapSelection, next: MapSelection): MapSelection {
  if (!next) return null
  if (current && current.kind === next.kind) {
    if (current.kind === 'fleet' && next.kind === 'fleet' && current.id === next.id) return null
    if (current.kind === 'port' && next.kind === 'port' && current.code === next.code) return null
    if (current.kind === 'merchant' && next.kind === 'merchant' && current.id === next.id) return null
    if (current.kind === 'fight' && next.kind === 'fight' && current.id === next.id) return null
    if (current.kind === 'zone' && next.kind === 'zone' && current.code === next.code) return null
    if (current.kind === 'square' && next.kind === 'square' && current.id === next.id) return null
  }
  return next
}
