import type { GoodPriceRow } from '../../lib/rpc'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// ONE CITY OF A GOOD'S PRICES, NAMED ON THE ROW (the play-test of 2026-12-28: "no good says where it sells; I must open each city",
// and the Prices table that answers it stood three presses deep, found after 26 minutes)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// The Prices table (`world.good_prices`, 0563) lists a good at every city she knows a price of. A row of a list (a good on Trade's
// Buy, a job's sheet) names ONE of those cities beside the press that opens the table. This file is the one rule for WHICH city.
// It prices nothing: every figure it hands back is a served row of that read, untouched.
//
//   A CITY MAY BE NAMED only when all of this holds:
//     · she knows its price THIS WEEK: the city is in her light (the listed price now), or a fleet of hers saw it since the week's
//       list turned. A price seen before the turn is last week's list: the table still shows it with its age; a row does not name it.
//     · the city is in a square of her chart that is open (`open`): a city in a closed square cannot be sailed to.
//     · the read names a time to it (`seconds`): a stored course reaches it for a fleet of hers that can sail now.
//   What a city refuses for its culture has no price in the read at all (public.price_shown), so it is never named.
//
//   WHERE IT SELLS   the city that pays most a unit, other than the one she buys it at; of two that pay the same, the nearer.
//   WHERE IT IS SOLD the nearest city that sells it; of two as near, the cheaper.
//
// IT IS A FACT, NOT AN ANSWER: the listed price of one unit and how far. No profit is worked out, nothing is sorted or marked by it,
// and what a whole hold fetches (the price falls as she sells) is the table's lot column and the Send tray's Planned.

export interface NearRule {
  /** Is this city (port CODE) in an open square of her chart? */
  readonly open: (port: string) => boolean
  /** The instant this week's list turned (ms); null: not known, so only a city in her light counts. */
  readonly sinceMs: number | null
}

function known(r: GoodPriceRow, rule: NearRule): boolean {
  if (r.seconds === null || !rule.open(r.port)) return false
  if (r.live) return true
  const seen = r.seen_at === null ? Number.NaN : Date.parse(r.seen_at)
  return rule.sinceMs !== null && seen >= rule.sinceMs
}

/** Where the good sells: the city that pays most a unit, other than `from` (the city it is bought at). Null: none she may name. */
export function sellsAt(rows: readonly GoodPriceRow[], from: string | null, rule: NearRule): GoodPriceRow | null {
  let best: GoodPriceRow | null = null
  for (const r of rows) {
    if (r.sell === null || r.port === from || !known(r, rule)) continue
    if (best === null || r.sell > (best.sell as number) || (r.sell === best.sell && (r.seconds as number) < (best.seconds as number))) best = r
  }
  return best
}

/** Where the good is sold: the nearest city that sells it. Null: no city she may name sells it. */
export function soldAt(rows: readonly GoodPriceRow[], rule: NearRule): GoodPriceRow | null {
  let near: GoodPriceRow | null = null
  for (const r of rows) {
    if (r.buy === null || !known(r, rule)) continue
    if (near === null || (r.seconds as number) < (near.seconds as number) || (r.seconds === near.seconds && r.buy < (near.buy as number))) near = r
  }
  return near
}
