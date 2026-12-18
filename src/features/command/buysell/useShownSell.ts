import type { TradeGoodRow } from '../../../domain/market'
import { usePriceWhy } from '../../../live/useDesk'

/** THE PRICE A CARRIED GOOD SELLS FOR AT A CITY (review 2026-12-06, desktop #8 / phone #18: a row said "Sell —" at the very port she
 *  sails to sell it in). A city that does not list a good she carries still bids for it (world.price_why, owner row 231): a row and its
 *  tray read that one bid. `bidAt`: the city in hand's port id when she does not lie there (asked only then), else null. Null: no buyer;
 *  undefined: the bid is on the wire. */
export function useShownSell(r: TradeGoodRow | null, bidAt: string | null): number | null | undefined {
  const unlisted = r !== null && bidAt !== null && r.sell === null && r.units > 0 && r.buy === null
  const bid = usePriceWhy(unlisted ? bidAt : null, unlisted ? r.goodId : null)
  if (r === null) return null
  if (r.sell !== null) return r.sell
  if (!unlisted) return null
  return bid.view ? (bid.view.bid ?? null) : bid.loading ? undefined : null
}
