import { Icon, goodIcon } from '../../../components/ui'
import { taxShareWords } from '../../../domain/order'
import { formatInt, formatPriceFigure } from '../../../lib/format'
import { properName, useT } from '../../../lib/i18n'
import { portNameOf, useWorld } from '../../../live/worldStore'
import type { Bill } from './billOf'

// A RUN'S BILL, DRAWN (owner, 2026-12-07: "i need to see what i buy, what i sell, how much price, how much earned"). One small block,
// the same on HQ's paper, on a Best moves card, in Assign's foot and on a fleet's sheet (there also one a good aboard: Bought in place of
// Buy, Tax in place of Upkeep, Not bought for goods that cost her nothing) (billOf.ts is its one shape and says where
// each figure is served):
//
//     Raw Silk  80 units          Each    Total
//     Buy     Lisbon               493   39,440
//     Sell    Seville              602   48,160
//     Upkeep  Tax 300 · Fees 900          1,200
//     Profit  +3,000 / h                 +7,520
//
// Figures in columns under their words, so nothing is a sentence. A figure not served is left out: its cell stands empty, and a line
// with nothing served in it (an upkeep, a profit) is not drawn. Never a dash, never a zero. A place that must not move when a bill
// lands holds the room of the whole block (`steady`), so a shorter bill moves nothing. It is spans all through, so a card that is one press may hold it. Names are whole: a harbour's name turns at its spaces in its
// own column and the figures keep their line.

// NO DASH STANDS WHERE A FIGURE IS OWED (the owner's law, tests/consistency.spec.ts): a figure not served leaves its cell empty, and a
// line with nothing served in it is not drawn.
const NONE = ''
const signed = (n: number) => (n > 0 ? `+${formatInt(n)}` : formatInt(n))
const whole = (n: number | null) => (n === null ? NONE : formatInt(n))
const price = (n: number | null) => (n === null ? NONE : formatPriceFigure(n))

/** THE ROOM OF A STEADY BLOCK (`steady`: a place that must not move when a bill lands, HQ's paper). From 360 px its heading and four
 *  lines stand a line each (101 px as drawn: the heading holds its 16-px mark). Under 360 px a harbour's name has about 90 px and may take two lines ("Sanlucar de
 *  Barrameda"), and the units stand under the good: so there the heading and the two harbours' lines are HELD at two lines each,
 *  whatever they say (152 px), and the block is one height for every run. Literal: Tailwind cannot see a built class. */
export const BILL_ROOM_CLASS = 'min-h-[6.3125rem] max-[359px]:min-h-[9.5rem]'
const TWO_LINES = 'max-[359px]:min-h-[2lh]'

export function RunBill({ bill, steady = false, className = '', testid = 'run-bill' }: { bill: Bill; /** One height for every run (see BILL_ROOM_CLASS). */ steady?: boolean; className?: string; testid?: string }) {
  const t = useT()
  const goodByCode = useWorld((s) => s.goodByCode)
  const portByCode = useWorld((s) => s.portByCode)
  const good = bill.good
  const port = (code: string | null) => (code ? portNameOf(portByCode, code) : NONE)
  // 0565: the tax's share of the run's profit before costs (the sale less the buy, both served): "Tax 12% 300"
  const taxPct = taxShareWords(bill.tax, bill.sale !== null && bill.buy !== null ? bill.sale - bill.buy : null)
  const parts = [bill.tax !== null ? `${t('hq.rateTax')}${taxPct ? ` ${taxPct}` : ''} ${formatInt(bill.tax)}` : null, bill.fees !== null ? `${t('corp.fees')} ${formatInt(bill.fees)}` : null].filter(Boolean).join(' · ')
  const priced = [bill.buyEach, bill.buy, bill.saleEach, bill.sale].some((n) => n !== null)
  const word = 'text-ink-muted'
  const place = `min-w-0 break-words text-ink ${steady ? TWO_LINES : ''}`
  const figure = 'whitespace-nowrap text-right text-ink'
  return (
    <span
      className={`grid w-full max-w-md grid-cols-[auto_minmax(0,1fr)_auto_auto] content-start items-baseline gap-x-3 gap-y-0.5 text-t-caption tabular-nums ${steady ? BILL_ROOM_CLASS : ''} ${className}`}
      data-testid={testid}
      data-good={good ?? undefined}
      data-units={bill.units ?? undefined}
      data-buy-at={bill.buyAt ?? undefined}
      data-sell-at={bill.sellAt ?? undefined}
      data-buy={bill.buy ?? undefined}
      data-sale={bill.sale ?? undefined}
      data-upkeep={bill.upkeep ?? undefined}
      data-profit={bill.profit ?? undefined}
      data-per-hour={bill.perHour ?? undefined}
    >
      <span className={`col-span-2 flex min-w-0 flex-wrap items-center gap-x-1.5 ${steady ? `${TWO_LINES} max-[359px]:content-start` : ''}`} data-testid="run-bill-good">
        {good && <Icon name={goodIcon(good, goodByCode[good]?.category ?? '')} size={16} aria-hidden className="shrink-0 text-ink-muted" />}
        <span className="min-w-0 break-words font-semibold text-ink">{good ? properName('good', good, goodByCode[good]?.name ?? good) : NONE}</span>
        {bill.units !== null && <span className={`whitespace-nowrap text-ink-muted ${steady ? 'max-[359px]:basis-full' : ''}`} data-testid="run-bill-units">{`${formatInt(bill.units)} ${t('trade.units')}`}</span>}
      </span>
      {/* the two column words stand only over a figure (owner row 406, Leg 0: a fleet under way serves no quote of her run, and her
          sheet drew "Each / Total" over an empty table) */}
      <span className="text-right text-ink-faint">{priced ? t('corp.each') : NONE}</span>
      <span className="text-right text-ink-faint">{priced ? t('corp.total') : NONE}</span>

      {/* goods aboard that cost her nothing were not bought, and say so: no zero (owner row 399) */}
      {bill.free && <span className={`col-span-4 ${word}`} data-testid="run-bill-free">{t('trade.notBought')}</span>}

      {!bill.free && (bill.buyAt !== null || bill.buyEach !== null || bill.buy !== null) && (
        <>
          <span className={word}>{t(bill.aboard ? 'trade.bought' : 'corp.buy')}</span>
          <span className={place} data-testid="run-bill-buy-at">{port(bill.buyAt)}</span>
          <span className={figure} data-testid="run-bill-buy-each" data-each={bill.buyEach ?? undefined}>{price(bill.buyEach)}</span>
          <span className={figure} data-testid="run-bill-buy">{whole(bill.buy)}</span>
        </>
      )}

      {(bill.sellAt !== null || bill.saleEach !== null || bill.sale !== null) && (
        <>
          <span className={word}>{t('corp.sell')}</span>
          <span className={place} data-testid="run-bill-sell-at">{port(bill.sellAt)}</span>
          <span className={figure} data-testid="run-bill-sell-each" data-each={bill.saleEach ?? undefined}>{price(bill.saleEach)}</span>
          <span className={figure} data-testid="run-bill-sale">{whole(bill.sale)}</span>
        </>
      )}

      {bill.upkeep !== null && (
        <>
          {/* cargo aboard: its one cost beside the buy is the tax on its sale, said by its own word */}
          <span className={word}>{t(bill.aboard ? 'hq.rateTax' : 'corp.upkeep')}</span>
          <span className="col-span-2 min-w-0 break-words text-ink-faint" data-testid="run-bill-parts" data-tax={bill.tax ?? undefined} data-fees={bill.fees ?? undefined}>{bill.aboard ? NONE : parts}</span>
          <span className={figure} data-testid="run-bill-upkeep">{whole(bill.upkeep)}</span>
        </>
      )}

      {(bill.profit !== null || bill.perHour !== null) && (
        <>
          <span className={word}>{t('corp.profit')}</span>
          <span className={`col-span-2 min-w-0 whitespace-nowrap text-right ${bill.perHour !== null && bill.perHour < 0 ? 'text-danger' : 'text-success'}`} data-testid="run-bill-rate" data-per-hour={bill.perHour ?? undefined}>
            {bill.perHour !== null ? t('corp.perHour', { n: signed(Math.round(bill.perHour)) }) : NONE}
          </span>
          <span className={`whitespace-nowrap text-right font-semibold ${bill.profit !== null && bill.profit < 0 ? 'text-danger' : 'text-success'}`} data-testid="run-bill-profit">
            {bill.profit === null ? NONE : signed(Math.round(bill.profit))}
          </span>
        </>
      )}
    </span>
  )
}
