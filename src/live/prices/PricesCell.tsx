import { formatPriceFigure, formatRealShort } from '../../lib/format'
import { useT } from '../../lib/i18n'
import type { GoodPriceRow } from '../../lib/rpc'
import { usePins } from '../pins'
import { portNameOf, useWorld } from '../worldStore'
import { usePricesPanel, type PricesAsk } from './pricesAsk'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// PRICES, ONE PRESS FROM A GOOD'S ROW (the play-test of 2026-12-28: the Prices table was three presses deep and nothing pointed at it)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// THE ONE CELL a row of goods wears at its right: on Trade's Buy and Sell, on Cargo, on a job's sheet and on the Send tray's buy
// lines. It is the same press everywhere, in the same place, saying the same word, and it does one thing: it opens the good's Prices
// table (PricesPanel.tsx), a layer over the screen she is on, so its step back leaves that screen as it was.
//
//   IT IS NOT THE ROW'S PRESS   the row opens the good (its count); this stands BESIDE the row (GoodRow `beside`), 44 px at the least
//                  each way, so the two never share a pixel.
//   IT NEVER WAITS AND NEVER CHANGES   one word, one size, from the first frame; no read disables it or moves it. The word alone, in
//                  the gold of a press (no mark beside it): every pixel it takes is taken from the good's own line on a phone.
//   Dark (`seen_prices_enabled` off) there is no table to open and no cell.
//
// WHERE THE GOOD SELLS, UNDER THE ROW (`SellsAtLine`): where the row has a city to name (domain/market/nearPrice.ts: a good she can
// buy where she lies), one line of words under the row says it, "Tangier pays 97.8 · 6m": the listed price of one unit and how far,
// as the table prints them; nothing is worked out here. The line HOLDS ITS PLACE from the first frame (it is as high empty), so the
// read that fills it moves no row; it has the row's whole width, so a long city name is printed whole on it.

export function PricesCell({
  good,
  fleet,
  onTrade,
  className = '',
  'data-testid': testId = 'row-prices',
}: {
  /** The good's id; null: the catalogue does not know it, and no cell is drawn. */
  good: string | null
  fleet: string | null
  onTrade?: PricesAsk['onTrade']
  className?: string
  'data-testid'?: string
}) {
  const t = useT()
  const { on } = usePins()
  if (!on || good === null) return null
  return (
    <button
      type="button"
      onClick={() => usePricesPanel.getState().show({ good, fleet, onTrade })}
      className={`flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-control px-1 text-t-caption font-semibold text-accent transition hover:bg-surface-2 ${className}`}
      data-testid={testId}
    >
      {t('prices.title')}
    </button>
  )
}

/** WHERE THE GOOD SELLS, in one line under its row: "Tangier pays 97.8 · 6m". `row` null: no city is named yet, and the line is as
 *  high empty; `none`: the read has answered and no city she may name pays for it, said in the same line. */
export function SellsAtLine({ row, none = false, className = '' }: { row: GoodPriceRow | null; none?: boolean; className?: string }) {
  const t = useT()
  const portByCode = useWorld((s) => s.portByCode)
  return (
    <p className={`min-h-[1lh] text-t-caption text-ink-muted ${className}`} data-testid="row-sells" data-near={row?.port} data-sell={row?.sell ?? undefined} data-none={row === null && none ? '' : undefined}>
      {row ? (
        <>
          <span data-name="">{portNameOf(portByCode, row.port)}</span> {t('prices.pays')} <b className="tabular-nums text-ink">{formatPriceFigure(row.sell as number)}</b>
          {row.seconds !== null && <span className="whitespace-nowrap tabular-nums"> · {formatRealShort(row.seconds * 1000)}</span>}
        </>
      ) : none ? (
        t('prices.noBuyer')
      ) : (
        // a line box of its own while it is empty (a padded box's least height would count the padding in)
        '\u00a0'
      )}
    </p>
  )
}
