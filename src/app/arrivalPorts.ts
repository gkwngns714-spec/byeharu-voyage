import { str } from '../lib/json'
import type { LedgerEvent, PlayerHouse } from '../lib/rpc'

// "NEW PORT" ONLY FOR A HARBOUR TRULY NEW TO HER (the play review of 2026-12-06, desktop 6: Lisbon, the founding city, was greeted
// "New port" on her first return; the served `ports_reached` counts the harbours she has ARRIVED at, and she was founded there without
// arriving). The arrival card (ArrivalCard.tsx) says "New port" only for an arrival at a harbour that is not one of her HQ cities and
// that no earlier event of hers names.

/** The harbours her events say she had been to: founded, bought or sold there, sailed from or to it. */
export function knownPortsOf(events: readonly LedgerEvent[]): string[] {
  const out: string[] = []
  for (const e of events) {
    if (e.kind === 'FOUNDED' || e.kind === 'BOUGHT' || e.kind === 'SOLD') out.push(str(e.payload, 'port') ?? '')
    else if (e.kind === 'VOYAGE_REPORT' || e.kind === 'DEPARTED') out.push(str(e.payload, 'from') ?? '', str(e.payload, 'to') ?? '')
  }
  return out.filter((c) => c !== '')
}

/** How many of these arrivals came to a harbour truly new to her: not an HQ city, not one an earlier event names. */
export function newHarbours(arrivals: readonly { to: string | null }[], known: ReadonlySet<string>, house: PlayerHouse | null): number {
  const hq = new Set((house?.hq?.list ?? []).map((h) => h.port))
  return new Set(arrivals.flatMap((a) => (a.to !== null && !known.has(a.to) && !hq.has(a.to) ? [a.to] : []))).size
}
