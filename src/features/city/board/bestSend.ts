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
// and the one that pays most FOR HER TIME (owner row 402, 2026-12-07: a 53-minute trip stood beside 1-minute hops because the pick was
// the largest total). Nothing is priced here: the pick is the best served profit over its served seconds among the sales the server
// says pay, which is the server's own rule for a good's sale (world.best_sales, 0351) and for the board's order (0552); the figure is
// only compared, never printed. A sale that serves no time stands after every one that does, the larger profit first.
// It is what HQ offers an idle fleet (her fold's Send; the best move's paper while the board serves no move): pressed, the trade sheet
// opens on that sale (a trip: bought here, sold there, at the units it was priced for), with its route on its own small chart.

export interface BestSend {
  sale: BestSale
  /** where she buys it: the harbour she lies in (port CODE) */
  at: string
  fleet: FleetView
}

/** Her best paying sale from where she lies; null when none pays or she lies nowhere; undefined while it is asked. */
export function useBestSend(fleet: FleetView | null): BestSend | null | undefined {
  const portByCode = useWorld((s) => s.portByCode)
  const at = fleet && fleet.status === 'DOCKED' ? fleet.port : null
  const portId = at ? (portByCode[at]?.id ?? null) : null
  const read = useBestSales(portId ? (fleet?.id ?? null) : null, fleet?.version ?? null, portId)
  if (!fleet || !at || !portId) return null
  if (read.view === null) return read.loading ? undefined : null
  const best = bestForTime(read.view.goods)
  return best ? { sale: best, at, fleet } : null
}

/** A paying sale's coin a second, from its two served figures; null when it serves no time. */
function rateOf(g: BestSale): number | null {
  return g.profit !== null && typeof g.seconds === 'number' && g.seconds > 0 ? g.profit / g.seconds : null
}

/** The sale that pays most for her time among those the server says pay: the best profit over its seconds; a sale with no time served
 *  after every one with, the larger profit first; the first listed on a tie. Null when none pays. */
export function bestForTime(goods: readonly BestSale[]): BestSale | null {
  let best: BestSale | null = null
  for (const g of goods) {
    if (!g.pays || g.port === null || g.profit === null) continue
    if (best === null) {
      best = g
      continue
    }
    const r = rateOf(g)
    const rb = rateOf(best)
    if (r !== null && rb !== null ? r > rb : r !== null ? true : rb !== null ? false : g.profit > (best.profit ?? 0)) best = g
  }
  return best
}

/** Send her on it: the fleet in hand, and the trade sheet open on that sale, in place. */
export function useSendPress(): (s: BestSend) => void {
  const selectFleet = useCommandDraft((s) => s.selectFleet)
  return (s: BestSend) => {
    selectFleet(s.fleet.id)
    openHq({ sheet: 'trade', port: s.at, fleet: s.fleet.id, good: s.sale.good, side: 'buy', best: s.sale })
  }
}
