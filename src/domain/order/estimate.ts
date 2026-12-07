// WHAT `cmd.preview()` SAID A SAIL WOULD BE — the ONE reading of that estimate.
//
// `cmd.preview()` runs the real verb in a subtransaction and rolls it back, so the estimate is not
// a guess: it is what the order just did. Its shape is the verb's own — `cmd.do_sail` returns
// `{voyage_id, total_nm, voyage_days}` (migration 0019:522) — and every figure in it is SAILED,
// over the authored leg graph, which is the entire reason a screen may never work one out itself.
// `docs/DEV_LOG.md` records the defect that made this a rule: a picker printed Seville at 169 nm
// against the server's 286 and then SORTED the list by it.
//
// ── WHY IT IS A SECTION AND NOT A COMPONENT (2026-08-23) ───────────────────────────────────────
// Two screens read this one estimate now: COMMAND draws the full readout under the composer, and
// MAP prints the passage beside "Sail here" when a harbour is tapped. Two readers is fine; two
// READINGS is not — a rename of `total_nm` would otherwise have to be found in two files, which is
// question 2 of `docs/NO_SPAGHETTI.md` §1. So the KEYS live here, once, and what each screen does
// with the two numbers — a `StatRow` under the composer, a corner-panel line on the chart — stays
// each screen's own chrome, which is legitimately different.
//
// SAIL, AND SINCE 0081 SELL. The other verbs' estimates have exactly one reader each
// (`live/orderCheck.tsx`), and folding a thing that is not duplicated would be
// inventing a home rather than finding one. SELL gained a second reader on 2026-09-09: the trade
// tray (through `src/live/useTrade.ts`) previews the real sale to print what it will realise —
// the owner's row 74, *"by selling them i would like to see the profits of this trade"* — and
// COMMAND's check line already read the same estimate's `qty` / `total` / `avg_price`. So the
// keys of a sale live here now, once. SINCE SLICE 3 (2026-09-13) two more served keys are read
// here — `avg_price` and `haggle_saved` (0083) — because the haggle thread stakes them on both
// sides, and a thread that read them by hand would be the second reading this file exists to end.

import { formatPct } from '../../lib/format'
import { num } from '../../lib/json'

export interface SaleEstimate {
  /** Tuns the quay would take, at this quantity. */
  qty: number | null
  /** The ducats the purse would receive — `world.quote`'s stepped total, the figure the sale pays. */
  total: number | null
  /** What those tuns COST her, per tun — the served average (0081). Null when the hold does not
   *  know, which is not zero: a screen prints nothing for it. */
  basis: number | null
  /** `round(basis × qty)`, the server's own arithmetic. */
  cost: number | null
  /** `total − cost`, realised by `cmd.do_sell` against the basis — the profit the owner asked to
   *  see. Null exactly when `basis` is. Never computed on this side of the wire. */
  profit: number | null
  /** The served figure PER UNIT for this quantity — `world.quote`'s `avg_price`, the stepped
   *  book's own average, on both sides (0007). This is the ONLY figure a screen may show as "what
   *  he names" once a bargain is open: `world.market`'s buy/sell never reflect one (0022 refused
   *  to move the published price), and `cmd.preview` is the one authority that does. */
  avg_price: number | null
  /** What today's open bargain took off THIS lot, in ducats — `world.quote`'s `haggle_saved`
   *  (0083), accumulated per step inside the same walk that priced it. 0 with no bargain. */
  haggle_saved: number | null
  /** 0507: the tax inside a purchase's `total` (`world.quote`'s `tax_total`); null where none is served. */
  tax_total: number | null
  /** 0122: the profit tax this sale pays its city (0 when none). */
  tax: number | null
  /** 0128 / 0474: what this sale pays her crew (public.wages_due, the rule pay_wages pays by). */
  wages: number | null
  /** 0490: the dock fee her call left standing, taken by her first sale here (0 when none). */
  dock_fee: number | null
  /** 0490: THE ONE PROFIT (0474's `trip_net`): profit − tax − wages − dock fee, the figure the SOLD event, the arrival card and
   *  Report tell after the sale. Served by `cmd.do_sell` itself; null where the hold does not know the cost (or a server before
   *  0490). Never computed on this side of the wire. */
  trip_net: number | null
}

/** Read a trade estimate — `cmd.do_sell`'s (or `cmd.do_buy`'s) own result, run and rolled back by
 *  `cmd.preview`. A buy leaves `basis`, `cost` and `profit` null and fills the rest. */
export function saleEstimate(estimate: Record<string, unknown> | undefined): SaleEstimate {
  return {
    qty: num(estimate, 'qty'),
    total: num(estimate, 'total'),
    basis: num(estimate, 'basis'),
    cost: num(estimate, 'cost'),
    profit: num(estimate, 'profit'),
    avg_price: num(estimate, 'avg_price'),
    haggle_saved: num(estimate, 'haggle_saved'),
    tax_total: num(estimate, 'tax_total'),
    tax: num(estimate, 'tax'),
    wages: num(estimate, 'wages'),
    dock_fee: num(estimate, 'dock_fee'),
    trip_net: num(estimate, 'trip_net'),
  }
}

export interface SailEstimate {
  /** The SAILED distance, in nautical miles, over the route the voyage will really take. */
  nm: number | null
  /** Voyage-days — game time, not the real-world wait. Divide by `config.time_compression` for
   *  that, and take the compression from the SERVER's snapshot, never from a constant. */
  days: number | null
  /** 0213: INSURING THE CARGO on this voyage — `cmd.do_sail`'s own `insurance`: quoted on an unasked
   *  SAIL (`insured: false`, the price it WOULD cost), written on `SAIL … INSURED`. Null when the
   *  server served none (a build before 0213) or the hold carries nothing worth insuring. */
  insurance: SailInsurance | null
  /** 0241 (owner row 230): what this SAIL's stores will leave OWED to the city she sails from (the purse short) —
   *  `cmd.do_sail`'s `on_credit`. Null when the purse covers them (or the server served none). */
  onCredit: number | null
}

export interface SailInsurance {
  insured: boolean
  /** The cargo's worth (its cost basis) and what insuring it costs, in ducats — the server's figures. */
  value: number
  price: number
}

/** Read a SAIL estimate. Every field is nullable: a server that returned none says so, and a
 *  screen prints a shorter block rather than a fabricated number. */
export function sailEstimate(estimate: Record<string, unknown> | undefined): SailEstimate {
  const raw = estimate?.['insurance']
  const ins = raw !== null && typeof raw === 'object' ? (raw as Record<string, unknown>) : undefined
  const value = num(ins, 'value')
  const price = num(ins, 'price')
  return {
    nm: num(estimate, 'total_nm'),
    days: num(estimate, 'voyage_days'),
    insurance: ins && value !== null && price !== null && value > 0 ? { insured: ins['insured'] === true, value, price } : null,
    onCredit: num(estimate, 'on_credit'),
  }
}

/** 0565, "Tax 12%": THE SHARE OF A SALE'S PROFIT ITS TAX TAKES, in words. Both figures are the server's (the profit tax and the profit it
 *  is charged on: `cmd.do_sell`'s `tax` and `profit`, a board row's `profit_tax` and `proceeds - cost`); the share is their quotient, to
 *  one decimal at most ("7.5%", "15%"). Null where either is not served, or there is no profit or no tax to name a share of. */
export function taxShareWords(tax: number | null | undefined, profit: number | null | undefined): string | null {
  if (tax == null || profit == null || !(profit > 0) || !(tax > 0)) return null
  const points = Math.round((tax / profit) * 1000) / 10
  return Number.isInteger(points) ? formatPct(points / 100) : formatPct(points / 100, 1)
}
