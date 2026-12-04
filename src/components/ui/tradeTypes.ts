import type { MarketGood, Refusal } from '../../lib/rpc'
import type { BuyCapacityState } from '../../lib/trade'

// THE TRADE ACT'S SHAPES (2026-12-03, the port renewal). The tray that drew them (TradeTray.tsx) is gone: the one trade surface is the
// bill (features/command/buysell/Bill.tsx). `src/live/useTrade.ts` still returns these, and a quay ledger still names its pick by them.

export interface TradePick {
  good: MarketGood
  intent: 'buy' | 'sell'
}

/** The act: what pressing the ONE button does, whether it may fire yet, what the chosen quantity
 *  costs when the server has priced it, what the server last answered — and what this good cost
 *  her per tun (`paid`) and what the chosen order would come to (`preview`), both the server's.
 *  `src/live/useTrade.ts` is the one spelling of this shape; it imports the type from here. */
export interface TradeAct {
  send: () => void
  /** Put this line on the BASKET instead of trading it now (docs/QUAY_LEDGER.md §3 B, slice 2):
   *  the caller stages `{side, good, qty}` for the quantity chosen and the pick closes; nothing is
   *  bought until the basket's own button. Absent where there is no basket to stage into (the
   *  read-only face never mounts this tray). Beside `send` so the one condition that gates a
   *  trade gates a stage too (PR #59 review SHOULD 6). */
  stage?: () => void
  sending: boolean
  ready: boolean
  /** What the chosen quantity comes to, when the server has priced exactly that quantity. */
  total: number | null
  refusal: Refusal | null
  /** The average ducats per tun she paid for what is aboard of this good — `FleetView.cargo_basis`
   *  through the one reading. Null when none is aboard or its cost is not on record. */
  paid: number | null
  /** The order the button would issue, run for real and rolled back: units and total on either
   *  side; cost and profit on a sale; and since 0083 the served per-unit figure (`avg_price`) and
   *  what an open bargain took off this very lot (`haggle_saved`) — the two figures the haggle
   *  thread stakes. THE LAST SERVED for this good (2026-09-14): a new quantity or a world read
   *  re-asks and these stand, `previewLoading`, until the new ones land — the tray dims them and
   *  never blanks them. Null before the first answer, or when the market refused the dry run (the
   *  press then states the refusal in full). */
  preview: {
    qty: number | null
    total: number | null
    cost: number | null
    profit: number | null
    avg_price: number | null
    haggle_saved: number | null
  } | null
  /** True while `preview` is not yet the figures for the quantity on the button — the finger has
   *  not rested, or the dry run for the settled quantity is on the wire. NOT true on a re-ask of
   *  the same quantity on the world's beat. */
  previewLoading: boolean
}

/** What `useTrade` returns, passed down whole. */
export interface TradeControls {
  /** The caller's one reading of `world.buy_capacity()` for this good. Idle on a SELL. */
  capacity: BuyCapacityState
  /** `config.trade_step_tuns` — the server reprices every step of the book. Since 2026-09-14 the
   *  stepper walks by ONE and this is the LOT: a chip, and PageUp/PageDown on the slider. */
  step: number
  act: TradeAct
}
