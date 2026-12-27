import type { ReactNode } from 'react'
import { Note, Row, Tray } from '../../../components/ui'
import { fallOf, usualShare, type TradeGoodRow } from '../../../domain/market'
import { PricesPress } from '../../../live/prices/PricesPress'
import type { PricesAsk } from '../../../live/prices/pricesAsk'
import { formatInt, formatPriceFigure } from '../../../lib/format'
import type { FleetView, SaleTotal } from '../../../lib/rpc'
import { useT } from '../../../lib/i18n'
import { shown } from '../../../app/launchList'
import { MasteryLine } from '../../../live/MasteryMark'
import { HoldBest } from './HoldGoods'
import { SellPrice } from './SellPrice'
import { UsualPct } from './UsualPct'
import type { TradeFace } from './faceParts'

// THE GOOD'S TRAY (UX plan 2026-12-15, slice B5): over the page, so a press on a good moves nothing under it. At the foot on a phone, at
// the side on a wide glass (Tray `over`, the Send tray's own recipe). Two things stand in it: how many (the caller's stepper, where she
// can trade the good) and Prices. No press in it buys or sells: that is the bill line's, the page's one brass press. Back, Escape, the ✕
// and the same row pressed again close it.

export function TradeGoodTray({
  fleet,
  r,
  side,
  price,
  lot,
  amount,
  trip,
  onPrices,
  onClose,
}: {
  fleet: FleetView
  r: TradeGoodRow
  side: TradeFace
  /** The side's price at the city in hand; null: no buyer; undefined: on the wire. */
  price: number | null | undefined
  /** Sell, at a city she does not lie in: what all she carries of the good would sell for there (world.sale_totals); undefined: none. */
  lot?: SaleTotal
  /** How many, where she can trade it; null: its price stands alone. */
  amount: ReactNode
  /** The good's trip (GoodTrip.tsx), while the launch list shows it. */
  trip: ReactNode
  onPrices: PricesAsk['onTrade']
  /** Its step back (useBackLayer, held by Trade, so the row that opened it takes the same one). */
  onClose: () => void
}) {
  const t = useT()
  return (
    <Tray
      mode="over"
      detent="half"
      onDetentChange={(next) => next === 'closed' && onClose()}
      title={<span data-name="">{r.name}</span>}
      data-testid="good-tray"
      data-good={r.code}
      data-side={side}
    >
      <div className="flex min-w-0 flex-col gap-3 pb-3">
        <Row
          label={t(side === 'buy' ? 'desk.buy' : 'desk.sell')}
          value={
            <span className="flex items-baseline gap-2">
              <SellPrice sell={price} />
              <UsualPct share={usualShare(r.row, side)} side={side} said />
            </span>
          }
          data-testid="good-tray-price"
        />
        {/* the price above is ONE unit's; all she carries of it sells for this, and this each */}
        {side === 'sell' && lot && lot.total !== null && lot.units > 0 && (
          <Row
            label={<span className="tabular-nums">{t('prices.lotN', { n: formatInt(lot.units) })}</span>}
            value={
              <span className="flex items-baseline gap-2 tabular-nums">
                <span className="text-t-caption text-ink-muted">{t('prices.each', { n: formatPriceFigure(lot.total / lot.units) })}</span>
                <b className="text-ink">{formatPriceFigure(lot.total)}</b>
              </span>
            }
            data-testid="good-tray-lot"
            data-total={lot.total}
            data-units={lot.units}
          />
        )}
        {/* 0589: why the city pays less than its list here: the week's sales (the served `fall`); said where the price is */}
        {side === 'sell' && fallOf(r.row) < 1 && (
          <Note tone="neutral" data-testid="good-tray-fall" data-fall={fallOf(r.row)}>
            {t('desk.muchSold')}
          </Note>
        )}
        {/* her level of the good (0479, launch part `mastery`): how far to the next, and what it gives */}
        <MasteryLine code={r.code} name={r.name} />
        {amount}
        {side === 'sell' && shown('answers') && <HoldBest fleet={fleet} goodId={r.goodId} className="" />}
        {r.goodId && <PricesPress good={r.goodId} fleet={fleet.id} onTrade={onPrices} className="w-full" data-testid="good-tray-prices" />}
        {trip}
      </div>
    </Tray>
  )
}
