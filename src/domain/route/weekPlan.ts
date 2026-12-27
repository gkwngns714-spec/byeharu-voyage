// ═══════════════════════════════════════════════════════════════════════════════════════════════
// HER WEEK'S ROUTE, IN THE GRAMMAR'S OWN WORDS (owner row 411; docs/design/week-route-2026-12-08/PLAN.md) — pure: no React, no store.
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// The Send tray on the Map (src/app/SendBody.tsx) plans one fleet's route: the stops (the route builder's, each leg judged by the server) and, at each stop, what she
// sells there and what she buys there. THE GAME NEVER GIVES THE ANSWER: nothing here suggests, ranks or names a best; it only adds up
// HER plan at the prices her fleets have seen (world.port_prices, 0572: live in her light, else as last seen, with their age).
//
//   at a stop     SELL <good> ALL   for each good she sells there (what she carries of it, bought earlier on the trip or aboard now)
//                 SELL <good> ALL DELIVER   the same sale, delivering the city's ship job for that good first (0605: her choice at
//                                   the stop; the job's bonus on what it takes, the rest sold plain; the job gone by then: sold plain)
//                 BUY <good> <n>    for each good she buys there
// The SAIL lines are the route builder's (useRouteBuilder `final(atStop)`): these ride after each stop's SAIL in the same all-or-none
// send (cmd.issue_lines). Every rule (stock, purse, hold, the price at the time) is the server's when the line runs.
//
// THE FIGURES (her plan's arithmetic, never advice): cost = Σ units × the seen buy price; planned = Σ, over what she sells, units × (the
// seen sell price − what it cost her: the seen buy price on this trip, or the cargo's recorded cost a unit when it is aboard now); a sale
// whose cost or price is not known counts as `unknown` and adds nothing. Hold = the most tuns aboard at any point of the trip.
// A LOT'S SALE IS THE SERVER'S FIGURE (0589: a city pays less for a good the more of it was sold there this week, so a lot is not units x
// the listed price): `planSales` names each sale of the plan, world.sale_totals answers what each pays by the server's one rule, and
// `planFigures` uses that total. Nothing of the rule is here. With no answer (dark, or not answered yet) a sale is units x the seen price.
// PLANNED IS WHAT EARNED WILL BE (0600): the server also tells each sale's NET (its total less the lot's cost, its tax, the wages her
// crew will be owed by then and the dock fee of that call: cmd.do_sell's own trip_net, public.trip_net_of), and Planned adds those up.
// The plan hands it what only the plan knows (`planCosts`: each lot's cost and her cargo at each stop); no rule of it is here.
//
// REPEAT is the fleet's job (0481 `fixed`: one good bought at one harbour and sold at another, the harbours between as its stops): a plan
// of exactly that shape can be repeated; any other shape cannot yet (`repeatJob` null).

import type { PlanLine } from '../../lib/rpc'

/** What she does at one stop: units bought of each good (by CODE), and the goods she sells there. */
export interface StopDeal {
  buy: Readonly<Record<string, number>>
  sell: readonly string[]
  /** 0605: the goods among `sell` whose sale delivers the city's ship job (`SELL <good> ALL DELIVER`). Absent: none. */
  deliver?: readonly string[]
}

export const NO_DEAL: StopDeal = { buy: {}, sell: [] }

/** WHAT SHE CHOSE AT A STOP (the Send tray, UX plan B3): every good she carries into it is sold there unless she keeps it. */
export interface StopChoice {
  buy: Readonly<Record<string, number>>
  /** The goods (by CODE) she keeps aboard here; 'all': nothing is sold here (a call on the way, a trip that delivers). */
  keep: 'all' | readonly string[]
  /** 0605: the goods (by CODE) whose sale here delivers the city's ship job. It counts only for a good she sells here. */
  deliver?: readonly string[]
}

export const SELL_ALL: StopChoice = { buy: {}, keep: [] }
export const KEEP_ALL: StopChoice = { buy: {}, keep: 'all' }

/** Her choices as each stop's deal, in order, with the goods (units by CODE) she carries into each. A good sold at a stop is not aboard at
 *  the next one: `SELL <good> ALL` of a good she no longer carries is refused by the server (E_NO_CARGO) and takes the rest of the plan
 *  with it, so a stop's sales name only what she will have aboard. `refuses`: the city does not trade that good at all (`cityRefuses`). */
export function planDeals(
  choices: readonly StopChoice[],
  aboard: Readonly<Record<string, number>>,
  refuses: (stop: number, good: string) => boolean,
): { deals: StopDeal[]; into: Record<string, number>[] } {
  let held: Record<string, number> = Object.fromEntries(Object.entries(aboard).filter(([, n]) => n > 0))
  const into: Record<string, number>[] = []
  const deals = choices.map((c, i) => {
    into.push(held)
    const goods = Object.keys(held).sort()
    const sell = c.keep === 'all' ? [] : goods.filter((g) => !c.keep.includes(g) && !refuses(i, g))
    held = Object.fromEntries(Object.entries(held).filter(([g]) => !sell.includes(g)))
    for (const [g, n] of Object.entries(c.buy)) if (n > 0) held[g] = (held[g] ?? 0) + n
    const deliver = sell.filter((g) => c.deliver?.includes(g))
    return deliver.length > 0 ? { buy: c.buy, sell, deliver } : { buy: c.buy, sell }
  })
  return { deals, into }
}

/** DOES THE CITY REFUSE THE GOOD? The server's one rule (cmd.do_sell: public.culture_refuses): only its culture does. Every harbour keeps a
 *  market for every good, so a good its price list does not name (world.port_prices lists what the city sells, what she carries now and
 *  what she pinned) is sold there all the same: its price is not known, it is never refused. */
export function cityRefuses(culture: string | null | undefined, mask: readonly string[] | undefined): boolean {
  return culture != null && (mask ?? []).includes(culture)
}

/** A price she knows at a city (world.port_prices' row, by good CODE). */
export interface KnownPrice {
  buy: number | null
  sell: number | null
}

export interface PlanFigures {
  /** Σ units × the seen buy price. */
  cost: number
  /** Her plan's profit at seen prices (sales of a known cost and price only). */
  planned: number
  /** The most tuns aboard at any point. */
  tuns: number
  /** Sales whose cost or price is not known (they add nothing to `planned`). */
  unknown: number
  /** Buys whose price is not known (they add nothing to `cost`). */
  unpriced: number
}

/** A sale of her plan, as the server is asked what it pays (world.sale_totals): the stop, its city, the good and the units she carries in. */
export interface PlanSale {
  stop: number
  port: string
  good: string
  units: number
  /** 0605: the sale delivers the city's ship job for the good. */
  deliver?: true
}

/** Every sale of her plan, in order: at each stop, each good she sells there and the units she carries into it. */
export function planSales(codes: readonly string[], deals: readonly StopDeal[], into: readonly Readonly<Record<string, number>>[]): PlanSale[] {
  return deals.flatMap((d, i) => d.sell.filter((g) => (into[i]?.[g] ?? 0) > 0).map((g) => ({ stop: i, port: codes[i], good: g, units: into[i][g], ...(d.deliver?.includes(g) ? { deliver: true as const } : {}) })))
}

/** The lines she runs at each stop, after its SAIL: the sales first (the hold makes room), then the buys. */
export function stopLines(deals: readonly StopDeal[]): PlanLine[][] {
  return deals.map((d) => [
    ...d.sell.map((g) => ({ text: `SELL ${g} ALL${d.deliver?.includes(g) ? ' DELIVER' : ''}` })),
    ...Object.entries(d.buy)
      .filter(([, n]) => n > 0)
      // 0603: a planned buy means "up to N": she buys what her coin, her hold, the stock and the day's limit allow, and sails on
      .map(([g, n]) => ({ text: `BUY ${g} UPTO ${Math.floor(n)}` })),
  ])
}

/** Her plan, added up at the prices she knows. `aboard`: what the fleet carries now (units and its recorded cost a unit, null unknown);
 *  `prices[i]`: the known prices at stop i; `bulk`: tuns a unit of a good; `lot`: what the server says the sale of `units` of a good at
 *  stop i pays in all (world.sale_totals; null: not answered, so units x the seen price). */
export function planFigures(
  deals: readonly StopDeal[],
  prices: readonly (Readonly<Record<string, KnownPrice>> | null)[],
  aboard: Readonly<Record<string, { units: number; paid: number | null }>>,
  bulk: (good: string) => number,
  lot: (stop: number, good: string, units: number) => number | null = () => null,
  net: (stop: number, good: string, units: number) => number | null = () => null,
  seen?: (stop: number, hold: number, sale: { good: string; units: number; cost: number | null } | null) => void,
  lotCost: (stop: number, good: string, units: number) => number | null = () => null,
): PlanFigures {
  const held = new Map<string, { units: number; paid: number | null }>()
  for (const [g, a] of Object.entries(aboard)) if (a.units > 0) held.set(g, { ...a })
  const tunsOf = () => [...held.entries()].reduce((n, [g, a]) => n + a.units * bulk(g), 0)
  let cost = 0
  let planned = 0
  let unknown = 0
  let unpriced = 0
  let tuns = tunsOf()
  deals.forEach((d, i) => {
    const at = prices[i] ?? null
    // what she carries into this stop, at what it cost her (a good of unknown cost counts for nothing)
    seen?.(i, Math.round([...held.values()].reduce((n, h) => n + h.units * (h.paid ?? 0), 0)), null)
    for (const g of d.sell) {
      const h = held.get(g)
      if (!h || h.units <= 0) continue
      const sell = at?.[g]?.sell ?? null
      const total = lot(i, g, h.units) ?? (sell === null ? null : h.units * sell)
      seen?.(i, 0, { good: g, units: h.units, cost: h.paid === null ? null : h.units * h.paid })
      if (total === null || h.paid === null) unknown += 1
      // THE SERVER'S NET where it is told (0600: the sale's total less its cost, tax, wages and dock fee, by the sale's own rule); else
      // the sale less its cost, as before
      else planned += net(i, g, h.units) ?? total - h.units * h.paid
      held.delete(g)
    }
    for (const [g, n] of Object.entries(d.buy)) {
      if (n <= 0) continue
      // THE LOT'S OWN PRICE where the server told it (0603, world.plan_buys: a buy walks the quay's shelves, so the lot costs more a
      // unit than the listed price); else the listed price
      const told = lotCost(i, g, n)
      const price = told !== null ? told / n : (at?.[g]?.buy ?? null)
      if (price === null) unpriced += 1
      else cost += n * price
      const h = held.get(g)
      // a parcel bought blends into what she holds of it (the hold keeps no parcels apart, as the server's basis does)
      const paid = price === null ? null : h && h.paid === null ? null : h ? (h.units * (h.paid ?? 0) + n * price) / (h.units + n) : price
      held.set(g, { units: (h?.units ?? 0) + n, paid })
    }
    tuns = Math.max(tuns, tunsOf())
  })
  return { cost: Math.round(cost), planned: Math.round(planned), tuns: Math.round(tuns * 10) / 10, unknown, unpriced }
}

/** WHAT EACH SALE OF THE PLAN COST HER, AND WHAT SHE CARRIES INTO EACH STOP (0600): the figures the server is handed with a planned
 *  sale so that it can tell the sale's net (world.sale_totals `net`): `cost[stop:good]` the lot's cost (null: not known), `hold[stop]`
 *  her cargo at cost as she arrives there. The same walk as `planFigures` (it is that walk, watched). */
export function planCosts(
  deals: readonly StopDeal[],
  prices: readonly (Readonly<Record<string, KnownPrice>> | null)[],
  aboard: Readonly<Record<string, { units: number; paid: number | null }>>,
  lotCost?: (stop: number, good: string, units: number) => number | null,
): { cost: Record<string, number | null>; hold: number[] } {
  const cost: Record<string, number | null> = {}
  const hold: number[] = []
  planFigures(
    deals,
    prices,
    aboard,
    () => 1,
    undefined,
    undefined,
    (stop, h, sale) => {
      if (sale === null) hold[stop] = h
      else cost[`${stop}:${sale.good}`] = sale.cost === null ? null : Math.round(sale.cost)
    },
    lotCost,
  )
  return { cost, hold }
}

/** THE ONE RULE OF "ALL" (0601), shared by every door that sets a Repeat (the Send tray, the arrival card): a load that fills all the
 *  hold takes of the good is not named to the job. The job then stays "all": a bigger ship later still fills. `room`: the most units of
 *  the good her hold takes (her free hold and the goods she carries, over the good's bulk). */
export const fillsHold = (units: number, room: number): boolean => units >= room

/** The fleet job that repeats this plan (0481 `fixed`), or null when the plan is not one good bought at one stop and sold at a later one.
 *  `units` (0601): the units she planned to buy, so every run buys what she planned and not all her hold takes. It is left out when
 *  her plan is for the whole hold (`whole`): the job then stays "all", and a bigger ship later still fills. */
export function repeatJob(
  stops: readonly string[],
  deals: readonly StopDeal[],
  whole: (stop: number, good: string, units: number) => boolean = () => false,
): { good: string; buy: string; sell: string; stops: string[]; units?: number } | null {
  const buys = deals.flatMap((d, i) => Object.entries(d.buy).filter(([, n]) => n > 0).map(([g, n]) => ({ g, i, n: Math.floor(n) })))
  const sells = deals.flatMap((d, i) => d.sell.map((g) => ({ g, i })))
  if (buys.length !== 1 || sells.length !== 1) return null
  const [b] = buys
  const [s] = sells
  if (b.g !== s.g || s.i <= b.i || stops[b.i] === stops[s.i] || b.n < 1) return null
  const units = whole(b.i, b.g, b.n) ? {} : { units: b.n }
  return { good: b.g, buy: stops[b.i], sell: stops[s.i], stops: stops.slice(b.i + 1, s.i).filter((c) => c !== stops[b.i] && c !== stops[s.i]), ...units }
}
