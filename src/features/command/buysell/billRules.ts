import { formatPriceFigure, MINUS } from '../../../lib/format'
import type { ManifestReceipt } from '../../../lib/rpc'
import type { useT, TKey } from '../../../lib/i18n'

// WHAT EVERY TRADE PAPER OF THE TAB SHARES (the one-good bill, Bill.tsx; the hold's bill, SellFace.tsx; the basket, BuyBasket.tsx):
// how a figure is written, the name a buy's count is remembered under, and a buy's first count. One spelling, three readers.

/** THE BILL'S FIGURES ARE BARE (the mock: "38,976", "+5,564"): the coin is the purse's mark in the bar, not every figure's. */
export const billMoney = (n: number): string => formatPriceFigure(n)
export const billSigned = (n: number): string => (n > 0 ? '+' : n < 0 ? MINUS : '') + formatPriceFigure(Math.abs(n))

/** WHAT A BILL OF SEVERAL LINES MOVES HER PURSE BY, unsigned: the purse the server read before and after its lines (`cmd.run_manifest`
 *  reads `players.ducats` twice), so everything the press charges or pays is in it, whatever the lines' own totals leave out (a sale's
 *  wages and dock fee are paid with it, 0474). The one figure the faces print as "You get" and "Cost", and the toast says. */
export const purseMove = (r: ManifestReceipt): number => Math.abs(r.purse.after - r.purse.before)

/** The name a buy's count is remembered under (quantityMode.ts): one for the plain buy, the trip and the basket, so the choice follows her. */
export const BUY_COUNT = 'trade.buy'

/** A ceiling's reason in words, for the quantity control; null: none to say. */
export const whyOf = (t: ReturnType<typeof useT>, key: TKey | null): string | null => (key ? t(key) : null)

/** THE FIRST COUNT (2026-11-22, P0; decided by default): the most she can take or what HALF her coin buys at this price, whichever is
 *  smaller, and at least one. Max still asks for all. Coin or price unknown: `most`. */
export function firstBuy(most: number, ducats: number | null, price: number | null | undefined): number {
  if (ducats === null || price == null || !(price > 0)) return most
  return Math.max(1, Math.min(most, Math.floor(ducats / 2 / price)))
}
