// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE WIRE, TURNED INTO A CHART — the ONE module in this folder that knows what an RPC looks like.
//
// This replaces src/features/map/sampleVoyages.ts, which is deleted. That file held twelve invented
// Iberian ports and four invented fleets and said, in its own header, that deleting it was the
// whole of "switch the map onto live data". This is the other half of that sentence.
//
// ── WHERE EVERY MARK ON THE CHART NOW COMES FROM ───────────────────────────────────────────────
//   ports    `world.snapshot().ports` — 214 real harbours, Wikidata coordinates, `size_tier` for
//            how loud each one is drawn.
//   courses  `world.fleets().voyage.course` — the WHOLE verified water polyline each voyage
//            sails (0039). The old 782-leg lane layer is deleted with the graph it drew.
//   fleets   `world.fleets()` — and for one at sea, `voyage.position`: the closed form of §D.2,
//            computed inside the transaction that owns it.
//
// ── THE RULE THIS MODULE EXISTS TO KEEP ────────────────────────────────────────────────────────
// THE POSITION IS COPIED, NEVER COMPUTED. `position.lat` / `position.lon` go straight onto the
// chart. There is no departure time here, no TIME_COMPRESSION, no speed profile and no progress
// formula, because the live store's third rule says so in as many words: "Speed, endurance, prices,
// %NBR, voyage position: all of them are computed inside the transaction that owns them. The
// client's job is to print them. There is no second implementation of any of it on this side of
// the wire." The old ./voyage.ts was that second implementation, and it is deleted.
//
// The consequence, stated plainly rather than papered over: BETWEEN READS THE FLEET DOES NOT MOVE.
// A read is the catch-up (worldStore rule 1), so the chart advances when the world is read again —
// and the caption prints how long ago that was, so the picture is never silently stale. Tweening
// towards a guessed position would put a second, wrong movement rule in the client, which is worse
// than a picture that is honest about being a reading.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

import type { FightCard, FleetShip, FleetView, SnapshotPort, TrafficFleet } from '../lib/rpc'
import type { MapFight } from './fightRings'
import { hullShapeOf, hullTierOf, kindHull } from './glyphs'
import type { KindFamily } from './shipShapes'
import type { HullClass, MapFleet, MapPort, MapTraffic } from './mapTypes'
import { heldUntilMs, whereabouts } from '../domain/fleet'
import { instantMs } from '../lib/format'

/** The port table the chart draws. Field-for-field; nothing derived, nothing dropped but the
 *  columns a chart has no use for. */
export function mapPortsOf(
  ports: readonly SnapshotPort[],
  capitals: ReadonlyMap<string, string> | null = null,
  /** Her HQ cities: port code -> HQ slot (`MapPort.hq`); null marks none. */
  hqs: ReadonlyMap<string, number> | null = null,
  /** The cities the fleet in hand can sail to (`MapPort.reach`); null marks none. */
  reach: ReadonlySet<string> | null = null,
): MapPort[] {
  return ports.map((p) => ({
    ...(capitals?.has(p.code) ? { capital: capitals.get(p.code) } : {}),
    ...(hqs?.has(p.code) ? { hq: hqs.get(p.code) } : {}),
    ...(reach?.has(p.code) ? { reach: true as const } : {}),
    code: p.code,
    name: p.name,
    country: p.country,
    lat: p.lat,
    lon: p.lon,
    sizeTier: p.size_tier,
    kind: p.kind,
    // 0076 — THE ROADS, field for field. `roadstead.nm` is the SERVED distance and the only thing
    // that decides whether a helper line is drawn at all; this module has no snap and wants none.
    roadstead: { lat: p.roadstead.lat, lon: p.roadstead.lon },
    roadsteadNm: p.roadstead.nm,
  }))
}

/** What `mapFleetOf` reads off a served fleet — a fleet of yours (`world.fleets`) or a merchant's
 *  (`world.sea_traffic`, 0099), which serve the voyage in the SAME shape (world.voyage_view). */
interface ServedFleet {
  readonly id: string
  readonly name: string
  readonly status: string
  /** Served for yours; a merchant's stores are not a player's business and are not served. */
  readonly endurance_days?: number
  readonly voyage: Omit<FleetView['voyage'] & object, 'id'> | null
  readonly anchor: [number, number] | null
  readonly port: string | null
  /** HER HULLS, flagship first (row 120) — resolved by the caller, because the two reads do not
   *  agree about what `ships` even is: `world.fleets` serves an ARRAY of ships with a class each
   *  and `world.sea_traffic` serves a COUNT under the same key. One key, two wire types; the
   *  conversion is therefore each caller's, and this is the one shape the body below reads. */
  readonly hulls: readonly (HullClass | null)[]
}

/** A SHIP CLASS AS ONE OF THE THREE SILHOUETTES, FROM ITS CODE — or NULL (row 120). Since 0124 every
 *  read serves `ship_classes.code` (`hulls` on world.sea_traffic since 0102, `class_code` on every
 *  ship since 0124), so no name is read back into a class anywhere in the client. A merchant's `hulls` arrive flagship
 *  first out of `world.sea_traffic`, so there is nothing to partition here and nothing to look up
 *  by name: a code either names one of the three silhouettes or it names none, and none draws the
 *  class-less hull. `HullClass` is the code set, so the check is the cast. */
function hullCodesOf(codes: readonly string[] | undefined): (HullClass | null)[] {
  return (codes ?? []).map(hullClassOfCode)
}

/** ONE SERVED CLASS CODE (`ship_classes.code`) → that code, when the chart can draw it, or null for a
 *  code it cannot place. The one narrow from the wire's code to `HullClass`: `hullCodesOf` above maps a
 *  merchant's `hulls` through it, and a ship row or panel reads `class_code` (0124) through it. 0135:
 *  ANY served class (55), placed by ./glyphs.ts `hullShapeOf` from the snapshot's rig and size, with
 *  the live three pinned as the fallback; anything else is the class-less hull. */
export function hullClassOfCode(code: string | null | undefined): HullClass | null {
  return code != null && hullShapeOf(code) !== null ? code : null
}

/** HER HULLS, FLAGSHIP FIRST — the served ships in served order with the flagship moved to the
 *  front, each resolved to a silhouette. A stable partition and not a sort: two ships that are
 *  both flagged (or neither) keep the order the server sent them in, so the group a fleet draws
 *  cannot shuffle between reads (./glyphs.ts `HULL_GROUP_PLACES` is the rule this feeds). */
function hullsOf(ships: readonly FleetShip[] | undefined): (HullClass | null)[] {
  const all = ships ?? []
  return [...all.filter((s) => s.is_flagship), ...all.filter((s) => !s.is_flagship)].map(
    (s) => hullClassOfCode(s.class_code),
  )
}

/**
 * The player's fleets, reduced to the three states the chart can draw (0039).
 *
 * A fleet is SAILING to the chart when the server placed it — `voyage.position` present and the
 * served course drawable. At an open anchor she holds `anchor`. Otherwise she lies in `port`. A
 * fleet with none of those (degenerate data, not a game state) is left off the chart rather than
 * parked at a guessed coordinate; the Fleets tab still holds the whole roster.
 */
export function mapFleetsOf(fleets: readonly FleetView[]): MapFleet[] {
  const out: MapFleet[] = []
  for (const f of fleets) {
    if (f.status === 'UNABLE_TO_SAIL' && f.ships.length === 0) continue   // 0321: an empty fleet has nothing on the water
    // Field for field rather than a spread, so the one thing this module DERIVES — her hulls,
    // flagship first, out of `ships[].class` (row 120) — is the only thing here that is not a copy.
    const m = mapFleetOf({
      id: f.id,
      name: f.name,
      status: f.status,
      endurance_days: f.endurance_days,
      voyage: f.voyage,
      anchor: f.anchor,
      port: f.port,
      hulls: hullsOf(f.ships),
    })
    if (m) out.push(m)
  }
  return out
}

/**
 * THE MERCHANTS (0099, docs/NPC_TRADERS.md §8.2), through the SAME per-fleet mapping as yours. A
 * merchant at sea is placed from the served position, copied, like every position here. A merchant
 * lying IN PORT is drawn at her own BERTH on the served roads: the anchorage is an area and the
 * server serves one point for it, so each hull takes her own deterministic place on a small ring
 * round that point (`fannedBerth`). That is the one place this module puts a mark somewhere the
 * server did not name, it is bounded by BERTH_FAN_DEG, and it exists because hulls drawn on one
 * pinpoint are one hull to the eye and to the hit test. `selected` is the open card's FULL course for one fleet: that row alone
 * carries more than the current segment, so her leg can be drawn while she is selected.
 *
 * THE CARD LENDS A TRACK AND NEVER A POSITION (see `trackedVoyage`).
 */
export function mapTrafficOf(
  traffic: readonly TrafficFleet[],
  selected: {
    readonly id: string
    readonly voyage: Omit<FleetView['voyage'] & object, 'id'> | null
    /** Her whole loop, leg by leg (0099, owner row 112) — the card's, so only ever the open one. */
    readonly legs?: readonly { readonly course: readonly [number, number][] }[] | null
  } | null = null,
): MapTraffic[] {
  const out: MapTraffic[] = []
  for (const t of traffic) {
    // In port is `domain/fleet`'s one rule — the chart needs the served roadstead as well to draw her there.
    const docked = whereabouts(t).kind === 'docked' && t.roadstead !== null
    // THE CARD'S COURSE, when she is the open one and the card holds her served segment — and the
    // FACT that it did, carried beside it (`tracked`). It used to be inferred downstream from the
    // vertex count ("more than two points"), which a straight leg defeats: Funchal → Cadiz is two
    // vertices whole, so the open merchant on it drew no line (CI, 2026-10-25, main run 40198593243).
    const lent = selected && selected.id === t.id && t.voyage ? trackedVoyage(t.voyage, selected.voyage) : null
    const voyage = lent ?? t.voyage
    // DOCKED MERCHANTS ARE FANNED, NOT STACKED — and the place is HERS, not her neighbours'. A
    // first cut counted her position in the served list, so a hull shifted along the ring whenever
    // another merchant docked at or left the same harbour (measured: ~6 px in the 1280 Lisbon
    // frame, more when zoomed in — the 2026-10-10 review). Derived from her own id, a merchant
    // keeps one place at a berth for as long as she exists, whoever else is lying there.
    const berthIndex = docked ? berthSlotOf(t.id) : 0
    const m = mapFleetOf({
      id: t.id,
      name: t.name,
      status: t.status,
      voyage,
      anchor: docked ? fannedBerth(t.roadstead!, berthIndex) : t.anchor,
      port: null,
      // WHAT HER HULLS ARE, AND HOW MANY (row 120). `world.sea_traffic` serves `hulls` as a class
      // CODE per hull, flagship first (0102) — so this is a copy, like every other position here,
      // and not a derivation. Her `ships` count is the same list's length and is not re-read: one
      // served fact, one reading of it. A merchant with no list falls back to her count of
      // class-less hulls, which is what this chart drew for her before the read carried classes.
      // 0310: A CARGO SHIP IS DRAWN BY HER KIND, NOT THE CLASS SHE IS BUILT ON (docs/CITY_CONVOYS.md section 2).
      // 2026-11-16: ... AND BY HOW STRONG THAT CLASS IS, AND AS MANY AS SHE HAS (`kindHullsOf`).
      hulls: t.kind ? kindHullsOf(KIND_FAMILY[t.kind], t.hulls, t.ships) : t.hulls && t.hulls.length > 0
        ? hullCodesOf(t.hulls)
        : Array.from({ length: Math.max(0, Math.trunc(t.ships)) || 0 }, () => null),
    })
    if (!m) continue
    out.push({
      ...m,
      company: t.company,
      ink: t.ink,
      docked,
      berthCode: docked ? t.port : null,
      nextLapAtMs: instantMs(t.next_lap_at),
      berthIndex,
      tracked: lent !== null,
      // THE LOOP SHE RUNS, not merely the leg she is on (owner row 112). Copied leg by leg from the
      // card, like every other position here; a leg of fewer than two points draws nothing rather
      // than a guessed line.
      loop:
        selected && selected.id === t.id && selected.legs
          ? selected.legs
              .filter((l) => l.course.length >= 2)
              .map((l) => l.course.map(([lat, lon]) => ({ lat, lon })))
          : null,
      // HER LANE (0111, owner row 125). A COPY, like every other position in here. The server
      // decides who gets one — `fleet_lane_min_ships` hulls and a route — so there is no notion of
      // "major" anywhere in this section to drift out of step with the knob. A lane of fewer than
      // two points draws nothing rather than a guessed line, the same rule the loop above keeps.
      lane:
        t.lane && t.lane.length >= 2 ? t.lane.map(([lat, lon]) => ({ lat, lon })) : null,
      ...(t.kind === 'CARGO_SHIP' ? { cargo: true as const } : {}),
      ...(t.kind === 'NAVY' ? { navy: true as const } : {}),
      ...(t.kind === 'PIRATE' ? { pirate: true as const } : {}),
    })
  }
  return out
}

const KIND_FAMILY: Readonly<Record<NonNullable<TrafficFleet['kind']>, KindFamily>> = { CARGO_SHIP: 'cargo', NAVY: 'navy', PIRATE: 'pirate' }

/**
 * A KIND'S HULLS (2026-11-16, owner: *"every pirate ship's graphic is same. the one with stronger ships, multiple fleets
 * should have different graphics. this goes to every kinds of ship too"*). Until now a cargo, navy or pirate row drew ONE
 * hull of her kind whatever she sailed, though the read has always served her every hull's class (`hulls`, 0102) and her
 * count (`ships`). Now each served hull is her kind's hull AT THE TIER OF ITS CLASS (./glyphs.ts `hullTierOf`, off the
 * served size), flagship first, as many as she has. A class no snapshot has named draws the kind's plain hull, and a row
 * with no list draws her count of them: the lesser answer, never a guessed tier.
 */
export function kindHullsOf(family: KindFamily, hulls: readonly string[] | null | undefined, ships: number | null | undefined): HullClass[] {
  if (hulls && hulls.length > 0) return hulls.map((code) => kindHull(family, hullTierOf(code)))
  return Array.from({ length: Math.max(1, Math.trunc(ships ?? 1) || 1) }, () => kindHull(family, null))
}

/**
 * THE SELECTED MERCHANT'S WHOLE LEG, WITHOUT LETTING THE CARD MOVE HER (2026-10-10).
 *
 * `world.sea_traffic` serves every merchant the CURRENT SEGMENT only — course `[p[seg], p[seg+1]]`,
 * `seg_index` re-based to 0 — which is all ./drift.ts needs. `world.npc_fleet_card` serves the open
 * merchant's FULL course, so her remaining leg can be drawn. The card is re-asked on the beat and
 * lands AFTER it, so taking the card's `position` as well made the ONE hull the player is looking at
 * jump backwards on every beat and then leap forward when the new card arrived (measured at 390px:
 * −25.2 / −20.0 / −6.5 px, each followed ~70 ms later by a +20.9…+24.6 px leap; no other hull ever
 * moved backwards). That is the teleport ./drift.ts exists to remove, reintroduced for the selected
 * hull alone.
 *
 * So: the POSITION is always the traffic row's — the same row every other merchant is placed from,
 * on the same beat as `readAt`. The card contributes nothing but the polyline, and only when the
 * row's own segment can be FOUND in it; if the card is a beat behind across a segment change (or
 * names another voyage), this returns null, the row's two points stand and she is drawn exactly
 * where she was served. Null, not the row: whether the card lent the course is a fact the chart
 * needs (`MapTraffic.tracked`), and a two-vertex straight leg cannot be told from the row's own
 * two points by looking at the polyline.
 */
function trackedVoyage(
  row: NonNullable<ServedFleet['voyage']>,
  card: Omit<FleetView['voyage'] & object, 'id'> | null,
): NonNullable<ServedFleet['voyage']> | null {
  const full = card?.course
  if (!full || full.length < 2 || row.course.length < 2 || !row.position) return null
  const seg = segmentIn(full, row.course[0], row.course[1])
  if (seg === null) return null
  return { ...row, course: full, position: { ...row.position, seg_index: seg } }
}

/** Where `[a, b]` sits in `course` as a consecutive pair, or null. Exact equality: both points are
 *  copies of the same served numbers, never re-derived on either side of the wire. */
function segmentIn(course: readonly [number, number][], a: [number, number], b: [number, number]): number | null {
  for (let i = 0; i + 1 < course.length; i++) {
    if (course[i][0] === a[0] && course[i][1] === a[1] && course[i + 1][0] === b[0] && course[i + 1][1] === b[1]) {
      return i
    }
  }
  return null
}

/** How far off her roadstead a berthed merchant lies, in degrees. Small enough that she is plainly
 *  AT that harbour at every zoom the hull is drawn at, large enough that two hulls are two hulls —
 *  and deterministic, so nothing creeps between reads. */
const BERTH_FAN_DEG = 0.045

/** HOW MANY PLACES THERE ARE round a berth: twelve, two rings of six. More places means two
 *  merchants share one less often; they are only ever drawn where the harbour is, so the ring stays
 *  small whatever the count. */
const BERTH_SLOTS = 12

/** HER OWN PLACE AT A BERTH, from her own id and nothing else — so a hull never moves because a
 *  neighbour arrived or sailed. Two merchants can draw the same slot and overlap, which is the
 *  stack this replaced and no worse than it; the harbour is what the picture is telling you. */
function berthSlotOf(fleetId: string): number {
  let h = 2166136261
  for (let i = 0; i < fleetId.length; i++) {
    h ^= fleetId.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return Math.abs(h) % BERTH_SLOTS
}

/** One of the places on the rings round a berth. 0 IS the roadstead itself — where the server put
 *  her — and 1.. fan clockwise from north, a second ring further out after six. */
function fannedBerth(roadstead: [number, number], n: number): [number, number] {
  if (n <= 0) return roadstead
  const ring = Math.floor((n - 1) / 6) + 1
  const slot = (n - 1) % 6
  const theta = (slot / 6) * 2 * Math.PI
  const r = BERTH_FAN_DEG * ring
  // lon is scaled by the latitude so the ring stays a ring on a Mercator-ish chart near the poles.
  const lat = roadstead[0] + r * Math.cos(theta)
  const lon = roadstead[1] + (r * Math.sin(theta)) / Math.max(0.2, Math.cos((roadstead[0] * Math.PI) / 180))
  return [lat, lon]
}

/** ONE served fleet, in the chart's words — the body both lists above are made of. */
function mapFleetOf(f: ServedFleet): MapFleet | null {
  // A merchant's stores are not served (they are not a player's business); nothing prints them.
  const enduranceDays = f.endurance_days ?? Number.NaN
  // AT SEA, IN PORT OR AT ANCHOR is `domain/fleet`'s one rule (voyage first) — the chart used to
  // decide it here a second way, anchor before port. It only adds what drawing needs: a passage
  // with no served position or a course of fewer than two points cannot be placed, and is left off.
  const where = whereabouts(f)
  if (where.kind === 'docked') return { kind: 'docked', id: f.id, name: f.name, enduranceDays, hulls: f.hulls, portCode: where.port }
  if (where.kind === 'anchored') {
    return { kind: 'anchored', id: f.id, name: f.name, enduranceDays, hulls: f.hulls, at: where.at }
  }
  const position = f.voyage?.position
  const course = f.voyage?.course
  if (where.kind === 'sailing' && f.voyage && position && course && course.length >= 2) {
    return {
      kind: 'sailing',
      id: f.id,
      name: f.name,
      enduranceDays,
      hulls: f.hulls,
      voyage: {
        course: course.map(([lat, lon]) => ({ lat, lon })),
        segIndex: position.seg_index,
        // 0075 — HOW FAR ALONG THIS LEG SHE IS, and HOW LONG THE LEG IS. Copied like everything
        // else here. Together with `course` they are the whole licence the chart has to draw her
        // between reads: `voyage.position` placed her linearly between `course[segIndex]` and
        // `course[segIndex + 1]`, and these two numbers say where on that line and how much line
        // there is. `segNm` is null on a server older than 0075, and ./drift.ts then leaves her
        // exactly where the server put her.
        legFrac: position.leg_frac,
        segNm: typeof position.seg_nm === 'number' ? position.seg_nm : null,
        at: { lat: position.lat, lon: position.lon },
        sailedNm: position.nm_done,
        totalNm: position.total_nm,
        // `whereabouts` read the eta through the one `instantMs`. A voyage WITH a served position
        // always has an eta, so the null arm is unreachable here — it is spelt rather than
        // asserted because a second Date.parse is how the three copies happened.
        etaMs: where.etaMs ?? 0,
        heldUntilMs: heldUntilMs(f.voyage.holds),   // 0323
        // 0063: an absent field is null, not 0 — a fleet whose server predates 0063 must draw no
        // elapsed figure rather than one counted from 1970.
        departedMs: instantMs(f.voyage.departed_at),
        destinationCode: where.to,
        destPoint: where.point,
        // 0055 — THE WATERS AHEAD. Field for field, and NOTHING is derived here: the tier, the
        // note and both distances are `voyage.waters_ahead`'s, measured over the course the
        // server froze at departure. A build talking to a server that predates 0055 gets an
        // empty list and draws no rows, which is a truthful lesser answer rather than a crash
        // (docs/NO_SPAGHETTI.md §7C's mirror rule).
        waters: (f.voyage.waters ?? []).map((w) => ({
          code: w.sea,
          name: w.name,
          danger: w.danger,
          note: w.note,
          nmTo: w.nm_to,
          nmIn: w.nm_in,
          now: w.now,
        })),
      },
    }
  }
  return null
}

/** 0364 — THE BATTLES THE CHART RINGS (`world.fights().fights`), field for field: the battle's own place, the
 *  server's count of the fleets that are there, and where each of them lies now. Nothing is derived: the ring's
 *  size and centre are ./fightRings.ts's, from exactly these. */
export function mapFightsOf(cards: readonly FightCard[]): MapFight[] {
  // A RING IS A FIGHT BEING FOUGHT (owner 2026-11-15: "fight was made even though there was no pirate"): it goes the moment
  // the fight ends. A battle that is over, and a raid or a navy fight (settled in an instant: over before any ring could
  // show, their ships long gone from the place), draw no ring; the card of one that was open stays open with its result.
  return cards.filter((c) => (c.kind ?? 'BATTLE') === 'BATTLE' && c.status === 'FIGHTING').map((c) => ({
    id: c.id,
    at: { lat: c.lat, lon: c.lon },
    fleets: c.size ?? c.fleets,
    places: c.sides.flatMap((s) => (s.here && s.at ? [{ lat: s.at[0], lon: s.at[1] }] : [])),
    fleetIds: c.sides.map((s) => s.fleet),
    over: (c.kind ?? 'BATTLE') === 'BATTLE' && c.status !== 'FIGHTING',
    mine: c.mine,
    kind: c.kind ?? 'BATTLE',
    reachNm: c.reach_nm,
  }))
}
