import { useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Tray, useBackLayer } from '../../components/ui'
import { useCommandDraft } from '../../domain/order'
import { useT } from '../../lib/i18n'
import { useDeskGood } from '../../store/deskGood'
import { PriceTable } from './PriceTable'
import { usePricesPanel, type PricesAsk } from './pricesAsk'

// THE PRICES PANEL: the one Prices table (PriceTable.tsx) in the panel that slides in from the right edge (`Tray mode="side"`: the
// glass on a phone, the side column's width on a desk; between the top bar and the tab bar, which it never covers). Mounted once by
// the shell and once by HQ; asked through `usePricesPanel.show` (pricesAsk.ts). It is a layer: its close, Escape and the browser's
// back take it away and the screen under it is as it was.

export function PricesPanel() {
  const ask = usePricesPanel((s) => s.ask)
  if (!ask) return null
  return <PricesPanelBody key={`${ask.good}:${ask.fleet ?? '-'}`} ask={ask} />
}

function PricesPanelBody({ ask }: { ask: PricesAsk }) {
  const t = useT()
  const navigate = useNavigate()
  const close = usePricesPanel((s) => s.close)
  // A PRESS THAT LEAVES THE PANEL (Sail here, Sell there, Show on map): the panel goes by its own step back FIRST, and the press is
  // taken once it has gone. So no dead step is left under what the press opens, and one Back closes that (a sale's bill opened from
  // here took two until this).
  const after = useRef<(() => void) | null>(null)
  const back = useBackLayer(() => {
    const act = after.current
    after.current = null
    close()
    act?.()
  })
  const via = (act: () => void) => {
    after.current = act
    back()
  }
  // THE GOOD AT A CITY: where the asker has no place of its own for it, Trade, that fleet, that city and that good in hand
  const toTrade = (city: string, good: string, side: 'buy' | 'sell', fleet: string | null) => {
    if (ask.onTrade) return ask.onTrade(city, good, side, fleet)
    if (fleet) useCommandDraft.getState().selectFleet(fleet)
    useDeskGood.getState().open(good, city, side)
    navigate('/command')
  }
  return (
    <Tray mode="side" over detent="full" onDetentChange={(next) => next === 'closed' && back()} title={t('prices.title')} data-testid="prices-panel">
      <div className="pb-4">
        <PriceTable good={ask.good} fleet={ask.fleet} onTrade={toTrade} via={via} />
      </div>
    </Tray>
  )
}
