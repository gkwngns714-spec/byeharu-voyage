import type { SquareOffer } from '../../lib/rpc'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE NEXT SQUARE OF THE MAP, AS A GOAL (owner 2026-12-27: "make this game a game"). Coins are for opening the next square (0591),
// and once her quests are done nothing pointed at it. The quest line (app/QuestBar.tsx) now stands on it: what she has against what
// it costs, and Show me takes her to the square on the Map with its tray.
//
//   WHICH SQUARE   None of the judgement is made here: what is for sale and what it would be to her is the server's word on her
//                  chart (world.my_squares: `for_sale`, `harbours`, `use`), and whether a ship she OWNS could sail there is the
//                  server's word on the square's offer (world.square_offer `hull`, 0592). This file only puts the squares for sale
//                  in the order they are ASKED, and reads the answers:
//                    1. a square with harbours ('ports'), most harbours first: the first whose offer says her own ships can sail there;
//                    2. else an empty square that leads to ports ('step') whose offer says the same;
//                    3. else the first square asked whose only fault is her hull: it is NOT offered to pay for. The line says she
//                       needs a stronger ship, and Show me opens the tray that says how strong.
//                  A square whose sale is refused for anything but her purse is never the goal.
//   ONE AUTHORITY  live/useSquareGoal.ts asks (on demand, never on a clock) and keeps the answer; this is the one rule it asks by.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

/** At most this many offers are asked for one goal (each is one read of the server, made once per chart of hers). */
export const SQUARE_GOAL_ASKS = 3

/** What the goal asks of a square of her chart (chart/squares.ts `MapSquare` is one): a section of the game names no layer above it. */
export interface ChartSquare {
  readonly id: string
  readonly lat: number
  readonly lon: number
  readonly forSale: boolean
  readonly use: string | null
  readonly harbours: number | null
}

type Offered = Extract<SquareOffer, { on: true; square: string }>

/** The goal the line stands on. `hull` null: hers to open for `price` (her own ships can use it). Else the one thing in the way:
 *  her best wave resistance against the least that would do. */
export interface SquareGoal {
  readonly square: ChartSquare
  /** Its centre, degrees: where the Map is taken to. */
  readonly at: { readonly lat: number; readonly lon: number }
  readonly price: number
  readonly hull: { readonly wave: number; readonly needs_wave: number } | null
}

/** The squares for sale, in the order their offers are asked: harbours before empty steps, most harbours first, then by id. */
export function squareGoalOrder(sq: { readonly squares: readonly ChartSquare[] } | null): ChartSquare[] {
  if (!sq) return []
  const rank = (s: ChartSquare) => (s.use === 'ports' ? 0 : 1)
  return sq.squares
    .filter((s) => s.forSale && (s.use === 'ports' || s.use === 'step'))
    .sort((a, b) => rank(a) - rank(b) || (b.harbours ?? 0) - (a.harbours ?? 0) || a.id.localeCompare(b.id))
    .slice(0, SQUARE_GOAL_ASKS)
}

/** What one square's offer makes of it: 'yes' (hers to open, now or once she has the coins, and her own ships can use it), 'hull'
 *  (the same, but no ship she owns can sail there yet) or 'no' (not sold to her, open already, or no price). */
export function squareGoalVerdict(offer: SquareOffer | null): 'yes' | 'hull' | 'no' {
  if (!offer || !offer.on || offer.square === null) return 'no'
  if (offer.open || offer.price === null) return 'no'
  if (offer.refusal !== null && offer.refusal.code !== 'E_INSUFFICIENT_FUNDS') return 'no'
  return offer.hull ? 'hull' : 'yes'
}

/** The goal, from the squares in their asked order and each one's offer (null: not asked, or the read failed). The first 'yes' in
 *  the order; else the first 'hull'; else none. */
export function squareGoalOf(size: number, asked: readonly { square: ChartSquare; offer: SquareOffer | null }[]): SquareGoal | null {
  const of = (verdict: 'yes' | 'hull') => asked.find((a) => squareGoalVerdict(a.offer) === verdict) ?? null
  const pick = of('yes') ?? of('hull')
  if (!pick) return null
  const offer = pick.offer as Offered
  return {
    square: pick.square,
    at: { lat: pick.square.lat + size / 2, lon: pick.square.lon + size / 2 },
    price: offer.price as number,
    hull: offer.hull ?? null,
  }
}
