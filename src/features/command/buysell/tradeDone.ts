import { formatInt, moneyWords } from '../../../lib/format'
import type { useT } from '../../../lib/i18n'

// WHAT A PRESS OF THE TRADE PANEL'S BUTTON DID (owner row 229), and the toast's words for it:
// "Bought 10 Pepper −1,230 🪙" · "Sold 10 Pepper +1,230 🪙" · "Sailing to Lisbon". The money is the figure the panel
// was served for the units on the button (cmd.preview); none is worked out here.
//
// EVERY TOAST CARRIES ITS AMOUNT (2026-11-11, the trade-flow slice). A trip queued said only "Sailing to Lisbon"; it says
// what the trip was priced at too, with the figure's own word: the served profit of the sale it ends in ("Profit +1,230" /
// "Loss −1,183"), else what the buy costs ("Cost 856"). A buy done at the quay is a cost, not a loss: unsigned.

export interface TradeDone {
  side: 'buy' | 'sell'
  units: number
  good: string
  /** What the units came to, unsigned, or null when it was not served. */
  total: number | null
  /** A trip queued, to this city (port CODE); null for a trade done where she lies. */
  sailTo: string | null
  /** A trip that ends in a sale: the served profit of that sale (the board's sell row), or null when none was served. */
  profit?: number | null
  /** THE TRIP WAS REFUSED once sent (2026-12-06 phone review, finding 1: the SAIL after the BUY at the quay, E_LAND): she did not sail.
   *  `kept`: the cargo the BUY took stands aboard. Absent: the press did what it said. */
  refused?: { kept: boolean } | null
}

export function doneWords(t: ReturnType<typeof useT>, d: TradeDone, cityName: (c: string) => string): string {
  // NEVER "Sailing" FOR A TRIP THE SERVER REFUSED: she is where she was; whether the cargo stands is the served fleet's
  if (d.refused) {
    const no = t('desk.toastNoSail', { city: d.sailTo ? cityName(d.sailTo) : '' })
    return d.refused.kept ? `${no} · ${t('desk.toastKept')}` : no
  }
  if (d.sailTo) {
    const sail = t('desk.toastSail', { city: cityName(d.sailTo) })
    // THE TRIP'S PROFIT IS THE BOARD'S ESTIMATE (2026-11-22 play-test: the toast said +4,391, the sale paid +4,399): the
    // market moves while she sails, so the figure is said as an estimate; the arrival card prints the served one.
    if (d.profit != null) return `${sail} · ${t('desk.toastEst', { money: moneyWords('profit', d.profit) })}`
    if (d.total !== null) return `${sail} · ${t('desk.toastEst', { money: moneyWords(d.side === 'buy' ? 'cost' : 'total', d.total) })}`
    return sail
  }
  const money = d.total === null ? '' : ` · ${moneyWords(d.side === 'buy' ? 'cost' : 'total', d.total)}`
  return t(d.side === 'buy' ? 'desk.toastBought' : 'desk.toastSold', { n: formatInt(d.units), good: d.good }) + money
}
