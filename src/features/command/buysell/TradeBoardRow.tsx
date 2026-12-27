import { KEEP_WORDS_CLASS, masteredTone, refusalWords } from '../../../components/ui'
import { GoodRow } from '../../../components/goods'
import { shown } from '../../../app/launchList'
import { usualShare, type TradeGoodRow } from '../../../domain/market'
import { formatInt, formatPriceFigure, MINUS } from '../../../lib/format'
import { useLocale, useT } from '../../../lib/i18n'
import type { BestSale, GoodPriceRow, SaleTotal } from '../../../lib/rpc'
import { PricesCell, SellsAtLine } from '../../../live/prices/PricesCell'
import type { PricesAsk } from '../../../live/prices/pricesAsk'
import { useMasteryLevels } from '../../../live/goodsMastery'
import { MasteryMark } from '../../../live/MasteryMark'
import { portNameOf, useWorld } from '../../../live/worldStore'
import { AddPress } from './BuyBasket'
import { SellPrice } from './SellPrice'
import { UsualPct } from './UsualPct'
import type { TradeFace } from './faceParts'
import { passageTime } from './passageTime'
import type { Basket } from './useBasket'
import { useShownSell } from './useShownSell'

/** A GOOD OF THE CITY'S BOARD (the one GoodRow, components/goods): its crate, its name, its price and that price's share of the usual; beside
 *  it the Prices press (live/prices/PricesCell.tsx) and, on Buy where she lies, Add; under it there, one line: where the good sells.
 *  Pressed, its tray opens. The row is as high whatever it says. */
export function TradeBoardRow({ r, side, pinned, sale, lot, bidAt, open, onPress, basket, fleet, near, onPrices }: {
  r: TradeGoodRow
  side: TradeFace
  pinned: boolean
  sale: BestSale | undefined
  /** Sell, at a city she does not lie in: what all she carries of the good would sell for there (world.sale_totals); undefined: no figure. */
  lot?: SaleTotal
  /** The city's port id when she does not lie there (useShownSell). */
  bidAt: string | null
  open: boolean
  onPress: () => void
  /** Her basket, where she lies; null: the prices are to read. */
  basket: Basket | null
  /** Her fleet in hand (the Prices table's times are hers). */
  fleet: string
  /** Buy, where she lies: the city the good sells at (domain/market/nearPrice.ts), under the row. null: asked, not answered yet;
   *  'none': answered, no city she may name pays for it; undefined: no line (another city's board, Sell, prices dark). */
  near?: GoodPriceRow | 'none' | null
  /** The good at a city of its Prices table: Trade opens it. */
  onPrices: PricesAsk['onTrade']
}) {
  const t = useT()
  const locale = useLocale()
  const sell = useShownSell(r, bidAt)
  const mastered = useMasteryLevels().mastered(r.code)
  const buys = side === 'buy' && r.buy !== null
  const refusal = basket?.has(r.code) ? basket.refusalOf(r.code) : null
  // in her basket: what a unit costs her at the count chosen (the dry run's cost over its count), beside the price of one. Said on the
  // row only where it is another figure than the price of one beside it (the tray says it always, BuyBasket.tsx)
  const line = basket?.has(r.code) ? (basket.preview.byGood.get(r.code)?.line ?? null) : null
  const paid = line && line.qty > 0 ? line.total / line.qty : null
  const each = paid !== null && r.buy !== null && formatPriceFigure(paid) !== formatPriceFigure(r.buy) ? paid : null
  return (
    <GoodRow
      good={{ code: r.code, name: r.name, category: r.category }}
      crate
      end
      selected={open}
      onPress={onPress}
      nameClass={masteredTone(mastered, 'text-ink')}
      nameTestid="trade-good-name"
      ring={<MasteryMark code={r.code} name={r.name} />}
      beside={
        <>
          <PricesCell good={r.goodId} fleet={fleet} onTrade={onPrices} />
          {basket && r.buy !== null && <AddPress r={r} basket={basket} />}
        </>
      }
      below={buys && near !== undefined ? <SellsAtLine row={near === 'none' ? null : near} none={near === 'none'} className="pointer-events-none -mt-1.5 pb-2 pl-11" /> : undefined}
      value={buys && shown('answers') ? <SaleWords sale={sale} /> : side === 'sell' && lot ? <LotWords lot={lot} /> : undefined}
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
            {each !== null && (
              <span className={`whitespace-nowrap tabular-nums transition-opacity ${basket?.preview.pending ? 'opacity-60' : ''}`} data-testid="trade-good-each" data-each={each}>
                {' '}
                · {t('prices.each', { n: formatPriceFigure(each) })}
              </span>
            )}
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

/** WHAT ALL SHE CARRIES OF THE GOOD WOULD SELL FOR at the city in hand (world.sale_totals, 0589): the total, and what that is a unit.
 *  The row's listed Sell is the price of one unit; her whole lot moves it. A fact of this city: nothing is ranked. */
export function LotWords({ lot }: { lot: SaleTotal }) {
  const t = useT()
  if (lot.total === null || !(lot.units > 0)) return null
  return (
    <span className="flex flex-col items-end text-right" data-testid="trade-good-lot" data-total={lot.total} data-units={lot.units}>
      <b className="text-t-body tabular-nums text-ink">{formatPriceFigure(lot.total)}</b>
      <span className="whitespace-nowrap text-t-caption tabular-nums text-ink-muted">{t('prices.each', { n: formatPriceFigure(lot.total / lot.units) })}</span>
    </span>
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
