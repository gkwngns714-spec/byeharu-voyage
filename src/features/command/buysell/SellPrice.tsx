import { Skeleton } from '../../../components/ui'
import { formatPriceFigure } from '../../../lib/format'
import { useT } from '../../../lib/i18n'

/** A good's price on its row or its tray: the figure; a pulse while the city's bid is asked (undefined); "No buyer" where the city bids
 *  nothing (null). Never a dash. */
export function SellPrice({ sell }: { sell: number | null | undefined }) {
  const t = useT()
  if (sell === undefined) return <Skeleton className="inline-block h-3.5 w-9 align-middle" />
  if (sell === null) return <span className="text-ink-faint" data-testid="trade-good-sell">{t('desk.noBuyer')}</span>
  return <b className="tabular-nums text-ink" data-testid="trade-good-sell">{formatPriceFigure(sell)}</b>
}
