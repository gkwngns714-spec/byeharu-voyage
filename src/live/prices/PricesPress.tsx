import { Button } from '../../components/ui'
import { useT } from '../../lib/i18n'
import { usePins } from '../pins'
import { usePricesPanel, type PricesAsk } from './pricesAsk'

/** "PRICES" ON A GOOD: the one press that opens the Prices table for it (PricesPanel.tsx). Drawn only while prices are lit
 *  (`seen_prices_enabled`, read once a session with her pins): dark, there is no press that would open "not open yet". */
export function PricesPress({
  good,
  fleet,
  onTrade,
  className = '',
  'data-testid': testId = 'prices-press',
}: {
  /** The good's id. */
  good: string
  fleet: string | null
  onTrade?: PricesAsk['onTrade']
  className?: string
  'data-testid'?: string
}) {
  const t = useT()
  const { on } = usePins()
  if (!on) return null
  return (
    <Button size="sm" className={className} onClick={() => usePricesPanel.getState().show({ good, fleet, onTrade })} data-testid={testId}>
      {t('prices.title')}
    </Button>
  )
}
