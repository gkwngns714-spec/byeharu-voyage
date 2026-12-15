export type Strip = 'event' | 'news' | 'voyage' | 'goal'

/** THE ONE PRIORITY: which strip stands (null: none has anything to say), then the others (in order) that go behind More. */
export function stripOrder({ event, news, voyage, goal }: Record<Strip, boolean>): { first: Strip | null; rest: Strip[] } {
  // an event, then the week's price news at this city (0576: it changes what she buys too), then the first voyage, then the goal
  const all: Strip[] = [
    ...(event ? (['event'] as const) : []),
    ...(news ? (['news'] as const) : []),
    ...(voyage ? (['voyage'] as const) : []),
    ...(goal ? (['goal'] as const) : []),
  ]
  return { first: all[0] ?? null, rest: all.slice(1) }
}

