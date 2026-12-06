// THE DRY RUN OF A SALE FROM STORAGE (0548, owner row 401): `cmd.sell_stored` with `dry`, the sale itself run and rolled back by the
// server. The ONE reading of what selling this count of a stored good will pay, before the press; the figures are cmd.do_sell's own
// keys, read by the one reader (domain/order `saleEstimate`). Nothing is priced on this side of the wire.

import { saleEstimate, type SaleEstimate } from '../domain/order'
import { cmdPreviewSellStored, ok, type Refusal } from '../lib/rpc'
import { useServedRead } from './useServedRead'
import { useSettled } from './useSettled'

export interface StoredSalePreview {
  /** The served figures for the count on the button, or null (not answered yet, or refused). */
  estimate: SaleEstimate | null
  /** The server's refusal of the dry run (the day's allowance, a city that does not trade it), or null. */
  refusal: Refusal | null
  /** True while the figures on screen are not yet those of the count on the button. */
  loading: boolean
}

interface Priced {
  estimate: SaleEstimate | null
  refusal: Refusal | null
}

/**
 * @param portId  the city whose Storage and market it is
 * @param goodId  the good, or null: nothing is asked
 * @param units   the count on the button (0: nothing is asked)
 * @param all     the count is all she keeps: asked as "all" (the server then cuts it to the day's allowance, as SELL ALL)
 */
export function useStoredSale(portId: string, goodId: string | null, units: number, all: boolean): StoredSalePreview {
  // only a count that has stood still is asked: a dry run is a real sale, rolled back
  const settled = useSettled(units)
  const subject = goodId !== null && units > 0 ? `${portId}:${goodId}` : null
  const read = useServedRead<Priced>(
    subject,
    async () => {
      const r = await cmdPreviewSellStored(portId, goodId as string, all ? null : settled)
      return ok<Priced>(r.ok ? { estimate: r.value.estimate ? saleEstimate(r.value.estimate) : null, refusal: null } : { estimate: null, refusal: r.refusal })
    },
    { question: settled > 0 ? `${all ? 'ALL' : settled}` : null, name: 'cmdPreviewSellStored', cache: false },
  )
  if (subject === null) return { estimate: null, refusal: null, loading: false }
  const waiting = settled !== units || read.stale || (read.view === null && read.loading)
  return { estimate: read.view?.estimate ?? null, refusal: waiting ? null : (read.view?.refusal ?? null), loading: waiting }
}
