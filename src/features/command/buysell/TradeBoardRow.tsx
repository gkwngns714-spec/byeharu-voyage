import { KEEP_WORDS_CLASS, masteredTone, refusalWords } from '../../../components/ui'
import { GoodRow } from '../../../components/goods'
import { shown } from '../../../app/launchList'
import { usualShare, type TradeGoodRow } from '../../../domain/market'
import { formatInt, formatPriceFigure, MINUS } from '../../../lib/format'
import { useLocale, useT } from '../../../lib/i18n'
import type { BestSale } from '../../../lib/rpc'
import { useMasteryLevels } from '../../../live/goodsMastery'
import { portNameOf, useWorld } from '../../../live/worldStore'
import { AddPress } from './BuyBasket'
import { SellPrice } from './SellPrice'
import { UsualPct } from './UsualPct'
import type { TradeFace } from './faceParts'
import { passageTime } from './passageTime'
import type { Basket } from './useBasket'
import { useShownSell } from './useShownSell'

/** A GOOD OF THE CITY'S BOARD (the one GoodRow, components/goods): its crate, its name, its price and that price's share of the usual; on
 *  Buy, where she lies, Add. Pressed, its tray opens. The row is as high whatever it says. */
export function TradeBoardRow({ r, side, pinned, sale, bidAt, open, onPress, basket }: {
  r: TradeGoodRow
  side: TradeFace
  pinned: boolean
  sale: BestSale | undefined
  /** The city's port id when she does not lie there (useShownSell). */
  bidAt: string | null
  open: boolean
  onPress: () => void
  /** Her basket, where she lies; null: the prices are to read. */
  basket: Basket | null
}) {
  const t = useT()
  const locale = useLocale()
  const sell = useShownSell(r, bidAt)
  const mastered = useMasteryLevels().mastered(r.code)
  const buys = side === 'buy' && r.buy !== null
  const refusal = basket?.has(r.code) ? basket.refusalOf(r.code) : null
  return (
    <GoodRow
      good={{ code: r.code, name: r.name, category: r.category }}
      crate
      end
      selected={open}
      onPress={onPress}
      nameClass={masteredTone(mastered, 'text-ink')}
      nameTestid="trade-good-name"
      beside={basket && r.buy !== null ? <AddPress r={r} basket={basket} /> : undefined}
      value={buys && shown('answers') ? <SaleWords sale={sale} /> : undefined}
      sub={
        refusal ? (
          <span className="block truncate text-t-caption text-danger" data-testid="trade-good-refusal">
            {refusalWords(locale, refusal.code, refusal.figures, refusal.sentence) || refusal.sentence}
          </span>
        ) : (
          <span className="block text-t-caption text-ink-muted">
            {/* the price is one unit: its word and its figure never part */}
            <span className="whitespace-nowrap">
              {t(buys ? 'desk.buy' : 'desk.sell')} {buys ? <b className="tabular-nums text-ink">{formatPriceFigure(r.buy as number)}</b> : <SellPrice sell={sell} />}
            </span>{' '}
            <UsualPct share={usualShare(r.row, side)} side={side} />
            {r.units > 0 && <span className="tabular-nums"> · {t('desk.aboardN', { n: formatInt(r.units) })}</span>}
            {pinned && (
              <span className="text-accent" data-testid="trade-good-pinned">
                {' '}
                · {t('prices.pinned')}
              </span>
            )}
          </span>
        )
      }
      data-testid="trade-good"
      data-buy={r.buy !== null ? 'true' : undefined}
      data-price={r.buy ?? undefined}
      data-sell={r.sell !== null ? 'true' : undefined}
      data-units={r.units}
      data-on={open ? 'true' : undefined}
      data-pinned={pinned ? 'true' : undefined}
    />
  )
}

/** THE GOOD'S BEST SALE (world.best_sales): the profit, the city, the time. An answer: hidden at launch (`answers`). */
function SaleWords({ sale }: { sale: BestSale | undefined }) {
  const portByCode = useWorld((s) => s.portByCode)
  if (!sale || sale.port === null || sale.profit === null) return null
  return (
    <span className="flex flex-col items-end text-right" data-testid="trade-good-sale">
      <b className={`text-t-body tabular-nums ${sale.pays ? 'text-success' : 'text-ink-faint'}`}>
        {(sale.profit > 0 ? '+' : sale.profit < 0 ? MINUS : '') + formatPriceFigure(Math.abs(sale.profit))}
      </b>
      <span className={`max-w-28 whitespace-normal text-t-caption text-ink-muted ${KEEP_WORDS_CLASS}`}>
        {portNameOf(portByCode, sale.port)}
        {sale.days != null && ` · ${passageTime(sale.days)}`}
      </span>
    </span>
  )
}
