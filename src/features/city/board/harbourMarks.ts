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

