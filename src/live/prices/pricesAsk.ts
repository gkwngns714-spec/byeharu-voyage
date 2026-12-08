import { create } from 'zustand'

// THE PRICES PANEL'S ASK. "Prices" pressed on any good asks `usePricesPanel.show(...)`; the panel (PricesPanel.tsx, mounted once by
// the shell and once by HQ) slides in from the right over the screen she is on.

export interface PricesAsk {
  /** The good's id. */
  readonly good: string
  /** The fleet the times and the profit are for; null: the server names the fleet of hers soonest there. */
  readonly fleet: string | null
  /** The good at a city (Sell, or Buy), where the screen that asked has its own place for a trade (HQ unfolds its trade sheet in
   *  place). Absent: the Trade tab, that city and that good in hand. */
  readonly onTrade?: (city: string, good: string, side: 'buy' | 'sell', fleet: string | null) => void
}

interface PricesPanelState {
  readonly ask: PricesAsk | null
  show: (ask: PricesAsk) => void
  close: () => void
}

export const usePricesPanel = create<PricesPanelState>((set) => ({
  ask: null,
  show: (ask) => set({ ask }),
  close: () => set({ ask: null }),
}))
