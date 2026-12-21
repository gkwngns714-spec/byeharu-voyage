// ═══════════════════════════════════════════════════════════════════════════════════════════════
// WHAT THE MAP NEEDS TO BE TOLD — the chart's own read model, and deliberately its own.
//
// These types describe the SHAPE OF A VIEW, not the shape of the database. The map is handed a
// port table and a fleet list; it renders those and asks for nothing else. ./liveWorld.ts is the
// ONLY module that knows the wire format, so no layer, no glyph and no maths in this folder has
// ever heard of `snake_case`, `FleetView` or an RPC.
//
// THREE THINGS ARE ABSENT ON PURPOSE:
//   · Other players. DESIGN §E.5 forbids drawing them: rivals on a chart make it a targeting
//     surface, and this game has no PvP (§J.2). There is no field here that could carry one.
//     MERCHANT COMPANIES are the owner's 2026-10-08 exception (DESIGN §J.3 / Q7, docs/NPC_TRADERS.md):
//     companies the world keeps, not players, and they arrive ONLY as `MapTraffic` below, in their
//     own list — never in the fleet list, so nothing that is about YOUR fleets can ever see one.
//   · Any callback that changes the world. The only events this chart raises are selections, and a
//     selection is a VIEW change. Orders are composed on the Command tab, in words.
//   · Any way to DERIVE a position. A fleet at sea arrives here already placed — `MapVoyage.at`
//     is the server's closed form (DESIGN §D.2, `voyage.position()`), copied, not recomputed. The
//     departure time and the frozen speed profile are not served and are not wanted: a second
//     implementation of the movement rule on this side of the wire is exactly the thing the live
//     store's third rule forbids. See ./liveWorld.ts.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

import type { LatLon } from '../lib/geo'

/**
 * A port as the chart needs it: a name to print, a place to print it, and how big a mark it earns.
 *
 * `lat`/`lon` are WHERE THE MARK IS SET — the served coordinate, except that a harbour whose
 * served point falls in the water the chart draws is set on the drawn shore instead (row 92,
 * ./landfall.ts, applied once in ./useBackdrop.ts). This is the shape of a view: the server's
 * `ports.lat/lon` is not moved, and `roadstead` below is served and never moved either.
 */
export interface MapPort extends LatLon {
  /** Stable short code — `LIS`, `CAD`. The id every other structure here refers to a port by. */
  readonly code: string
  readonly name: string
  /** The country as it read in 1550 (DESIGN §B.2) — this is a period chart, not an atlas. */
  readonly country: string
  /**
   * 1–5, straight from `ports.size_tier`. THE WHOLE ANSWER TO 214 PORTS ON ONE SHEET: the mark is
   * scaled by it (./glyphs.ts), the zoom decides which tiers are drawn at all (./chartView.ts), and
   * a quiet port's label priority is lifted by it (./labels.ts). One column, three consequences,
   * and none of them is a hand-picked list of "important" ports.
   */
  readonly sizeTier: number
  /**
   * 0036: `HARBOUR` is a town with a quay; `SEA_PLACE` is a named water — a bank, a strait, a
   * belt of wind — with nothing ashore. Same node of the same graph, so everything else here
   * treats them alike; the ONE consequence on the chart is the glyph (PortsLayer draws a lozenge
   * instead of a triangle, because a mark that promises a town where there is only sea is a lie
   * at exactly the scale a chart exists to be trusted at).
   */
  readonly kind: 'HARBOUR' | 'SEA_PLACE'
  /**
   * A COUNTRY'S CAPITAL (`SnapshotNation.capital`, 2026-11-15, the owner's "make it stay as long as possible"): it wears
   * its full mark at every zoom like a harbour of yours (./chartModel.ts `portMarks`), its name is asked for just above
   * every other quiet harbour's (./labels.ts `LABEL_PRIORITY.capital`), and where its name cannot be set its FLAG alone
   * is tried. The value is the NATION CODE whose capital it is: the flag a capital wears when the world's allegiance names no
   * holder for it (Copenhagen, Hamburg, Genoa and Venice had none in the local world, so had no flag to fall back to). Absent
   * on a chart handed no nations.
   */
  readonly capital?: string
  /**
   * ONE OF HER HQ CITIES (the owner, 2026-11-30: "my HQ should be visible on map"): the slot of that HQ (1 is her first, in her capital).
   * It wears its full mark at every zoom, an HQ flag over it (./PortsLayer.tsx), and its name is asked for above every quiet
   * harbour and capital (./labels.ts `LABEL_PRIORITY.hq`). From `player.hq.list` (`public.hq_card`), handed in by the screen. Absent: not hers.
   */
  readonly hq?: number
  /**
   * A CITY THE FLEET IN HAND CAN SAIL TO RIGHT NOW (the owner, 2026-12-01: "the cities that i can go, marked in a different color"): drawn
   * with a green ring in a layer of its own (./PortsLayer.tsx), at every zoom. The SERVER's verdict (`world.route_legs`, handed in by
   * src/live/useReachablePorts.ts); the chart measures nothing. Absent: not marked (out of reach, or no fleet in hand).
   */
  readonly reach?: true
  /** 0076 — THE ROADSTEAD: the one point of open water this port is reached from, and how far off
   *  the quay it lies. Both SERVED (`world.snapshot().ports[].roadstead`), copied field-for-field.
   *  For a port whose own cell is sailable water this IS the port's coordinate and `roadsteadNm` is
   *  0 — the helper line has zero length and is not drawn, which is the correct picture of a port
   *  that is its own roadstead, not a fallback. The chart never computes one: a client-side snap
   *  would be a second answer to "where is this port reached from" (tests/duplication.spec.ts). */
  readonly roadstead: LatLon
  readonly roadsteadNm: number
}

/**
 * A VOYAGE, EXACTLY AS THE SERVER SERVES IT (0039): the WHOLE course she sails, and where on it
 * she is. The course is the verified water polyline the server measured and froze — the chart
 * draws exactly this line and never invents one of its own (./route.ts's header carries the
 * geometry rule).
 *
 * `at` is the server's closed-form position, placed LINEARLY along `course[segIndex]` — copied,
 * never derived here.
 */
export interface MapVoyage {
  /** The whole served course, in sailing order. At least two points. */
  readonly course: readonly LatLon[]
  /** Which segment of the course the position lies on (`voyage.position.seg_index`). */
  readonly segIndex: number
  /** How far along that segment she is, 0–1 (`voyage.position.leg_frac`). Copied, never derived. */
  readonly legFrac: number
  /**
   * 0075 — that segment's own length in nm, off the frozen path. Null when the server does not
   * serve it, and ./drift.ts then draws her exactly where the server put her. It exists so the
   * chart can walk `legFrac` forward between reads without ever measuring the course itself.
   */
  readonly segNm: number | null
  /** The closed-form position (§D.2). Copied from the server; never derived here. */
  readonly at: LatLon
  /** Whole-voyage progress, in nautical miles — the server's numbers, printed as given. */
  readonly sailedNm: number
  readonly totalNm: number
  /** Arrival instant, epoch ms, from `voyage.eta`. A countdown is display; arrival is the server's. */
  readonly etaMs: number
  /** 0323 — when the last battle that held her ends, in ms, or null: ./drift.ts starts her clock there. Parsed once in `mapFleetsOf`, as `etaMs` is. */
  readonly heldUntilMs: number | null
  /**
   * 0063 — the instant she left, in ms, or null when the server does not serve it. Parsed ONCE in
   * `mapFleetsOf`, the same discipline `etaMs` follows: a second `Date.parse` of a served string
   * is how three copies of the ETA happened.
   */
  readonly departedMs: number | null
  /** The port the voyage ends at — null when she is bound for a bare point of open water. */
  readonly destinationCode: string | null
  /** The open-water destination; null when `destinationCode` names a port. Exactly one is set. */
  readonly destPoint: LatLon | null
  /**
   * THE WATERS SHE STILL HAS TO CROSS (0055), in sailing order, first row = the sea she is in.
   * Served on `world.fleets().voyage.waters`; every field is the server's, copied.
   *
   * It is a LIST OF PLACES, not a forecast. The chart has no idea what will happen on any of these
   * days and must never be given one: `voyage.hazard_roll` is pure, so predicting it is trivial and
   * refused — see migration 0055's header for both reasons, the design one and the measured one.
   */
  readonly waters: readonly MapWater[]
}

/** One sea a voyage still has to cross — `VoyageWater`, in the chart's own words. */
export interface MapWater {
  readonly code: string
  readonly name: string
  /** 1–5, straight from `seas.danger_level`. Drawn by `DangerMark`; never derived here. */
  readonly danger: number
  /** The sea's character in plain words (`seas.note`) — a name, not a sentence. */
  readonly note: string
  /** Sailed nm she must still make good to enter it; 0 for the one she is in. */
  readonly nmTo: number
  /** How much of her remaining passage lies in it. */
  readonly nmIn: number
  /** True for the water she is in now — always exactly the first entry. */
  readonly now: boolean
}

/**
 * A NAMED WATER, as the chart needs it (row 90): a name and the one place to set it. `at` is
 * data/seas.json's `centroid`, which that file describes as "a hand-placed label anchor for map
 * rendering, NOT a surveyed centroid" — exactly the thing a name is set on, copied. `kind`
 * decides at which zooms the name is set (./chartView.ts `SEA_NAME_SPAN_LIMIT`); ./seaNames.ts
 * says how it is read. Nothing here is served: the seas are a backdrop like the coast, loaded by
 * ./backdrop.ts, and the sea a VOYAGE is in stays `MapWater`, which is the server's.
 */
export interface MapSea {
  readonly id: string
  readonly name: string
  readonly at: LatLon
  readonly kind: 'ocean' | 'sea'
}

/**
 * HER STORES, IN DAYS — the SERVED `endurance_days`, carried on every state because it is true in
 * all three. The owner (OWNER_REQUESTS row 50): *"my provision depleting as the time goes"*.
 *
 * It is a fact about the fleet, not about where she is, which is why it sits outside the union's
 * discriminated part. The chart NEVER divides stores by a burn rate to arrive at it — that fold
 * is `voyage.endurance_days` (0016) and the client has exactly one job with the figure: print it.
 * It steps down on its own because `world.fleets()` settles before it answers, so every read is a
 * fresh reading rather than a client-side countdown.
 */
type FleetStores = { readonly enduranceDays: number }

/**
 * A HULL CLASS — the SERVED `ship_classes.code`, any of the 55 (0135: the three live hulls and Wave A's
 * 52, `docs/SHIPS_AND_SKILLS.md` §4.3), not a list this file keeps.
 *
 * It is the chart's own word for a served fact and nothing here decides it: ./liveWorld.ts reads the
 * class the server names on a ship and keeps the code when the chart knows how to draw it, or NULL.
 * What each one LOOKS like is ./glyphs.ts's business (`hullShapeOf`, `hullPath`, `hullHalfLengthOf`):
 * EIGHT silhouettes by rig family × size, not 55, resolved from the class's served rig and size
 * (`world.snapshot`, registered by the world store) — with the three live hulls pinned as the
 * fallback, so a code the snapshot has not yet named still draws as it always did, and a code the
 * chart cannot place at all draws the class-less hull.
 */
export type HullClass = string

/**
 * HER HULLS, FLAGSHIP FIRST — one entry per ship in the fleet, each the class the server named for
 * her, or NULL where the server named none. OWNER ROW 120, 2026-10-11: *"the ships, higher ships
 * will have different graphics, such as in size, two ships grouping, different graphics completely
 * etc."*
 *
 * It is a fact about the fleet and not about where she is, so it sits outside the union's
 * discriminated part, exactly as `FleetStores` does — a fleet has her hulls docked, at sea and at
 * an open anchor alike.
 *
 * NULL IS NOT A GUESS, AND THE LENGTH IS NEVER INVENTED. `world.fleets` serves every ship's class,
 * so a fleet of YOURS is a list of real classes. `world.sea_traffic` serves a merchant's `ships` as
 * a COUNT and no class at all (0099's body: `'ships', (select count(*) from public.ships …)`), so
 * every merchant hull is null today and is drawn as the class-less hull this chart has always drawn
 * — the truthful lesser answer `docs/NO_SPAGHETTI.md` §7C's mirror rule asks for, never a
 * silhouette invented on this side of the wire. The COUNT is served in BOTH cases, which is why
 * the group is drawn for both and the silhouette for one of them. Serving `c.code` beside that
 * count is the whole of what the merchants still want, and it is a migration, not a client change.
 *
 * OPTIONAL, AND THE ABSENCE IS NOT A FALLBACK IN §7C'S SENSE. A chart fixture about labels or
 * roadsteads has nothing to say about hulls, so it may leave this out, and a fleet with no list
 * draws ONE class-less hull — the exact mark this chart drew before row 120, claiming nothing
 * about either channel. Both wire readers ALWAYS set it (./liveWorld.ts), and
 * tests/map.hulls.spec.ts holds them to that rather than the type doing it, because what must be
 * true is "the server's answer always reaches the paper", not "every literal is long".
 */
type FleetHulls = { readonly hulls?: readonly (HullClass | null)[] }

/** A fleet, in exactly one of the three states the chart can draw (0039 added the open anchor). */
export type MapFleet =
  | ({ readonly kind: 'docked'; readonly id: string; readonly name: string; readonly portCode: string } & FleetStores &
      FleetHulls)
  | ({ readonly kind: 'sailing'; readonly id: string; readonly name: string; readonly voyage: MapVoyage } & FleetStores &
      FleetHulls)
  | ({ readonly kind: 'anchored'; readonly id: string; readonly name: string; readonly at: LatLon } & FleetStores &
      FleetHulls)

/** The nation family a merchant hull is inked in — `npc_houses.ink`, served; never derived here. 0341: and 'pir', the Brethren's own (the pirate merchant look). */
export type MerchantInk = 'prt' | 'esp' | 'nld' | 'eng' | 'han' | 'ita' | 'ott' | 'east' | 'pir'

/**
 * A MERCHANT FLEET (0099), in the same three states a fleet of yours is drawn in — at sea with a
 * served voyage, or, when she lies in port, `anchored` at the port's SERVED roadstead point (where
 * a ship at anchor is drawn; no legend needed). Her voyage course is the CURRENT SEGMENT only,
 * except for the one merchant whose card is open: that row carries her full served course, so her
 * leg can be drawn while she is selected. Position copied, never computed (./liveWorld.ts).
 */
export type MapTraffic = MapFleet & {
  readonly company: string
  readonly ink: MerchantInk
  /** HER WHOLE LOOP, leg by leg, when her card is open — the baked water each leg sails (0099).
   *  Null for every other merchant: the loop is served on the card alone, at tap time. */
  readonly loop: readonly (readonly LatLon[])[] | null
  /** True when her `voyage.course` is the CARD's whole leg (she is the open one, and the card held
   *  the served segment) — the one case the chart draws her track. Stated, not inferred from the
   *  vertex count: a straight leg is two vertices whole, exactly like the beat's own segment. */
  readonly tracked: boolean
  /** True when she lies in port (drawn at the roadstead, bow north). */
  readonly docked: boolean
  /** The port she lies in, by code, when docked. */
  readonly berthCode: string | null
  /** Her place in the fan at that berth — 0 is the roadstead itself, 1.. ring round it. Docked
   *  merchants used to be drawn on top of one another at the single roadstead point, where the hit
   *  test could only ever answer with the first of them (./liveWorld.ts `fannedBerth`). */
  readonly berthIndex: number
  /** When she may start her next lap, epoch ms, while held in port; else null. */
  readonly nextLapAtMs: number | null
  /**
   * HER LOOP, THINNED, for drawing at a wide span (0111, owner row 125: *"major fleet shoud also
   * show the routes as well"*). Served for a MAJOR fleet only — `fleet_lane_min_ships` hulls and a
   * standing route — and null for everyone else, so this is not `loop` with a different name:
   * `loop` is the baked water of the ONE merchant whose card is open, and this is a thinned drawing
   * of the loops of every major fleet on the sheet at once.
   *
   * NOT WATER AND NOT SAILABLE. It is `fleet_lane_points_max` points of her course and crosses land
   * between them, which is why it is only ever drawn at a span where that cannot be seen, and why
   * nothing in this section may measure anything from it.
   */
  readonly lane: readonly LatLon[] | null
  /** 0310: a crown's CARGO SHIP (`kind` on her served row). Set on her alone and absent on every merchant:
   *  she draws the cargo hull, always in her nation's ink, is never thinned, and her card is her own. */
  readonly cargo?: true
  /** 0331: a crown's NAVY SHIP, on the same terms. */
  readonly navy?: true
  /** 0339: a PIRATE SHIP of the Brethren, on the same terms. */
  readonly pirate?: true
}

/**
 * What the player has singled out to read about. ONE selection concept for the whole chart, so
 * there is exactly one detail panel and it can never disagree with itself.
 * `null` = nothing selected; the detail panel is not rendered at all.
 */
export type MapSelection =
  | { readonly kind: 'fleet'; readonly id: string }
  | { readonly kind: 'port'; readonly code: string }
  /** A pinpointed spot of open water (0039) — already SNAPPED to sailable sea by the screen that
   *  made it, so what the panel offers to sail to is water by construction. `refused` (2026-12-15): a double
   *  press on land or in a closed square, shown with its plain reason and nothing to send (features/map/seaPoint.ts). */
  | { readonly kind: 'sea'; readonly at: LatLon; readonly refused?: 'land' | 'shut' }
  /** A merchant fleet (0099) — read-only: selecting one never touches the command draft. */
  | { readonly kind: 'merchant'; readonly id: string }
  /** A battle's ring (0364) — read-only: it opens the fight to watch. */
  | { readonly kind: 'fight'; readonly id: string }
  /** A sea zone, pressed while the Seas filter is on (2026-11-15) — read-only: it opens what the sea asks. */
  | { readonly kind: 'zone'; readonly code: string }
  /** 0589: a closed square of the map, pressed: it opens what the square holds and costs (features/map/SquareTray.tsx). */
  | { readonly kind: 'square'; readonly id: string }
  | null
