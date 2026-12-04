import { useCommandDraft } from '../../../domain/order'
import type { BestSale, FleetView } from '../../../lib/rpc'
import { useBestSales } from '../../../live/useDesk'
import { useWorld } from '../../../live/worldStore'
import { openHq } from '../../../app/hqPlace'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// SEND: A FLEET LYING IN PORT, AND THE BEST SALE FROM WHERE SHE LIES (2026-12-03, docs/design/renewal-2026-12-03/b-port.md)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// The served best sales of her harbour (world.best_sales, 0348: the Trade desk's own read, priced by the server for HER hold and purse),
// and the one that pays most. Nothing is priced here: the pick is the largest served profit among the sales the server says pay.
// It is what HQ offers an idle fleet (her fold's Send; the best move's paper while the board serves no move): pressed, the trade sheet
// opens on that sale (a trip: bought here, sold there, at the units it was priced for), with its route on its own small chart.

export interface BestSend {
  sale: BestSale
  /** where she buys it: the harbour she lies in (port CODE) */
  at: string
  fleet: FleetView
  /** the figures are the last answer, kept past its lifetime while the fresh one is asked: shown, never sent on */
  stale: boolean
}

/** Her best paying sale from where she lies; null when none pays or she lies nowhere; undefined while it is asked. */
export function useBestSend(fleet: FleetView | null): BestSend | null | undefined {
  const portByCode = useWorld((s) => s.portByCode)
  const at = fleet && fleet.status === 'DOCKED' ? fleet.port : null
  const portId = at ? (portByCode[at]?.id ?? null) : null
  const read = useBestSales(portId ? (fleet?.id ?? null) : null, fleet?.version ?? null, portId, true)
  if (!fleet || !at || !portId) return null
  if (read.view === null) return read.loading ? undefined : null
  let best: BestSale | null = null
  for (const g of read.view.goods) {
    if (!g.pays || g.port === null || g.profit === null) continue
    if (best === null || g.profit > (best.profit ?? 0)) best = g
  }
  return best ? { sale: best, at, fleet, stale: read.stale } : null
}

/** Send her on it: the fleet in hand, and the trade sheet open on that sale, in place. */
export function useSendPress(): (s: BestSend) => void {
  const selectFleet = useCommandDraft((s) => s.selectFleet)
  return (s: BestSend) => {
    selectFleet(s.fleet.id)
    openHq({ sheet: 'trade', port: s.at, fleet: s.fleet.id, good: s.sale.good, side: 'buy', best: s.sale })
  }
}
