// ═══════════════════════════════════════════════════════════════════════════════════════════════
// WHILE YOU WERE AWAY — what her routes and her purse did between the last time this device saw the game and now.
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// §7B (docs/NO_SPAGHETTI.md), answered before the first line (2026-11-16, the content plan's slice B):
//   CONCEPT       "the difference between two readings the client already has": the routes book's ALL-TIME counters
//                 (`earnings.total.laps` / `.net`, 0278, the same figures the route's page prints and History's lap
//                 lines add up to) and the purse (`ducats`, the ledger's balance), kept once as a MARK when she was
//                 last here and read again now. Laps closed = counter now − counter then; their net likewise.
//   LIVES HERE    src/domain/route, pure: no React, no store, no storage. The card (src/app/AwayCard.tsx) keeps the
//                 mark and draws the report.
//   WHY COUNTERS  the book serves only the last ten laps, and a game day on production is five minutes: an evening
//                 away closes more than ten. The all-time counters never reset, so the difference is exact however
//                 many closed. A route the mark does not know (made on another device) counts all its laps.
//   WRONG SHAPE   a figure made here that is not a difference of two served figures; a lap counted by its time
//                 (the device clock and the server's are not one clock).
//   THE LAND      (0458, docs/design/land-2026-11.md 6.7: "the While away card gains one line from the same read") one
//                 line, "Party: 86 Iron · Mining 31": what the party has brought home and is not yet collected, as
//                 `world.land` serves it (the turns home and not booked, and what waited for room), and the skill's level.
//                 Not a difference: the land keeps its own count until Collect, so the served figure is already "since".

import type { LandView, StandingRoute, StandingRouteBook } from '../../lib/rpc'

/** Away means the game was not seen on this device for at least this long. THREE MINUTES (2026-12-27; it was ten, the content plan's
 *  "ten minutes or more", from when a trip took an hour): a trip is 3 to 14 minutes now, and a newcomer who left for nine came back to
 *  a purse 21,000 fuller with nothing said. Three is the shortest trip, so anyone gone for a whole trip is told; a glance at another tab
 *  is shorter than that and is told nothing. The card is drawn only when something happened or something needs her (`awayReport`). */
export const AWAY_MS = 3 * 60_000

/** Away long enough that what already needed her when she left is worth saying again (2026-12-27). Under it, a return with nothing else to
 *  tell is told only of what is new: the same "Idle" lines after every three minutes would be a nag, not news. */
export const AWAY_LONG_MS = 60 * 60_000

/** What this device saw when it last had the game open: when, the purse, and each route's all-time counters. */
export interface SeenMark {
  at: number
  ducats: number | null
  routes: Record<string, { laps: number; net: number }>
  /** What already needed her then (`needKey`s of the last needs read); absent on a mark kept before 2026-12-27: none known. */
  needs?: readonly string[]
}

export interface AwayRoute {
  id: string
  name: string
  /** Port CODES in order (for `routeTitle`). */
  stops: string[]
  /** Laps closed since the mark. */
  laps: number
  /** The net of those laps, as the server summed them. */
  net: number
  /** The route needs her: stopped, blocked, or paused by the game (not by her). */
  stuck: boolean
  route: StandingRoute
}

/** 0458: the land's line: what the party has home and not collected (units of `good`), and the skill's level. */
export interface AwayLand {
  good: string | null
  n: number
  skill: string
  /** 0461: null when the job is another skill's than the one read (its level is not in this read). */
  level: number | null
}

export interface AwayReport {
  /** When she was last here (the mark's time, this device's clock). */
  since: number
  routes: AwayRoute[]
  /** 0458: the land's line; null when the land is dark or the party has nothing home. */
  land: AwayLand | null
  /** The purse now less the purse then; null when either is unknown or it did not move. */
  money: number | null
}

/** The mark to keep now. */
export function seenMark(at: number, ducats: number | null, book: StandingRouteBook | null, needs: readonly string[] = []): SeenMark {
  const routes: SeenMark['routes'] = {}
  for (const r of book?.routes ?? []) routes[r.id] = { laps: r.earnings?.total.laps ?? 0, net: r.earnings?.total.net ?? 0 }
  return { at, ducats, routes, needs }
}

/** A kept mark read back; null for nothing kept, or for anything that is not a mark. */
export function parseSeenMark(raw: string | null): SeenMark | null {
  if (!raw) return null
  try {
    const j = JSON.parse(raw) as Partial<SeenMark> | null
    if (!j || typeof j.at !== 'number' || !Number.isFinite(j.at) || typeof j.routes !== 'object' || j.routes === null) return null
    return { at: j.at, ducats: typeof j.ducats === 'number' ? j.ducats : null, routes: j.routes as SeenMark['routes'], needs: Array.isArray(j.needs) ? j.needs.filter((k): k is string => typeof k === 'string') : [] }
  } catch {
    return null
  }
}

/** What the card need not say by itself: the needs she left behind, unless she was gone long (`AWAY_LONG_MS`). */
export function needsKnown(then: SeenMark | null, now: number): readonly string[] {
  return then && now - then.at < AWAY_LONG_MS ? (then.needs ?? []) : []
}

/** A route that needs her: the server's own state words, `stopped` and `blocked`, or a pause she did not make. */
export function routeStuck(route: StandingRoute): boolean {
  return route.state === 'stopped' || route.state === 'blocked' || (route.state === 'paused' && route.paused_reason !== 'player')
}

/** 0458: the land's line from the Land tab's own read, or null (dark, no company, nothing home to collect). */
export function awayLand(view: LandView | null): AwayLand | null {
  if (!view || !view.enabled || !view.company) return null
  const p = view.party
  const n = p.progress.new + p.waiting
  if (n <= 0) return null
  // 0461: the skill whose job it is (a smith's, read through Mining's view, is Smithing's); its level only when it is the skill read
  const skill = p.terms?.skill ?? view.skill.code
  return { good: p.good ?? p.waiting_good, n, skill, level: skill === view.skill.code ? view.skill.level : null }
}

/**
 * What happened since `then`, or null when nothing did (no lap closed, no route needs her, the purse did not move) —
 * so a player with nothing to report never sees the card. Not away (`now - then.at < AWAY_MS`) is null too.
 */
export function awayReport(
  then: SeenMark,
  now: number,
  ducats: number | null,
  book: StandingRouteBook | null,
  land: AwayLand | null = null,
): AwayReport | null {
  if (now - then.at < AWAY_MS) return null
  const routes: AwayRoute[] = []
  for (const r of book?.routes ?? []) {
    const was = then.routes[r.id] ?? { laps: 0, net: 0 }
    const total = r.earnings?.total ?? { laps: 0, net: 0 }
    const laps = Math.max(0, total.laps - was.laps)
    const stuck = routeStuck(r)
    if (laps === 0 && !stuck) continue
    routes.push({ id: r.id, name: r.name, stops: r.stops.map((s) => s.port), laps, net: laps > 0 ? total.net - was.net : 0, stuck, route: r })
  }
  const money = ducats !== null && then.ducats !== null && ducats !== then.ducats ? ducats - then.ducats : null
  if (routes.length === 0 && money === null && land === null) return null
  return { since: then.at, routes, money, land }
}
