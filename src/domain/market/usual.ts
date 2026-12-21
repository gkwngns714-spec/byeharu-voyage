import type { MarketGood } from '../../lib/rpc'

// HOW DEAR A GOOD IS HERE NOW, AGAINST WHAT IT USUALLY COSTS HERE (0564; owner row 406, Leg 1: "each good shows price as % of its usual
// price with colour"). The server serves both figures on the market's own row: `mid`, the price now, and `usual`, the same price
// expression with the market's swing at rest (`world.usual_mid`). This divides them and does nothing else: no price is worked out here.

/** The price now as a share of the usual price (0.82: cheap, 1.24: dear); null where the server serves no usual figure. SELLING, it is
 *  what the city pays now: the served `fall` (0590: the share of its list a city pays after what was sold there this week; absent: 1)
 *  times that share, so a good the city has had its fill of never reads as dear. Two served figures multiplied; no rule is here. */
export function usualShare(good: Pick<MarketGood, 'mid' | 'usual' | 'fall'> | null | undefined, side: 'buy' | 'sell' = 'buy'): number | null {
  if (!good || good.usual == null || !(good.usual > 0) || !Number.isFinite(good.mid)) return null
  return (good.mid / good.usual) * (side === 'sell' ? fallOf(good) : 1)
}

/** The share of its list the city pays for the next unit sold now (0590, served on the market's row; 1 where none is served). */
export function fallOf(good: Pick<MarketGood, 'fall'> | null | undefined): number {
  const f = good?.fall
  return typeof f === 'number' && f > 0 && f < 1 ? f : 1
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
