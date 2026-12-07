import { paidPerTun, fleetCargoByCode } from '../../../domain/fleet'
import type { BestSale, FleetView, HqMove, WorkerAction as ServedAction } from '../../../lib/rpc'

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
//   world.workers + world.fleets (a fleet under way) the units aboard and what she paid a tun (`cargo_basis`), her run's net and coin
//                                                    an hour once her own runs give them; NO sale is served under way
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

/** A fleet on a run, under way or between two runs, where no quote of the run is served: the run's good and harbours (world.workers),
 *  the units of it aboard and what she paid a tun (world.fleets), and what one run of hers leaves once her own runs say. */
export function billOfRun(run: { good: string; buy: string | null; sell: string | null }, fleet: FleetView, net: number | null, perHour: number | null): Bill {
  const aboard = fleetCargoByCode(fleet)[run.good] ?? null
  const paid = aboard === null ? null : paidPerTun(fleet, run.good)
  return {
    good: run.good,
    units: aboard,
    buyAt: run.buy,
    // what the cargo aboard cost her: the served price a unit over the served units (the sum `eachOf` reads the other way)
    buy: paid === null || aboard === null ? null : Math.round(paid * aboard),
    buyEach: paid,
    sellAt: run.sell,
    sale: null,
    saleEach: null,
    upkeep: null,
    tax: null,
    fees: null,
    profit: net,
    perHour,
  }
}
