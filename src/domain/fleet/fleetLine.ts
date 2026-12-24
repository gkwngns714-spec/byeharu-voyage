import { formatArrival, formatRealShort, instantMs } from '../../lib/format'
import { t } from '../../lib/i18n'
import type { FleetView } from '../../lib/rpc'
import { busyUntilMs, voyageEtaMs, voyageFraction } from './derive'
import { inBattle } from './hold'
import { joinPieces, whereParts, whereabouts, type Whereabouts, type WherePiece } from './where'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE FLEET LINE: WHAT ONE OF YOUR FLEETS IS DOING, IN ONE SET OF WORDS (UX plan 2026-12-15, item A2; PLAN section 8)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// SPAGHETTI, named (docs/design/ux-review-2026-12-15/STRUCTURE.md 3.3): a fleet's state was drawn by 13 renderers. Two helper files
// were both named `fleetLine.ts` (features/fleets: the countdown; features/map: the chart's fleet turned back into the where-rule) and
// Cargo kept its own (`useWhere`, with its own arrow). The same fleet read "to Porto · 3m" on HQ and the Map, "Lisbon [bar] Porto 3m"
// on Fleets, "At sea · Lisbon → Porto · 3m" on Cargo, "to Porto, arrives in 3m" on Trade and "Sailing to Porto, in 3m" in her orders.
// The countdown to a battle's end, to her port time and to her peace stood on Fleets only.
//
// THIS FILE IS THE ONE SOURCE OF THOSE WORDS. Every screen that says what a fleet of yours is doing asks `fleetLine` and draws the
// answer with the one row (components/fleet/FleetRow.tsx: the card, the compact row, or the bare line under a title that already
// carries her name):
//   in port     `Lisbon`                        and ` · Ready in 0:42` while her port time runs
//   at anchor   `anchored · 33.0°N 15.0°W`
//   at sea      `to Porto · 3m`                 `to Porto · due` once her hour has come; `to Porto · In battle 1:20` in a fight
//   unplaced    the served status, lower-case
// WHERE is `where.ts`'s one rule and one sentence (the one another captain's ship is printed with too, live/merchantLine.ts); WHEN is
// the countdown below. Nothing here settles a voyage: past the instant the word is "due", never "arrived", because the next read is
// what lands her.
//
// NOT IN THE LINE: the city she left. Only two reads serve it (world.workers, world.cargo), so a line that named it would read
// differently on the screens that have neither. Fleets and Cargo hand it to the row as its own cell (`from`).
//
// Pure: no React, no store, no clock (the instant is passed in). Every figure is the server's.

export interface FleetLine {
  /** The one classification (where.ts). */
  where: Whereabouts
  /** Where she is, or where she is bound, in pieces a screen may draw as links: `Lisbon` · `to Porto`. */
  place: WherePiece[]
  /** The countdown beside it, or null when nothing is counting. */
  due: string | null
  /** She is in a battle: the countdown is the battle's and reads as a warning. */
  battle: boolean
  /** At sea: how far along her passage (0 to 1); null in port, and when no position is served. */
  fraction: number | null
  /** The whole line in pieces (`to `, the harbour, ` · 3m`), for a screen that draws its places as links. */
  parts: WherePiece[]
  /** The whole line as plain words: `to Porto · 3m`. */
  text: string
}

/** The mark between where and when (the one `where.ts` puts before a merchant's clock). */
export const LINE_JOIN = ' · '

/** The countdown: to her arrival, or to the moment a busy fleet comes free. Null when nothing is counting; "due" once the instant has
 *  passed and the server has not yet been asked. */
function fleetDue(fleet: FleetView, nowMs: number): string | null {
  // 0237 (docs/CLOSED_ECONOMY.md §4c): in her port time — "Ready in 0:42" (a live countdown; served only while in it)
  const ready = fleet.voyage ? null : instantMs(fleet.ready_at)
  if (ready !== null && ready > nowMs) return t('domain.readyIn', { t: formatRealShort(ready - nowMs) })
  // 0323 (docs/WORLD_POWERS.md 5.2): in a battle, in port or at sea, the clock is the battle's. Past it she is due, or sailing on to her arrival.
  const until = inBattle(fleet) ? busyUntilMs(fleet) : null
  if (until !== null && until > nowMs) {
    // 0333: while the navy is still on her way, the line says so. Once there she is simply in the fight.
    const navy = instantMs(fleet.navy_at)
    const clock = t('domain.inBattle', { t: formatRealShort(until - nowMs) })
    return navy !== null && navy > nowMs ? `${clock}${LINE_JOIN}${t('domain.navyArrives', { t: formatRealShort(navy - nowMs) })}` : clock
  }
  const at = voyageEtaMs(fleet) ?? busyUntilMs(fleet)
  // 0432: after a battle she was set upon in, five minutes no pirate raids her: "Peace 4:12" beside her clock
  const peace = instantMs(fleet.peace_until)
  const calm = peace !== null && peace > nowMs ? t('domain.peace', { t: formatRealShort(peace - nowMs) }) : null
  if (at === null) return calm
  // the one time-to-arrive text (lib/format/time.ts): the wait, or "due" once her hour has come
  const due = formatArrival(at, nowMs)
  return calm ? `${due}${LINE_JOIN}${calm}` : due
}

/** THE ONE LINE ABOUT WHAT A FLEET OF YOURS IS DOING. `portName`: a harbour's name by its code. */
export function fleetLine(fleet: FleetView, portName: (code: string) => string, nowMs: number): FleetLine {
  const where = whereabouts(fleet)
  const place = whereParts(where, portName)
  const due = fleetDue(fleet, nowMs)
  const parts = due === null ? place : [...place, `${LINE_JOIN}${due}`]
  return { where, place, due, battle: inBattle(fleet), fraction: where.kind === 'sailing' ? voyageFraction(fleet) : null, parts, text: joinPieces(parts) }
}
