import type { LatLon } from '../../../lib/geo'
import type { HqMove } from '../../../lib/rpc'

// THE NUMBERS ON BEST MOVES' MAP mark harbours, not cards (see MovesMap.tsx): the one authority both the map and the cards read.

/** The trade cards of a list: the cards the map draws. */
export const tradeOf = (moves: readonly HqMove[]): HqMove[] => moves.filter((m) => m.kind === 'trade' && m.needs.to)

/** Each sale harbour's number, 1, 2, 3 ... in the order the cards first sell there. */
export function harbourMarks(moves: readonly HqMove[]): ReadonlyMap<string, number> {
  const marks = new Map<string, number>()
  for (const m of tradeOf(moves)) if (m.needs.to && !marks.has(m.needs.to)) marks.set(m.needs.to, marks.size + 1)
  return marks
}

/** The number a card wears: its sale harbour's, for a trade card only (the cards the map draws a course for); null for every other card. */
export const markOf = (marks: ReadonlyMap<string, number>, m: HqMove): number | null => (tradeOf([m]).length > 0 ? (marks.get(m.needs.to ?? '') ?? null) : null)


/** A card's course: each SAIL line's stored path as served; none where the server serves none. */
export function courseOf(m: HqMove): LatLon[][] {
  if (m.act.rpc !== 'cmd.issue_lines') return []
  return (m.act.args.lines ?? []).flatMap((l) => (l.path && l.path.length > 1 ? [l.path.map(([lat, lon]) => ({ lat, lon }))] : []))
}
