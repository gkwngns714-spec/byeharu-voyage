import type { BestSale, FleetHoldRow, HqMove, WorkerAction as ServedAction } from '../../../lib/rpc'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// A RUN'S BILL, AS DATA (owner, 2026-12-07: "when best run, or sea trade, i need to see what i buy, what i sell, how much price,
// how much earned etc.")
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// ONE SHAPE for every place a run or a trade is said on HQ (RunBill.tsx draws it): the good and its units, where it is bought and for
// how much, where it is sold and for how much, what the run costs beside the cargo, and what it leaves. EVERY FIGURE IS A SERVED ONE;
// a figure its source does not serve is null and is left out (no dash, no zero, no guess):
//   world.actions (Assign, a docked fleet's sheet)   units, the buy (`inputs.coin`), the sale (`outputs.coin`), the upkeep (`cost.total`:
//                                                    tax, wages, stores, dock fees, the sail back), the net, the coin an hour
//   world.hq_board (the paper, Best moves' cards)    units, the buy (`needs.cost`), the sale, the tax, the fees and the upkeep (`costs`,
//                                                    0539), the profit, the coin an hour (`score`)
//   world.best_sales (the paper, the board dark)     units, the buy (`cost`), the profit; NO sale and NO upkeep are served
//   world.fleet_hold (her cargo, on her sheet; 0560) each good aboard: its units, what she paid a unit and in all, the harbour it is
//                                                    bound for, the sale there at that harbour's price now, the tax on it, the profit
//   world.fleets (her cargo, a server before 0560)   the units aboard and what she paid a unit (`cargo_basis`); no sale
// THE PRICE EACH is the one figure made here: no read serves a run's price a unit, so it is the served total over the served units
// (`eachOf`), which is what a unit of that load costs or fetches (the quote's own average; a load moves the price as it trades).
// Where the server serves a price each (what she paid a tun, `cargo_basis`), that one is drawn and nothing is divided.

export interface Bill {
  /** The good's CODE; null when the source names none. */
  good: string | null
  units: number | null
  /** Where it is bought (port CODE); null for cargo already aboard with no harbour named. */
  buyAt: string | null
  /** What the cargo costs, whole. */
  buy: number | null
  buyEach: number | null
  /** Where it is sold (port CODE). */
  sellAt: string | null
  /** What the cargo sells for, whole. */
  sale: number | null
  saleEach: number | null
  /** What the run costs beside the cargo, and its served parts (each null where none is served). */
  upkeep: number | null
  tax: number | null
  fees: number | null
  /** What the run leaves after every cost. */
  profit: number | null
  perHour: number | null
  /** CARGO ALREADY ABOARD (her sheet): the buy is said as Bought, with no harbour, and the upkeep is her tax alone. */
  aboard?: boolean
  /** Goods aboard that cost her nothing (a Land haul, spoils): said as Not bought, never as a zero. */
  free?: boolean
}

/** A served total over its served units: the price a unit of that load. Null when either is not served, or there are no units. */
export function eachOf(total: number | null | undefined, units: number | null | undefined): number | null {
  return typeof total === 'number' && typeof units === 'number' && units > 0 ? total / units : null
}

/** An option of world.actions (a fixed run, the Best run's sale of the moment). `perHour`: the rate to say with it (a run set to
 *  repeat says its day's; one run says none). A run that serves no units and no coin (the near round, a Best run not priced) is no bill. */
export function billOfOption(o: ServedAction, perHour: number | null = o.per_hour): Bill | null {
  if (!o.good || o.units === undefined) return null
  const sells = o.end !== 'store'
  return {
    good: o.good,
    units: o.units,
    buyAt: o.buy ?? null,
    buy: o.inputs.coin,
    buyEach: eachOf(o.inputs.coin, o.units),
    sellAt: sells ? (o.sell ?? null) : null,
    sale: sells ? o.outputs.coin : null,
    saleEach: sells ? eachOf(o.outputs.coin, o.units) : null,
    upkeep: o.cost.total ?? null,
    tax: null,
    fees: null,
    profit: sells ? o.net : null,
    perHour: sells ? perHour : null,
  }
}

/** A trade card of the served board (0480, its costs 0539). Any other kind is no bill. */
export function billOfMove(m: HqMove): Bill | null {
  if (m.kind !== 'trade' || !m.needs.good) return null
  const units = m.needs.units ?? null
  const buy = m.needs.cost ?? null
  const costs = m.costs ?? null
  // a card whose good is her cargo (sold, not bought) names no harbour of purchase: its plan's `buy_at` is null
  const plan = m.act.rpc === 'cmd.issue_lines' ? m.act.args.plan : null
  return {
    good: m.needs.good,
    units,
    buyAt: plan ? plan.buy_at : m.at,
    buy,
    buyEach: eachOf(buy, units),
    sellAt: m.needs.to ?? null,
    sale: costs?.sale ?? null,
    saleEach: eachOf(costs?.sale, units),
    upkeep: costs?.upkeep ?? null,
    tax: costs?.tax ?? null,
    fees: costs?.fees ?? null,
    profit: m.profit,
    perHour: m.score,
  }
}

/** A served best sale from where she lies (world.best_sales, 0348): it serves the buy and the profit, no sale and no upkeep. */
export function billOfSale(sale: BestSale, at: string): Bill {
  const units = sale.units
  const buy = sale.cost ?? null
  return {
    good: sale.good,
    units,
    buyAt: sale.basis === 'on_board' ? null : at,
    buy,
    buyEach: eachOf(buy, units),
    sellAt: sale.port,
    sale: null,
    saleEach: null,
    upkeep: null,
    tax: null,
    fees: null,
    profit: sale.profit,
    perHour: null,
  }
}

/** One good aboard as world.fleet_hold serves it (0560): every figure is the served one; a key the server left out is null. */
export function billOfHold(r: FleetHoldRow): Bill {
  const free = r.paid_each === 0
  return {
    good: r.good,
    units: r.units,
    buyAt: null,
    buy: free ? null : (r.paid ?? null),
    buyEach: free ? null : (r.paid_each ?? null),
    sellAt: r.sell_at ?? null,
    sale: r.sale ?? null,
    saleEach: r.sale_each ?? null,
    // a tax of nought is no line
    upkeep: r.tax ? r.tax : null,
    tax: r.tax ? r.tax : null,
    fees: null,
    profit: r.profit ?? null,
    perHour: null,
    aboard: true,
    free,
  }
}

/** One good aboard where no world.fleet_hold answers (a server before 0560): its units and what she paid a unit (world.fleets), no sale. */
export function billOfAboard(good: string, units: number, paidEach: number | null): Bill {
  return {
    good,
    units,
    buyAt: null,
    buy: null,
    buyEach: paidEach !== null && paidEach > 0 ? paidEach : null,
    sellAt: null,
    sale: null,
    saleEach: null,
    upkeep: null,
    tax: null,
    fees: null,
    profit: null,
    perHour: null,
    aboard: true,
    free: paidEach === 0,
  }
}
