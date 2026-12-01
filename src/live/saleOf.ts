import { type MoneyKind } from '../lib/format'
import { num, str } from '../lib/json'
import type { LedgerEvent, LogbookSale, MasterySale } from '../lib/rpc'
import { saleLogbookOf } from './logbookOf'
import { saleMasteryOf } from './goodsMastery'

// A SOLD EVENT, READ ONE WAY (owner 2026-12-01, HQ's While away: the arrival card and the away bars read a sale alike). It moved here whole from
// app/ArrivalCard.tsx; the card says each sale's line, HQ's While away draws one bar a sale. Every figure is the event's own payload.

export interface Sale {
  id: string
  good: string
  qty: number | null
  /** The server's net for the trip (`trip_net`, 0474), else its profit (an event before 0474), or its total when no profit was on record. */
  figure: number | null
  /** The sale's own margin as served (`profit`: its money less what the goods cost; what Reputation counts, 0352). */
  profit: number | null
  /** Which of the two the figure is, so it is printed with its word: Profit / Loss, or Total. */
  kind: MoneyKind
  /** 0478: the good's first sale ("New: Cinnamon · Spice 3 / 22"), when the logbook is lit; else null. */
  logbook: LogbookSale | null
  /** 0479: her mastery of the good after the sale (its level, whether it rose), when the ladder is lit; else null. */
  mastery: MasterySale | null
}

export function saleOf(e: LedgerEvent): Sale {
  const profit = num(e.payload, 'profit')
  const net = num(e.payload, 'trip_net') ?? profit
  return { id: e.id, good: str(e.payload, 'good') ?? '', qty: num(e.payload, 'qty'), figure: net ?? num(e.payload, 'total'), kind: net === null ? 'total' : 'profit', profit, logbook: saleLogbookOf(e), mastery: saleMasteryOf(e) }
}

/** One bar of HQ's While away: a sale's id and what the trip left (`figure`, the server's `trip_net`). */
export interface SaleBar {
  id: string
  value: number
}

/** The SOLD events newer than `sinceMs` (all of them when null), as one bar a sale, OLDEST FIRST, the newest `max` at most. A bar is what
 *  the sale LEFT: an event that names no net and no profit (only its total, an old event) draws no bar, since its takings are not what
 *  it left. `events` are `world.ledger`'s, newest first. */
export function saleBars(events: readonly LedgerEvent[], sinceMs: number | null, max: number): SaleBar[] {
  const bars: SaleBar[] = []
  for (const e of events) {
    if (e.kind !== 'SOLD') continue
    if (sinceMs !== null && !(Date.parse(e.at) > sinceMs)) continue
    const { figure, kind } = saleOf(e)
    if (figure !== null && kind === 'profit') bars.push({ id: e.id, value: Math.round(figure) })
    if (bars.length >= max) break
  }
  return bars.reverse()
}
