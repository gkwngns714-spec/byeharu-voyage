import type { MarketGood } from '../../lib/rpc'

// HOW DEAR A GOOD IS HERE NOW, AGAINST WHAT IT USUALLY COSTS HERE (0564; owner row 406, Leg 1: "each good shows price as % of its usual
// price with colour"). The server serves both figures on the market's own row: `mid`, the price now, and `usual`, the same price
// expression with the market's swing at rest (`world.usual_mid`). This divides them and does nothing else: no price is worked out here.

/** The price now as a share of the usual price (0.82: cheap, 1.24: dear); null where the server serves no usual figure. */
export function usualShare(good: Pick<MarketGood, 'mid' | 'usual'> | null | undefined): number | null {
  if (!good || good.usual == null || !(good.usual > 0) || !Number.isFinite(good.mid)) return null
  return good.mid / good.usual
}

/** How far from the usual a price must stand before it is called cheap or dear (decided by default: five points either way). */
const NEAR = 0.05

/** What a share means to her on a side: buying, a low price is good; selling, a high one is. `plain` near the usual. */
export function shareTone(share: number, side: 'buy' | 'sell'): 'good' | 'bad' | 'plain' {
  if (share <= 1 - NEAR) return side === 'buy' ? 'good' : 'bad'
  if (share >= 1 + NEAR) return side === 'buy' ? 'bad' : 'good'
  return 'plain'
}

/** A GOOD BUY: priced under its usual price by more than the margin. The one test the Buy face's first group reads. */
export function goodBuy(good: Pick<MarketGood, 'mid' | 'usual'> | null | undefined): boolean {
  const share = usualShare(good)
  return share !== null && shareTone(share, 'buy') === 'good'
}
