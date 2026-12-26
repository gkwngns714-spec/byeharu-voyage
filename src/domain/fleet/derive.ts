// FLEET ARITHMETIC — the little that is left after the server took the numbers back.
//
// ── WHAT THIS FILE REPLACES, AND WHY THE OLD ONE IS GONE ────────────────────────────────────────
// `fleetMath.ts` stood here and computed speed, endurance, seaworthiness, daily burn and voyage
// position from DESIGN's formulas, against fixture types. Every one of those is now SERVED:
//
//   speed_kn        world.fleets() → voyage.fleet_speed()      (migration 0009:171)
//   endurance_days  world.fleets() → voyage.endurance_days()   (migration 0009:172)
//   cargo_tuns      world.fleets() → public.ship_cargo_tuns()  (migration 0009:183, bulk applied)
//   position        world.fleets() → voyage.position()         (the closed form of DESIGN D.2)
//   hold            world.fleets() → public.ship_hold_capacity (migration 0017:156, quartermaster)
//   free_hold       world.fleets() → public.fleet_free_hold()  (migration 0017:183)
//
// A second implementation of a served number is a second authority, and the server's is the one
// the game obeys — SAIL refuses on ITS endurance figure, not on ours. So the old file was DELETED
// rather than reconciled. Nothing here re-derives a field the RPC carries.
//
// ── THE ONE THAT CAME BACK, 2026-08-22 ──────────────────────────────────────────────────────────
// `fleetHoldFree(fleet)` used to live here and folded `max(0, hold − cargo − water − food)` across
// the hulls. It was ONE of THREE spellings of that subtraction on this side of the wire — the
// others were `features/command/fleetLimits.ts:freeHoldTuns` and a private `freeHold()` in
// MarketScreen that forgot the water and the food entirely and had been over-reporting the free
// hold since it was written. Migration 0017 folded the server's four copies onto
// `public.fleet_free_hold` and serves the answer as `FleetView.free_hold`, so all three client
// copies are DELETED rather than reconciled. **The fleet's free hold is `fleet.free_hold`. There
// is no function for it here and there must not be one again.**
//
// ── WHAT IS LEFT ────────────────────────────────────────────────────────────────────────────────
// Arithmetic the server does not serve as a field, composed only from fields it does: a ratio, a
// subtraction, a fold across the hulls of one fleet. Each function names the SQL it agrees with,
// so a migration that changes the rule has one place on this side to change with it.
//
// Pure: no React, no clock (an instant is always passed in), no fixtures.

import { instantMs } from '../../lib/format'
import { whereabouts } from './where'
import type { FleetShip, FleetStatus, FleetView, QueuedOrder, ShipRack } from '../../lib/rpc'

/**
 * WHAT A STATUS MEANS — good, in hand, wanting attention, or wrong.
 *
 * This lived TWICE, byte for byte: `features/fleets/FleetsScreen.tsx` and
 * `features/command/OrderQueue.tsx` each carried a private `statusTone()` with the same five arms.
 * Two screens holding one rule is the thing docs/SECTIONS.md forbids, and the tell was that
 * neither could have changed it without the other silently disagreeing about what ADRIFT looks
 * like.
 *
 * IT RETURNS A MEANING, NOT A COLOUR, and that is why a domain section may own it. The strings are
 * the design system's semantic tone names, which `BadgeTone` is structurally identical to — so
 * `<Badge tone={fleetStatusTone(s)}>` type-checks without this pure module importing a component.
 * The section says a fleet is in trouble; `Badge.tsx` decides what trouble looks like.
 */
export function fleetStatusTone(
  status: FleetStatus,
): 'neutral' | 'accent' | 'success' | 'warning' | 'danger' {
  switch (status) {
    case 'SAILING':
      return 'accent'
    case 'DOCKED':
      return 'success'
    case 'REPAIRING':
    case 'IN_BATTLE':
      return 'warning'
    case 'ADRIFT':
    case 'UNABLE_TO_SAIL':
      return 'danger'
    default:
      return 'neutral'
  }
}

/**
 * THE REFUSED ORDER STANDING IN HER QUEUE, or null. Since 0186 a refused order no longer halts
 * her — the server cancels what depended on it and runs the rest — but the refused row STAYS in
 * the served queue as a record until the player dismisses it. COMMAND's queue prints it as the
 * halt note; the fleet picker reads it as "stuck". One reading of `status === 'failed'`, here.
 */
export function fleetRefusedOrder(f: Pick<FleetView, 'queue'>): QueuedOrder | null {
  return f.queue.find((o) => o.status === 'failed') ?? null
}

/**
 * HAS THE CAUSE OF THIS CODE BEEN MENDED SINCE, by what her fleet is served as now? Only the two codes her own hulls answer:
 * E_FLAGSHIP_DISABLED and her flagship has a hull; E_CREW_SHORT and no ship lacks hands (`fleetCrew`, the served crew against the
 * served complement). A reading of the served ships, as everything in this section is: whether she may sail stays the server's.
 */
export function causeMended(fleet: Pick<FleetView, 'ships'>, code: string | null): boolean {
  if (code === 'E_FLAGSHIP_DISABLED') return fleet.ships.some((s) => s.is_flagship && s.durability > 0)
  if (code === 'E_CREW_SHORT') return fleet.ships.length > 0 && fleetCrew(fleet).short === 0
  return false
}

/**
 * IS THIS REFUSED ORDER STILL NEWS? (0499; the owner, 2026-11-24, about 23:43 UTC: "Order 200 was refused: the flagship is not fit to
 * sail. Anything that depended on it was cancelled; Gaivota is free." Order 200 had failed at 17:40 and she had been repaired at
 * 23:36: the record, kept in her queue until dismissed (0186), was announced as news every time her sheet opened.)
 * Not news when its cause is mended (`causeMended`), or when it ran before her standing job was set (`sinceMs`; the order's `at` is
 * served by 0499's cmd.queue: absent on an older server, and then this half is not asked).
 */
export function refusalIsNews(fleet: Pick<FleetView, 'ships'>, order: QueuedOrder, sinceMs: number | null = null): boolean {
  if (order.status !== 'failed') return false
  if (causeMended(fleet, order.error_code)) return false
  const at = order.at ? Date.parse(order.at) : NaN
  return !(sinceMs !== null && Number.isFinite(at) && at < sinceMs)
}

/**
 * THE REFUSED ORDER THAT IS STILL NEWS, or null. A refused row that is not news stays a row of her queue, with its time, until she
 * dismisses it; the queue's note does not announce it and the picker's dot does not call her stuck for it.
 *
 * ONLY THE NEWEST EVENT IS NEWS (review 2026-12-06, phone #3: "Gaivota already lies there" stood at the head of Orders through later,
 * unrelated refusals and while she sailed normally afterwards). Of her refused rows, only the newest is a candidate; and it is not news
 * once a later order was taken (a pending, running or done row behind it), or once she left port after it was refused (her voyage's
 * departure is later than the refusal: a later order worked, even when its row is gone from the served queue). The rows the refusal
 * itself cancelled (`cancelled`, `skipped`) are not later orders.
 */
export function fleetNewRefusal(f: Pick<FleetView, 'queue' | 'ships'> & { voyage?: FleetView['voyage'] }, sinceMs: number | null = null): QueuedOrder | null {
  const failed = f.queue.filter((o) => o.status === 'failed')
  if (failed.length === 0) return null
  const newest = failed.reduce((a, b) => (refusedAtOf(b) > refusedAtOf(a) || (refusedAtOf(b) === refusedAtOf(a) && b.seq > a.seq) ? b : a))
  if (!refusalIsNews(f, newest, sinceMs)) return null
  if (f.queue.some((o) => o.seq > newest.seq && (o.status === 'pending' || o.status === 'active' || o.status === 'done'))) return null
  const at = refusedAtOf(newest)
  const left = f.voyage?.departed_at ? Date.parse(f.voyage.departed_at) : NaN
  if (Number.isFinite(at) && Number.isFinite(left) && left > at) return null
  return newest
}

/** When a refused row was refused, as a number to compare (-Infinity when an older server serves no time). */
function refusedAtOf(o: QueuedOrder): number {
  const at = o.at ? Date.parse(o.at) : NaN
  return Number.isFinite(at) ? at : -Infinity
}

/**
 * THE ONE-WORD SIGNAL a fleet shows at a glance (the owner, 2026-10-20, the fleet picker: "green =
 * sailing, grey = docked waiting for orders, red = stuck (an order refused or blocked)").
 *
 *   stuck    a refused order that is still news stands in her queue (`fleetNewRefusal`), or the server's status is
 *            one `fleetStatusTone` already calls danger (ADRIFT, UNABLE_TO_SAIL — she cannot move
 *            on by herself; the same reading 0093 gives a route's `blocked`)
 *   sailing  `whereabouts` says a SAILING voyage row moves her
 *   waiting  anything else: docked or anchored, with or without orders queued
 *
 * Nothing here is a new rule: it composes the queue's refused row, the status tone and the one
 * where-rule, so a screen drawing a dot can never disagree with the queue's note or the map.
 */
export type FleetSignal = 'sailing' | 'waiting' | 'stuck'

export function fleetSignal(f: FleetView): FleetSignal {
  if (fleetNewRefusal(f) !== null || fleetStatusTone(f.status) === 'danger') return 'stuck'
  return whereabouts(f).kind === 'sailing' ? 'sailing' : 'waiting'
}

/**
 * WHERE HER NEXT ORDER HAPPENS — the port she is lying in, or, at sea, the port she is BOUND for.
 *
 * A fleet at sea is not nowhere. An order issued to her waits in her queue and runs the moment she
 * is alongside (F.2, "sell the cloves when you get to Amsterdam"), so the market her orders will
 * execute in is `voyage.to` — not wherever a list of ports happens to begin.
 *
 * ADDED 2026-08-22 BECAUSE THERE WERE FOUR SPELLINGS OF IT AND ONE OF THEM WAS WRONG — spaghetti,
 * in the word docs/NO_SPAGHETTI.md §1 asks for. Three read `fleet.port ?? fleet.voyage?.to` inline
 * (`features/command/CommandScreen.tsx`, `features/command/OrderComposer.tsx`,
 * `features/market/MarketScreen.tsx:portOfPlayer`); the fourth, `features/port/PortScreen.tsx`,
 * read only `fleet.port` and fell back to `snapshot.ports[0]` — so with the only fleet at sea the
 * Port tab opened on Acapulco, ~10,000 nm away, and composed orders from there that would have run
 * at the port she was actually bound for. Four answers to one question, and the fourth could not
 * agree with the other three.
 */
export function fleetPortCode(fleet: FleetView): string | null {
  // Which state she is in is where.ts's one rule (voyage first); this only names the port.
  const where = whereabouts(fleet)
  return where.kind === 'docked' ? where.port : where.kind === 'sailing' ? where.to : null
}

/**
 * WHERE THE HOUSE IS — the harbour a screen with no explicit choice should open on.
 *
 * A fleet ALONGSIDE wins over a fleet at sea, because a docked hull can act now. Only when nothing
 * is alongside does a fleet's destination stand in. Null when the house has no fleet at all, which
 * is the only case where a screen may reasonably fall back to the world's first port.
 */
export function housePortCode(fleets: readonly FleetView[]): string | null {
  // "Alongside" is where.ts's one rule, never a bare `port` read (a SAILING row outranks a stale port).
  for (const f of fleets) {
    const where = whereabouts(f)
    if (where.kind === 'docked') return where.port
  }
  for (const f of fleets) {
    const bound = fleetPortCode(f)
    if (bound) return bound
  }
  return null
}

/** SOME HULLS, READ TOGETHER: a whole fleet, or one ship of it as `{ ships: [ship] }` (the Fleets tab's ship page, 2026-11-14). The folds below
 *  ask for nothing but the hulls, so one fold answers for a fleet and for a single ship and there is no second copy for the ship. */
export type Hulls = Pick<FleetView, 'ships'>

/** Hull condition, 0–1. `durability` and `max_durability` are both served; the ratio is not. */
export function hullFraction(ship: Pick<FleetShip, 'durability' | 'max_durability'>): number {
  return ship.max_durability > 0 ? ship.durability / ship.max_durability : 0
}

/** Everything aboard, in tuns: trade cargo (bulk already applied by the server) plus the stores
 *  that compete with it for the same hold. DESIGN C.3 — "every tun of water is a tun of pepper you
 *  did not carry" — and it is exactly the term `public.fleet_free_hold` subtracts (0007:127). */
export function shipHoldUsed(ship: FleetShip): number {
  return ship.cargo_tuns + shipStoresInHold(ship)
}

/** 0345 (owner row 221): the tuns of stores that take HOLD room — all of them while they share the hold, none while
 *  the server serves her own stores space (`stores_cap`, only while `ship_stores_separate` is lit). The client's
 *  mirror of `public.stores_in_hold`; the server's `free_hold` stays the only figure anything decides on. */
export function shipStoresInHold(ship: Pick<FleetShip, 'water_t' | 'food_t' | 'stores_cap'>): number {
  return ship.stores_cap == null ? ship.water_t + ship.food_t : 0
}

/** 0345: her stores space, when the server serves one (lit), as `aboard / cap` tuns. Null while the stores share the hold. */
export function fleetStoresSpace(fleet: Hulls): { aboardT: number; capT: number } | null {
  if (fleet.ships.length === 0 || fleet.ships.some((s) => s.stores_cap == null)) return null
  return {
    aboardT: fleet.ships.reduce((n, s) => n + s.water_t + s.food_t, 0),
    capT: fleet.ships.reduce((n, s) => n + (s.stores_cap ?? 0), 0),
  }
}

/**
 * Room for the next parcel IN ONE HULL — the per-ship term of `public.fleet_free_hold` (0017:183).
 *
 * THIS IS NOT A SECOND ANSWER TO "how much room has this fleet". That question is answered ONCE,
 * by the server, and arrives as `FleetView.free_hold`; nothing may sum this function to reproduce
 * it. It exists because the server serves the free hold per FLEET and the ships table prints a
 * per-HULL column, which no RPC carries. The rejected alternative was to serve a per-ship
 * `free_hold` too: a second served number for the same rule is the duplication in a costlier
 * place, and the row already prints both terms of the subtraction beside it.
 */
export function shipHoldFree(ship: FleetShip): number {
  return Math.max(0, ship.hold - shipHoldUsed(ship))
}

/** What the fleet can hold when empty — a fold of the served STOWED capacities (0017:156), which
 *  the server does not total anywhere. It is the denominator of the hold gauge, never a term in
 *  "how much room is left": that is `fleet.free_hold`. */
export function fleetHoldTotal(fleet: Hulls): number {
  return fleet.ships.reduce((n, s) => n + s.hold, 0)
}

export function fleetHoldUsed(fleet: FleetView): number {
  return fleet.ships.reduce((n, s) => n + shipHoldUsed(s), 0)
}

/** A WHOLE HOLD OF ONE GOOD, in units: what her hold takes of it with nothing else aboard but her stores (`bulk`: the tons one unit
 *  takes, `goods.bulk`). A count to ASK a price for ("what would a hold of this bring"), never a room check: what she can load now is
 *  the server's (`world.buy_capacity`). 0 with no hold or no bulk. */
export function fleetHoldUnits(fleet: Hulls, bulk: number): number {
  if (!(bulk > 0)) return 0
  const room = fleet.ships.reduce((n, s) => n + s.hold - shipStoresInHold(s), 0)
  return Math.max(0, Math.floor(room / bulk))
}

/**
 * WHAT THE HOLD IS MADE OF — the owner, 2026-10-20 (docs/OWNER_REQUESTS.md row 179):
 *
 *     "show how much cargo is consist of. % of provision, % of trade goods and so on."
 *
 * There is nothing new to enforce here. Provisions have come out of the SAME hold as trade goods
 * since migration 0007: `public.fleet_free_hold` subtracts `ship_cargo_tuns + water_t + food_t`
 * from the stowed capacity, which is DESIGN C.3 — "every tun of water is a tun of pepper you did
 * not carry". This fold only SPLITS the figure the hold gauge already prints as one number, so a
 * player can see which half of a full hold is barrels and which half is pepper.
 *
 * THE THIRD SHARE IS NOT "ROOM FOR THE NEXT PARCEL". index.ts's standing rule holds: that question
 * is answered once, by the server, and arrives as `FleetView.free_hold`. `free` here is the
 * REMAINDER of the same `used / total` the gauge draws, so the three shares always add to the whole
 * hold and the picture cannot contradict the bar beside it. The two agree to the tun except on a
 * hull stowed past its capacity, where the served figure clamps per hull and this one does not —
 * and `fleet.free_hold` stays the only figure anything may decide on.
 */
export interface HoldBreakdown {
  /** Tuns of trade goods aboard — the served `cargo_tuns`, bulk already applied. */
  goodsT: number
  /** Tuns of water and food aboard — the stores that compete for the same hold. */
  provisionsT: number
  /** The rest of the stowed hold, in tuns. A SHARE for reading, never a room check. */
  freeT: number
  /** The stowed hold in total, `fleetHoldTotal`. Zero for a fleet with no hulls. */
  totalT: number
  /** The same three as fractions of `totalT`, adding to 1. All zero when there is no hold. */
  goodsShare: number
  provisionsShare: number
  freeShare: number
}

export function fleetHoldBreakdown(fleet: Hulls): HoldBreakdown {
  const totalT = fleetHoldTotal(fleet)
  const goodsT = fleet.ships.reduce((n, s) => n + s.cargo_tuns, 0)
  const provisionsT = fleet.ships.reduce((n, s) => n + shipStoresInHold(s), 0)   // 0345: none, lit (their own space)
  const freeT = Math.max(0, totalT - goodsT - provisionsT)
  if (totalT <= 0) {
    return { goodsT, provisionsT, freeT, totalT, goodsShare: 0, provisionsShare: 0, freeShare: 0 }
  }
  const goodsShare = Math.min(1, goodsT / totalT)
  const provisionsShare = Math.min(1 - goodsShare, provisionsT / totalT)
  return {
    goodsT,
    provisionsT,
    freeT,
    totalT,
    goodsShare,
    provisionsShare,
    freeShare: Math.max(0, 1 - goodsShare - provisionsShare),
  }
}

/** The worst hull in the fleet — what a REPAIR order is really about. 1 when there are no hulls. */
export function worstHullFraction(fleet: FleetView): number {
  if (fleet.ships.length === 0) return 1
  return Math.min(...fleet.ships.map(hullFraction))
}

/**
 * THE ONE READING OF A FLEET'S WORN FITTINGS (0158, served only while gear wear bites): how many mounted
 * units carry wear, and how well the weakest of them works (per cent). `units` 0 when nothing is worn, or
 * when the server serves no wear at all (the switch off): the ship sheet, the yard's face and the repair
 * tray all ask this, so they cannot count differently.
 */
export function wornFittings(fleet: { readonly ships: readonly { readonly racks?: readonly ShipRack[] }[] }): { units: number; worstWorks: number | null } {
  let units = 0
  let worst: number | null = null
  for (const ship of fleet.ships) {
    for (const rack of ship.racks ?? []) {
      for (const u of rack.fitted) {
        if (u.wear === undefined || u.wear <= 0) continue
        units += 1
        if (u.works_pct !== undefined) worst = worst === null ? u.works_pct : Math.min(worst, u.works_pct)
      }
    }
  }
  return { units, worstWorks: worst }
}

/**
 * THE ONE READING OF A FLEET'S HANDS. Every question a screen asks about crew is answered from
 * this single fold, because they were being answered from three:
 *
 *   berths  `features/command/fleetLimits.ts` folded `Σ max(0, crew_max − crew)` while
 *           `features/port/PortScreen.tsx` spelt the same thing `max(0, max − aboard)`. They are
 *           NOT the same function once a hull is over-crewed, and only one of them matches the
 *           server: `cmd.do_hire` raises E_CREW_MAX on `sum(c.crew_max - s.crew)` with no per-hull
 *           clamp at all (migration 0007:659). That is the spelling kept here.
 *   short   the hands HIRE naturally suggests, folded per hull because a hull that is over-crewed
 *           does not lend its surplus to a hull that is under-crewed.
 */
export interface CrewCount {
  aboard: number
  /** The complement below which a hull sails short-handed (the server's B.3 crew penalty). */
  required: number
  /** Berths in total — what the hulls were built to carry. */
  max: number
  /** Berths still empty — HIRE's ceiling, `sum(crew_max - crew)` exactly as E_CREW_MAX counts it. */
  berths: number
  /** Hands still needed to sail her at all — `Σ max(0, crew_required − crew)`. */
  short: number
}

export function fleetCrew(fleet: Hulls): CrewCount {
  const totals = fleet.ships.reduce(
    (acc, s) => ({
      aboard: acc.aboard + s.crew,
      required: acc.required + s.crew_required,
      max: acc.max + s.crew_max,
      short: acc.short + Math.max(0, s.crew_required - s.crew),
    }),
    { aboard: 0, required: 0, max: 0, short: 0 },
  )
  return { ...totals, berths: totals.max - totals.aboard }
}

export function fleetStores(fleet: Hulls): { waterT: number; foodT: number } {
  return {
    waterT: fleet.ships.reduce((n, s) => n + s.water_t, 0),
    foodT: fleet.ships.reduce((n, s) => n + s.food_t, 0),
  }
}

/** One good, folded across the hulls that carry it. */
export interface CargoLine {
  /** goods CODE — the key of `FleetShip.cargo`. */
  code: string
  /** UNITS aboard, as the cargo map counts them (NOT tuns: bulk is applied in `cargo_tuns`). */
  qty: number
}

/**
 * WHAT IS ABOARD, FOLDED ACROSS THE HULLS — the ONE fold, keyed by goods CODE.
 *
 * There were three. This one, `fleetLimits.cargoManifest` (the same fold, without the guard below,
 * so a hull carrying a zero-quantity key offered "SELL 0") and `fleetLimits.cargoAboard` (the same
 * fold again, for one code). A manifest is a property of a FLEET, not of the tab that offers a
 * SELL, so the two copies in the Command screen are deleted and everything reads this.
 *
 * `FleetShip.cargo` is `Record<goodCode, qty>` — a MAP, not the fixture's list of lots — so there
 * is no per-lot purchase price to fold. What the cargo COST is not folded here either: since 0081
 * the server serves it, already averaged, as `FleetView.cargo_basis`, and `paidPerTun` below is
 * the one reading of it.
 *
 * STRUCTURAL, so a merchant's served card (`MerchantCard.ships`, 0099) is folded by the same
 * function — the merchant sheet used to keep a fourth copy of this loop.
 */
export function fleetCargoByCode(fleet: {
  readonly ships: readonly { readonly cargo: Readonly<Record<string, number>> }[]
}): Record<string, number> {
  const byGood: Record<string, number> = {}
  for (const ship of fleet.ships) {
    for (const [code, qty] of Object.entries(ship.cargo)) {
      // A key with nothing behind it is not a parcel. Dropping it here is what stops a SELL picker
      // listing a good the fleet does not carry.
      if (!Number.isFinite(qty) || qty <= 0) continue
      byGood[code] = (byGood[code] ?? 0) + qty
    }
  }
  return byGood
}

/**
 * WHAT SHE PAID, PER TUN, FOR THE GOOD ABOARD — the ONE reading of `FleetView.cargo_basis` (0081).
 * Null when the fleet carries none of it, or when what it carries came aboard without a price;
 * a screen prints nothing for a null, never a zero. The trade tray reads it for the buy and sell
 * faces; a cargo table on FLEETS is the plausible second reader, and it reads THIS.
 */
export function paidPerTun(fleet: FleetView, code: string): number | null {
  const paid = fleet.cargo_basis?.[code]
  return typeof paid === 'number' && Number.isFinite(paid) ? paid : null
}

/** The same manifest as a stable, code-sorted list — what a cargo table prints. */
export function fleetCargo(fleet: Hulls): CargoLine[] {
  return Object.entries(fleetCargoByCode(fleet))
    .map(([code, qty]) => ({ code, qty }))
    .sort((a, b) => a.code.localeCompare(b.code))
}

/** The voyage's completion, 0–1, from the two served distances. Null when not at sea. */
export function voyageFraction(fleet: FleetView): number | null {
  const v = fleet.voyage
  if (!v) return null
  if (v.total_nm <= 0) return 1
  return Math.max(0, Math.min(1, v.nm_done / v.total_nm))
}

/** The arrival instant, in ms — `eta` is an ISO string, read through the one `instantMs`.
 *  Structural: a merchant's served voyage (0099) carries the same `eta` and is read the same way. */
export function voyageEtaMs(fleet: { readonly voyage: { readonly eta: string } | null }): number | null {
  return fleet.voyage ? instantMs(fleet.voyage.eta) : null
}

/** When a REPAIRING (or otherwise occupied) fleet comes free. Also an ISO string. */
export function busyUntilMs(fleet: FleetView): number | null {
  return instantMs(fleet.busy_until)
}

