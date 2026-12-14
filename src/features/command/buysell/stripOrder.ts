export type Strip = 'event' | 'news' | 'voyage' | 'goal'

/** THE ONE PRIORITY: which strip stands, then the others (in order) that go behind More. */
export function stripOrder(hasEvent: boolean, hasVoyage: boolean, hasNews = false): { first: Strip; rest: Strip[] } {
  // an event, then the week's price news at this city (0576: it changes what she buys too), then the first voyage, then the goal
  const all: Strip[] = [
    ...(hasEvent ? (['event'] as const) : []),
    ...(hasNews ? (['news'] as const) : []),
    ...(hasVoyage ? (['voyage'] as const) : []),
    'goal',
  ]
  return { first: all[0], rest: all.slice(1) }
}

