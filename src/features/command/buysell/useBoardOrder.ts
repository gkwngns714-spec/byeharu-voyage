import { useMemo, useState } from 'react'
import { shown } from '../../../app/launchList'
import { useSortChoice } from '../../../components/ui'
import { goodBuy, usualShare, type TradeGoodRow } from '../../../domain/market'
import type { BestSale } from '../../../lib/rpc'
import { usePins } from '../../../live/pins'

// THE BUY FACE'S ORDER (owner row 406, Legs 1, 3 and 6): her pinned goods first, then the cheapest against its usual price
// (domain/market `usualShare`, two served figures), the first of them the "Good buys" (`goodBuy`); a good with no usual figure last, as
// the market lists it.
// THE ORDER IS TAKEN ONCE PER CITY, when its market first lands, and kept while she stays on it: a market re-read (a trade, a new price)
// changes the figures on the rows, never where the rows stand nor which group they stand in (b-port.md law 1: nothing moves by itself).
// It is taken again when she pins or unpins a good: her own press, never a price moving.
// THE OTHER ORDERS (Profit, Name) AND THEIR CHIPS went with the answers (UX plan 2026-12-15, slice B5: "Sort chips" goes): `answers` in
// the launch list brings the three back; hidden, there is one order.

export const BOARD_SORTS = ['cheap', 'pay', 'name'] as const
export type BoardSort = (typeof BOARD_SORTS)[number]
const OFFERED: readonly BoardSort[] = shown('answers') ? BOARD_SORTS : ['cheap']

export interface BoardOrder {
  /** The goods the city sells, in order. */
  rows: readonly TradeGoodRow[]
  /** How many at the head are pinned, and how many after them are good buys. */
  pinned: number
  good: number
  pinnedCodes: ReadonlySet<string>
  sort: BoardSort
  setSort: (s: BoardSort) => void
}

/** @param at what the order belongs to (the fleet and the city). @param sales her best sales from here; null while hidden or on the wire. */
export function useBoardOrder(at: string, listed: readonly TradeGoodRow[], sales: ReadonlyMap<string, BestSale> | null): BoardOrder {
  const [order, setOrder] = useState<{ key: string; codes: readonly string[]; pinned: number; good: number } | null>(null)
  const pins = usePins().goods
  const pinKey = useMemo(() => pins.map((g) => g.code).sort().join(' '), [pins])
  const pinnedCodes = useMemo(() => new Set(pinKey.split(' ').filter(Boolean)), [pinKey])
  const [sort, setSort] = useSortChoice('trade.goods', OFFERED, 'cheap')
  const key = `${at}:${sort}:${pinKey}`
  if (listed.some((r) => r.buy !== null) && (sort !== 'pay' || sales !== null) && order?.key !== key) {
    const pin = (r: TradeGoodRow) => (pinnedCodes.has(r.code) ? 0 : 1)
    const pay = (r: TradeGoodRow) => {
      const g = sales?.get(r.code)
      return g && g.pays && g.profit !== null ? -g.profit : null
    }
    // lowest first; a good with no figure for the sort stands after the ones that have one, as the market lists it
    const figure = (r: TradeGoodRow) => (sort === 'cheap' ? usualShare(r.row) : sort === 'pay' ? pay(r) : null)
    const sold = listed
      .filter((r) => r.buy !== null)
      .map((r, i) => ({ r, i, f: figure(r) }))
      .sort(
        (a, b) =>
          pin(a.r) - pin(b.r) ||
          (sort === 'name' ? a.r.name.localeCompare(b.r.name) || a.i - b.i : a.f === null ? (b.f === null ? a.i - b.i : 1) : b.f === null ? -1 : a.f - b.f || a.i - b.i),
      )
    setOrder({
      key,
      codes: sold.map((x) => x.r.code),
      pinned: sold.filter((x) => pin(x.r) === 0).length,
      // the "Good buys" stand as a group only in the cheap order (where they are the head of the list)
      good: sort === 'cheap' ? sold.filter((x) => pin(x.r) === 1 && goodBuy(x.r.row)).length : 0,
    })
  }
  const taken = order && order.key === key ? order : null
  const rows = useMemo<readonly TradeGoodRow[]>(() => {
    const sold = listed.filter((r) => r.buy !== null)
    if (!taken) return sold
    const place = new Map(taken.codes.map((c, i) => [c, i]))
    // a good the market lists later than the order stands after the ordered ones, in the market's own order
    return sold
      .map((r, i) => ({ r, k: place.get(r.code) ?? taken.codes.length + i }))
      .sort((a, b) => a.k - b.k)
      .map((x) => x.r)
  }, [listed, taken])
  return { rows, pinned: taken?.pinned ?? 0, good: taken?.good ?? 0, pinnedCodes, sort, setSort }
}
