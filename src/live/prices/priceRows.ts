import type { GoodPriceRow, GoodPricesSort } from '../../lib/rpc'

// THE PRICES TABLE'S ORDER AND TIERS. Pure: every figure is the server's (`world.good_prices`, 0563); this only ORDERS the served rows
// (the read says "every row carries every figure, so a face may sort again without asking") and ranks them for the Map's colours.

const last = (n: number | null, dir: 1 | -1): number => (n === null ? Number.POSITIVE_INFINITY : n * dir)

/** The rows in the order a sort chip asks for. `held`: she carries the good, so Price is the highest Sell; else the lowest Buy
 *  (the server's own rule, `sorted_by`). A city with no figure for the sort stands last; ties by name. */
export function sortPriceRows(rows: readonly GoodPriceRow[], sort: GoodPricesSort, held: boolean): GoodPriceRow[] {
  const key = (r: GoodPriceRow): number =>
    sort === 'near' ? last(r.seconds, 1) : sort === 'profit' ? last(r.profit, -1) : held ? last(r.sell, -1) : last(r.buy, 1)
  // profit's second key: with nothing aboard no row has a profit, and the table still stands dearest first
  const then = (r: GoodPriceRow): number => (sort === 'profit' ? last(r.sell, -1) : 0)
  return [...rows].sort((a, b) => key(a) - key(b) || then(a) - then(b) || a.name.localeCompare(b.name))
}

/** The sort a table opens on: Profit when she carries the good, else Price. */
export function firstSort(held: boolean): GoodPricesSort {
  return held ? 'profit' : 'price'
}

/** The row that is marked Best: where it sells dearest when she carries it, else where it is bought cheapest (the server's marks). */
export function isBest(r: GoodPriceRow, held: boolean): boolean {
  return held ? r.best_sell : r.best_buy
}

export type PriceTier = 'cheap' | 'mid' | 'dear'

/** A city's place among the known prices of one good, by what the city pays for it: the lowest third cheap, the highest third dear.
 *  With fewer than three priced cities, or one price everywhere, every city is mid. */
export function priceTiers(rows: readonly GoodPriceRow[]): Map<string, PriceTier> {
  const priced = rows.filter((r) => r.sell !== null).sort((a, b) => (a.sell as number) - (b.sell as number))
  const out = new Map<string, PriceTier>()
  const n = priced.length
  const flat = n < 3 || priced[0].sell === priced[n - 1].sell
  const third = Math.floor(n / 3)
  priced.forEach((r, i) => {
    const tier: PriceTier = flat ? 'mid' : i < third && r.sell !== priced[n - 1].sell ? 'cheap' : i >= n - third && r.sell !== priced[0].sell ? 'dear' : 'mid'
    out.set(r.port, tier)
  })
  return out
}
