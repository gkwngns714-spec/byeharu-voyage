import { formatArrival, formatRealShort, instantMs } from '../../lib/format'
import { t } from '../../lib/i18n'
import type { FleetView } from '../../lib/rpc'
import { busyUntilMs, voyageFraction } from './derive'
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
//   in port     `Lisbon`
//   at anchor   `anchored · 33.0°N 15.0°W`
//   at sea      `to Porto · 3m`                 `to Porto · due` once her hour has come
//   unplaced    her served status in plain words (`adrift`, `cannot sail`)
// WHERE is `where.ts`'s one rule and one sentence (the one another captain's ship is printed with too, live/merchantLine.ts); WHEN is
// her arrival. Nothing here settles a voyage: past the instant the word is "due", never "arrived", because the next read is what
// lands her.
//
// WHAT ELSE IS COUNTING stands beside the line as NOTES, each with the word that says what its time is, and never in the arrival's
// place (review of #1035: in a battle at sea the battle's clock had replaced her arrival's, and a repair read "Lisbon · 12m"):
//   `Ready in 42s`       her port time (0237)
//   `Repairing 12m`      a repair in port; `Busy 12m` for any other hold the server gives her
//   `In battle 1m 20s`   a fight, in port or at sea (0323), and `Navy arrives 40s` while the navy is on her way (0333)
//   `Peace 4m 12s`       after a battle she was set upon in (0432)
// A note whose instant has passed keeps its word and drops its clock (`Repairing`): the next read is what frees her.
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
  /** At sea: the countdown to her arrival (`3m`, `due`). Null when she is not under way. */
  arrive: string | null
  /** What else is counting, each with its own word: `In battle 1m 20s`, `Navy arrives 40s`, `Peace 4m`, `Ready in 42s`, `Repairing 12m`. */
  notes: string[]
  /** She is in a battle: the line reads as a warning. */
  battle: boolean
  /** At sea: how far along her passage (0 to 1); null in port, and when no position is served. */
  fraction: number | null
  /** The line in pieces (`to `, the harbour, ` · 3m`), for a screen that draws its places as links. */
  parts: WherePiece[]
  /** The line as plain words: `to Porto · 3m`. */
  text: string
  /** The line and its notes as one string, for a place that prints a single sentence: `to Porto · 3m · In battle 1m 20s`. */
  full: string
}

/** The mark between where and when (the one `where.ts` puts before a merchant's clock). */
export const LINE_JOIN = ' · '

/** A note: its word, and its clock while the instant is ahead. Past it the word stands alone. */
function note(key: Parameters<typeof t>[0], untilMs: number, nowMs: number): string {
  return t(key, { t: untilMs > nowMs ? formatRealShort(untilMs - nowMs) : '' }).trim()
}

/** WHAT ELSE IS COUNTING beside her arrival, in the order a screen prints it. */
function fleetNotes(fleet: FleetView, nowMs: number): string[] {
  const notes: string[] = []
  // 0237 (docs/CLOSED_ECONOMY.md §4c): in her port time: "Ready in 42s" (served only while in it)
  const ready = fleet.voyage ? null : instantMs(fleet.ready_at)
  if (ready !== null && ready > nowMs) notes.push(note('domain.readyIn', ready, nowMs))
  const until = busyUntilMs(fleet)
  if (inBattle(fleet)) {
    // 0323 (docs/WORLD_POWERS.md 5.2): a battle, in port or at sea. At sea her arrival keeps its own place in the line; once the
    // battle's instant has passed there she is simply sailing on.
    if (until !== null && (until > nowMs || !fleet.voyage)) notes.push(note('domain.inBattle', until, nowMs))
    // 0333: while the navy is still on her way, a note says so. Once there she is simply in the fight.
    const navy = instantMs(fleet.navy_at)
    if (until !== null && until > nowMs && navy !== null && navy > nowMs) notes.push(note('domain.navyArrives', navy, nowMs))
  } else if (until !== null && !fleet.voyage) {
    // any other hold in port: a repair, or whatever else the server keeps her for
    notes.push(note(fleet.status === 'REPAIRING' ? 'domain.repairing' : 'domain.busy', until, nowMs))
  }
  // 0432: after a battle she was set upon in, five minutes no pirate raids her
  const peace = instantMs(fleet.peace_until)
  if (peace !== null && peace > nowMs) notes.push(note('domain.peace', peace, nowMs))
  return notes
}

/** WHERE SHE IS, OR WHERE SHE IS BOUND: the line's words without its countdown (`Lisbon`, `to Porto`), for a place that may carry no
 *  clock of its own (Trade's top bar: the shell has one clock). */
export function fleetPlace(fleet: FleetView, portName: (code: string) => string): string {
  return joinPieces(whereParts(whereabouts(fleet), portName))
}

/** THE ONE LINE ABOUT WHAT A FLEET OF YOURS IS DOING. `portName`: a harbour's name by its code. */
export function fleetLine(fleet: FleetView, portName: (code: string) => string, nowMs: number): FleetLine {
  const where = whereabouts(fleet)
  const place = whereParts(where, portName)
  // the one time-to-arrive text (lib/format/time.ts): the wait, or "due" once her hour has come
  const arrive = where.kind === 'sailing' ? formatArrival(where.etaMs, nowMs) : null
  const notes = fleetNotes(fleet, nowMs)
  const parts = arrive === null ? place : [...place, `${LINE_JOIN}${arrive}`]
  const text = joinPieces(parts)
  return { where, place, arrive, notes, battle: inBattle(fleet), fraction: where.kind === 'sailing' ? voyageFraction(fleet) : null, parts, text, full: [text, ...notes].join(LINE_JOIN) }
}
