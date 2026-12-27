import { num, str } from '../lib/json'
import type { FleetJobParams, LedgerEvent, SnapshotGood } from '../lib/rpc'
import { goodCodesByName } from './standingRouteDraft'

// THE TRIP JUST SAILED, AS A STANDING JOB (owner row 402, Leg 1 "Repeat"; docs/design/gameplay-2026-12-07/systems-audit.md change 3).
// She came in at `here` from `there` and sold. The job is 0481's fixed run of the good she herself bought at `there` and sold at `here`
// (her own BOUGHT and SOLD events, matched by the fleet's name and the ports' codes those events carry), with 0516's two price limits
// filled in from the trip's own prices. Pure: it reads the facts handed in; every rule is the server's (cmd.set_fleet_job).
//
// THE LIMITS: the middle of what she paid a unit and what she was paid a unit, for both. A unit bought under it and sold over it never
// sells for less than it cost; the room either side is half the trip's own margin, so a day's drift does not stop her. Out of range she
// waits and says why (0516); she is not stopped.
//
// WHICH GOOD, when the trip carried several: the one her sale brought the most coin for (a fixed job carries one good).

export interface TripJob {
  /** The good's code, the harbour she buys at and the one she sells at (codes). */
  good: string
  buy: string
  sell: string
  /** What she paid and was paid a unit on the trip (the events' own averages), and the limit set from them. */
  paid: number
  got: number
  limit: number
  /** The units she bought on the trip (its BOUGHT event): what every run of the job buys (0601). Null when the event names none. */
  units: number | null
}

/** The newest event of a kind, of this fleet, at this port, for this good's served name. */
function newest(events: readonly LedgerEvent[], kind: 'BOUGHT' | 'SOLD', fleet: string, port: string, good: string): LedgerEvent | null {
  let out: LedgerEvent | null = null
  for (const e of events) {
    if (e.kind !== kind || str(e.payload, 'fleet') !== fleet || str(e.payload, 'port') !== port || str(e.payload, 'good') !== good) continue
    if (out === null || Date.parse(e.at) > Date.parse(out.at)) out = e
  }
  return out
}

export function tripJob(trip: { fleet: string; here: string; there: string }, events: readonly LedgerEvent[], servedGoods: readonly SnapshotGood[]): TripJob | null {
  if (trip.here === trip.there) return null
  const codeOf = goodCodesByName(servedGoods)
  let best: (TripJob & { coin: number }) | null = null
  const names = new Set<string>()
  for (const e of events) {
    const name = e.kind === 'SOLD' && str(e.payload, 'fleet') === trip.fleet && str(e.payload, 'port') === trip.here ? str(e.payload, 'good') : null
    if (name !== null) names.add(name)
  }
  for (const name of names) {
    const code = codeOf.get(name)
    const sold = newest(events, 'SOLD', trip.fleet, trip.here, name)
    const bought = newest(events, 'BOUGHT', trip.fleet, trip.there, name)
    if (code === undefined || !sold || !bought || Date.parse(bought.at) > Date.parse(sold.at)) continue
    const paid = num(bought.payload, 'avg_price')
    const got = num(sold.payload, 'avg_price')
    if (paid === null || got === null || !(paid > 0) || !(got > paid)) continue
    const limit = Math.round(((paid + got) / 2) * 100) / 100
    if (!(limit >= 0.01)) continue
    const coin = num(sold.payload, 'total') ?? got * (num(sold.payload, 'qty') ?? 0)
    const units = num(bought.payload, 'qty')
    if (best === null || coin > best.coin) best = { good: code, buy: trip.there, sell: trip.here, paid, got, limit, coin, units: units !== null && units >= 1 ? Math.floor(units) : null }
  }
  if (best === null) return null
  return { good: best.good, buy: best.buy, sell: best.sell, paid: best.paid, got: best.got, limit: best.limit, units: best.units }
}

/** What the press sends to cmd.set_fleet_job as a 'fixed' job. EVERY RUN BUYS WHAT THE TRIP BOUGHT (0601): its `units`, unless that
 *  load filled her hold (`whole`, the one rule: domain/route `fillsHold`): then no units are named and the job stays "all". */
export function tripJobParams(job: TripJob, whole = false): FleetJobParams {
  return { good: job.good, buy: job.buy, sell: job.sell, under: job.limit, over: job.limit, ...(job.units !== null && !whole ? { units: job.units } : {}) }
}
