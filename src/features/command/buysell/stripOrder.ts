export type Strip = 'event' | 'voyage' | 'goal'

/** THE ONE PRIORITY: which strip stands, then the others (in order) that go behind More. */
export function stripOrder(hasEvent: boolean, hasVoyage: boolean): { first: Strip; rest: Strip[] } {
  const all: Strip[] = [...(hasEvent ? (['event'] as const) : []), ...(hasVoyage ? (['voyage'] as const) : []), 'goal']
  return { first: all[0], rest: all.slice(1) }
}

