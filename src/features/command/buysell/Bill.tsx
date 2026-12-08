import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  Bar,
  Button,
  Chip,
  ChoiceRows,
  Crate,
  Figure,
  FoldMark,
  GoodKind,
  KEEP_WORDS_CLASS,
  Note,
  PLAN_LINE_CLASS,
  Paper,
  PriceChart,
  Row,
  Skeleton,
  SpanPicker,
  Stepper,
  useRememberedQuantity,
  WRAP_ROW_CLASS,
} from '../../../components/ui'
import { SmallPaperChart, type ChartPlace } from '../../../chart'
import type { LatLon } from '../../../lib/geo'
import { cargoPort, fleetCargoByCode, fleetHoldTotal, fleetHoldUsed, paidPerTun, sailFix } from '../../../domain/fleet'
import { taxShareWords } from '../../../domain/order'
import { taxFactorWords } from '../../../domain/port'
import { dayLine } from '../../../domain/market'
import type { PlanDraft } from '../../../domain/plan'
import { CityGoodTrades } from '../../../live/CityGoodTrades'
import { WorkerFixButton } from '../../../live/FixButton'
import { IfAttacked } from '../../../live/IfAttacked'
import { SeaOrders } from '../../../live/SeaOrders'
import { PortFlag } from '../../../live/PortFlag'
import { usePriceWhy } from '../../../live/useDesk'
import { usePriceSeries } from '../../../live/usePriceSeries'
import { useTrade } from '../../../live/useTrade'
import { HOLD_BOUND, boundWhy } from '../../../live/useBuyCapacity'
import { portNameOf, useWorld } from '../../../live/worldStore'
import { firstAtMs, useChartNews } from '../../../live/useChartNews'
import { useShellState } from '../../../app/shellState'
import {
  formatCountdown,
  formatInt,
  formatPctDelta,
  formatPriceDelta,
  formatPriceFigure,
  formatTons,
  instantMs,
  MINUS,
} from '../../../lib/format'
import type { BoardSellRow, FleetView, MarketGood, PriceSeries, Refusal } from '../../../lib/rpc'
import { seaWallOf } from '../../../lib/rpc'
import { properName, useT, type TKey } from '../../../lib/i18n'
import { WhyThisPrice } from '../markets/WhyThisPrice'
import { useDeskPlan } from '../plans/planDraft'
import { PlanVoyage } from '../plans/PlanVoyage'
import { useTripGo } from '../plans/useTripGo'
import type { useTripBoard } from '../plans/useTripBoard'
import { BargainPress } from './BargainPress'
import { passageTime } from './passageTime'
import type { TradeDone } from './tradeDone'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE BILL — THE ONE TRADE SURFACE (2026-12-03, the port renewal; docs/design/renewal-2026-12-03/b-port.md "TradeTray and TradePanel
// become one Bill (paper): sell-at list, small chart, amount, four figures")
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// One good at one city, on paper, IN THE PAGE: never a sheet over it. On a phone it unfolds under the good's row; on a wide glass it
// fills the Trade desk's third column and is always there. Top to bottom:
//
//   the price line (the side's price, ▲▼ on the day, what she carries of it)
//   the small chart (where she is → where it is sold) beside the places to sell it (the trip's three best, the open one lit)
//   the amount (the stepper and Max) beside her hold after it
//   four figures: Cost · Sells · Profit · Time (each act fills the four it has)
//   ONE brass button: Buy & sell / Buy / Sell / Sail & buy / Sail & sell; a docked trip has a second, the brass outline "Buy" (buy
//   here only, the same units)
//   More (a fold): the sale line by line, the price's past, why the price, who bought it, the voyage's reach, the insurance
//
// Two acts under one paper, as before: DOCKED (useTrade → cmd.issue: the trade where she lies) and THE TRIP (the plan → useTripGo →
// cmd.issue_lines). EVERY FIGURE IS SERVED; nothing is priced here.

type Trip = ReturnType<typeof useTripBoard>

/** THE GOOD THE BILL TRADES, AND THE SIDE'S PRICE AT THE CITY. Where she lies, the quay's own row (world.market). At another city a
 *  carried good the quay does not list is still sold there: its bid is THE served one, world.price_why's. */
export interface PanelGood {
  good_id: string
  code: string
  name: string
  category: string
  rarity?: MarketGood['rarity']
  class?: MarketGood['class']
  price: number
}

export interface BillProps {
  side: 'buy' | 'sell'
  fleet: FleetView
  /** The city in hand (port CODE): where it is bought (Buy) or sold (Sell). */
  city: string
  good: PanelGood
  /** The city's market row for the good, or null where the quay lists none. */
  market: MarketGood | null
  /** She lies at this city and the bill is not a trip. */
  docked: boolean
  /** A trip: the city the buy is sold at; null for a one-ended trade. */
  sellAt?: string | null
  /** A trip bought where she lies: the most of it this trip may load, as served (world.best_sales `units`; `purse`: her coin sets it,
   *  its `have` / `need`); null where none is served for the sale in hand. */
  most?: { units: number; purse: boolean } | null
  /** Buy only: no city she can sail to pays more than this costs (world.best_sales `pays`). */
  noGain?: boolean
  /** The places a trip may sell at (saleChoice.ts), and the press that picks one. */
  choices?: BoardSellRow[] | null
  onChoose?: (port: string) => void
  /** The trip's board (useTripPlan). */
  trip: Trip
  /** The bill's own head (crate, name, price): the desk's column. A phone's row above the bill is its head. */
  head?: boolean
  /** The desk's column: the figures two by two at the figure's size. */
  wide?: boolean
  /** Under the buttons: the outline press to the good's other side, when she carries it and it is also sold here (Trade.tsx). */
  flip?: ReactNode
  /** Top of the Details fold: the switch between the good's trip and its plain buy where she lies (the bargain and the tax are the plain buy's). */
  modes?: ReactNode
  onDone: (done: TradeDone) => void
}

export function Bill(props: BillProps) {
  const portByCode = useWorld((s) => s.portByCode)
  const port = portByCode[props.city] ?? null
  if (!port) return null
  if (props.docked) return props.market ? <QuayAct {...props} market={props.market} portId={port.id} /> : null
  return <TripAct {...props} portId={port.id} sellAt={props.side === 'buy' ? (props.sellAt ?? null) : null} />
}

/** ▲ +3.2 % / ▼ 1.4 %: green when the move is good for her, red when it is bad. Selling, a rise is good; buying, a fall is. */
export function DayChange({ change, side = 'sell', className = '' }: { change: number | null; side?: 'buy' | 'sell'; className?: string }) {
  if (change === null) return <span className={`text-t-caption text-ink-faint ${className}`}>—</span>
  const pts = Math.abs(change * 100)
  if (pts < 0.05) return <span className={`text-t-caption tabular-nums text-ink-faint ${className}`}>0.0%</span>
  const up = change > 0
  const good = up === (side === 'sell')
  return (
    <span className={`whitespace-nowrap text-t-caption tabular-nums ${good ? 'text-success' : 'text-danger'} ${className}`} data-testid="day-change" data-dir={up ? 'up' : 'down'}>
      {up ? '▲' : '▼'} {pts.toFixed(1)}%
    </span>
  )
}

/** THE BILL'S FIGURES ARE BARE (the mock: "38,976", "+5,564"): the coin is the purse's mark in the bar, not every figure's. */
const money = (n: number) => formatPriceFigure(n)
const signed = (n: number) => (n > 0 ? '+' : n < 0 ? MINUS : '') + formatPriceFigure(Math.abs(n))
const realTime = passageTime

/** One figure of the bill: its word over it. */
interface BillFigure {
  key: string
  label: string
  value: string | null
  tone?: 'ink' | 'success' | 'danger' | 'warning'
  testid?: string
}

/** THE PAPER both acts stand on — one layout, so the acts cannot drift apart. */
function BillPaper({
  side,
  fleet,
  portId,
  city,
  good,
  head,
  wide,
  flip,
  modes,
  warn,
  sellAt = null,
  choices = null,
  onChoose,
  course,
  legs,
  units,
  hold,
  figures,
  refusal,
  deal,
  button,
  second,
  more,
}: {
  side: 'buy' | 'sell'
  fleet: FleetView
  portId: string
  city: string
  good: PanelGood
  head: boolean
  wide: boolean
  flip?: ReactNode
  modes?: ReactNode
  warn: boolean
  sellAt?: string | null
  choices?: BoardSellRow[] | null
  onChoose?: (port: string) => void
  /** The trip's course, harbour to harbour (the plan's legs); unset, the chart draws the two ends only. */
  course?: readonly LatLon[]
  /** How many legs the trip sails (its SAIL lines), on the chart's frame for a reader. */
  legs?: number
  /** The amount: the stepper, or why there is none. */
  units: ReactNode
  /** Tons in her hold once this is done, of her hold; null while unknown. */
  hold: { after: number; total: number } | null
  figures: readonly BillFigure[]
  refusal: Refusal | null
  /** The bargain's press (docked). */
  deal?: ReactNode
  button: ReactNode
  /** The brass outline under the button (a docked trip's "Buy here"). */
  second?: ReactNode
  /** The More fold's content. */
  more: ReactNode
}) {
  const t = useT()
  const portByCode = useWorld((s) => s.portByCode)
  const day = usePriceSeries(portId, good.good_id, '1d')
  const line = dayLine(day.series, side, good.price)
  const aboard = fleetCargoByCode(fleet)[good.code] ?? 0
  // her hold after this, never past her hull (the amount's note below)
  const holdAfter = hold ? Math.min(hold.total, Math.round(hold.after)) : 0

  // THE SMALL CHART: from where she is (or where the trip buys) to where it ends. A trade where she lies has one end: no chart.
  const from = side === 'buy' && sellAt !== null ? city : (cargoPort(fleet) ?? fleet.voyage?.to ?? null)
  const to = side === 'buy' ? (sellAt ?? city) : city
  const place = (code: string | null): ChartPlace | null => {
    const p = code ? portByCode[code] : undefined
    return p ? { name: portNameOf(portByCode, p.code), lat: p.lat, lon: p.lon } : null
  }
  const a = place(from)
  const b = place(to)
  const chart =
    a && b && from !== to ? (
      <SmallPaperChart from={a} to={b} course={course} w={wide ? 180 : 146} h={wide ? 198 : 134} label={t('desk.routeOf', { from: a.name, to: b.name })} data-testid="bill-chart" />
    ) : null

  const sell = choices && sellAt !== null && onChoose && (
    <ChoiceRows
      label={t('desk.sellWhere')}
      value={sellAt}
      onChange={onChoose}
      data-testid="trade-sale-choices"
      rows={choices.map((r) => ({
        value: r.port,
        label: <span className="text-t-label font-semibold">{portNameOf(portByCode, r.port)}</span>,
        hint: (
          <span className="tabular-nums" data-testid="trade-sale-choice" data-port={r.port} data-on={r.port === sellAt}>
            <span className="font-semibold text-success" data-testid="trade-sale-choice-profit">
              {r.profit == null ? '—' : signed(r.profit)}
            </span>
            {' · '}
            <span data-testid="trade-sale-choice-time">{r.days == null ? '—' : realTime(r.days)}</span>
          </span>
        ),
      }))}
    />
  )

  // THE ROUTE AND WHERE IT SELLS, side by side (a route is shown where it is chosen). On the desk it heads the paper. ON A PHONE IT
  // STANDS UNDER THE BUTTON (owner row 406, Leg 0: the amount and Buy stood under the chart, below the glass's foot at y 794): the
  // amount and the button come directly under the good's name, the chart and the choice of city below them, on a paper of their own.
  const route = (chart || sell) && (
    <div className={chart && sell ? (wide ? 'grid grid-cols-[minmax(0,180fr)_minmax(0,158fr)] items-start gap-3' : 'grid grid-cols-[minmax(0,146fr)_minmax(0,180fr)] items-start gap-3') : ''}>
      {chart && (
        <div className="overflow-hidden rounded-paper ring-1 ring-paper-ink/60" data-testid="bill-map" data-legs={legs}>
          {chart}
        </div>
      )}
      {sell}
    </div>
  )

  const [open, setOpen] = useState(false)
  return (
    <div className="flex min-w-0 flex-col gap-3" data-testid="good-detail" data-good={good.code} data-side={side} data-city={city} data-sell-at={sellAt ?? undefined}>
      <Paper label={good.name} className="p-3!">
        {/* THE HEAD on the desk's column (the crate, the name, its price under it); on a phone the row above is the head, and the
            paper opens on the price line alone */}
        <div className={`${WRAP_ROW_CLASS} gap-y-0.5 text-t-caption empty:hidden`}>
          {head && <Crate code={good.code} category={good.category} />}
          {/* a phone's row names the BUY price; a Sell bill names its bid here (the quay's, or world.price_why's for a good it does not list) */}
          {(head || side === 'sell') && (
            <span className={`flex min-w-0 flex-col ${head ? 'flex-1' : ''}`}>
              {head && <h2 className={`font-name text-t-heading font-bold text-ink ${KEEP_WORDS_CLASS}`} data-name="">{good.name}</h2>}
              <span className="inline-flex items-baseline gap-1.5" data-testid="good-detail-price">
                <span className="text-ink-muted">{t(side === 'buy' ? 'desk.buy' : 'desk.sell')}</span>
                <span className="text-t-body font-bold tabular-nums">{formatPriceFigure(good.price)}</span>
                {line.change !== null && <DayChange change={line.change} side={side} />}
              </span>
            </span>
          )}
          {city !== (side === 'buy' && sellAt !== null ? city : cargoPort(fleet)) && (
            <span className="inline-flex items-center gap-1 text-ink-muted" data-testid="good-detail-city">
              <PortFlag code={city} /> {portNameOf(portByCode, city)}
            </span>
          )}
          {aboard > 0 && (
            <span className="ml-auto tabular-nums text-ink-muted" data-testid="good-detail-aboard">
              {t('desk.aboardLabel')} {formatInt(aboard)}
            </span>
          )}
        </div>
        {wide && route}
        {warn && (
          <Note tone="warning" data-testid="trade-no-gain">
            {t('desk.noGainWarn')}
          </Note>
        )}
        {/* THE AMOUNT and her hold after it, one line that wraps before it is cut. EACH FIGURE NAMES ITS MEASURE (review 2026-12-06: "280"
            beside "168 / 180" read as one count): the amount is in units (the stepper's word), the hold in tons, "168 of 180 tons". The hold
            never reads past her hull: a buy is sized to her free hold, so a figure over it is the bill's units added to a hold that already
            took them (the read after a send lands before the bill moves on; it flashed "336 / 180") and is drawn full, not overshot. */}
        {/* the hold on its own line under the amount (CI 2026-12-06, command.design @1280/1440: side by side in the bill's column the
            stepper's Max stood on "42 of 180 tons") */}
        <div className="flex flex-col gap-2">
          <div className="min-w-0">{units}</div>
          {hold && (
            <div className="flex min-w-0 flex-col gap-1" data-testid="bill-hold">
              <span className="self-end whitespace-nowrap text-t-label font-bold tabular-nums" data-testid="bill-hold-figure" data-after={Math.round(holdAfter)} data-total={hold.total}>
                {t('desk.holdOf', { n: formatInt(holdAfter), total: formatTons(hold.total) })}
              </span>
              <Bar pct={hold.total > 0 ? (holdAfter / hold.total) * 100 : 0} label={t('desk.holdRoom')} />
            </div>
          )}
        </div>
        {/* THE FOUR FIGURES */}
        <div
          className={
            wide
              ? 'grid grid-cols-2 gap-x-4 gap-y-2 border-t border-paper-ink/25 pt-2 [&>*:nth-child(n+3)]:border-t [&>*:nth-child(n+3)]:border-paper-ink/25 [&>*:nth-child(n+3)]:pt-2'
              : 'grid grid-flow-col auto-cols-fr gap-x-2'
          }
          data-testid="bill-figures"
        >
          {/* each figure under its word, as the mock draws it (b-port.mock.html); the pair never breaks across lines */}
          {figures.map((f) => (
            <span key={f.key} className="flex min-w-0 flex-col items-start whitespace-nowrap" data-testid={f.testid} data-figure={f.key}>
              <span className="text-t-caption text-ink-muted" data-row-cell="label">
                {f.label}
              </span>
              <span
                data-row-cell="value"
                className={`${wide ? 'text-t-figure' : 'text-t-body'} font-bold tabular-nums ${
                  f.value === null ? 'text-ink-faint' : f.tone === 'success' ? 'text-success' : f.tone === 'danger' ? 'text-danger' : f.tone === 'warning' ? 'text-warning' : 'text-ink'
                }`}
              >
                {f.value ?? '—'}
              </span>
            </span>
          ))}
        </div>
        {refusal && (
          <Note tone="danger" code={refusal.code} figures={refusal.figures} sea={seaWallOf(refusal)} data-testid="trade-tray-refusal">
            {refusal.sentence}
          </Note>
        )}
      </Paper>
      {deal}
      {button}
      {second}
      {flip}
      {!wide && route && (
        <Paper label={t('desk.sellWhere')} className="p-3!" data-testid="bill-route">
          {route}
        </Paper>
      )}
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-11 w-full items-center justify-center gap-1.5 text-t-label text-ink-muted transition hover:text-ink"
        data-testid="bill-more"
      >
        {t('desk.details')}
        <FoldMark className={open ? 'rotate-90' : ''} />
      </button>
      {open && (
        <div className="flex min-w-0 flex-col gap-1 border-l-2 border-accent pl-3" data-testid="bill-more-fold">
          {modes}
          <Row label={t('ui.kind')} value={<GoodKind category={good.category} rarity={good.rarity} goodClass={good.class} />} data-testid="bill-kind" />
          {more}
          <PastPrices name={good.name} portId={portId} goodId={good.good_id} />
          <WhyPrice portId={portId} goodId={good.good_id} />
          <CityGoodTrades portId={portId} goodId={good.good_id} refresh={fleet.version} />
        </div>
      )}
    </div>
  )
}

function WhyPrice({ portId, goodId }: { portId: string; goodId: string }) {
  const why = usePriceWhy(portId, goodId)
  return <WhyThisPrice why={why.view ?? null} loading={why.loading} />
}

/** THE PRICE'S PAST: the span picker and the compact PriceChart over the chosen span, with its news. */
function PastPrices({ name, portId, goodId }: { name: string; portId: string; goodId: string }) {
  const t = useT()
  const trend = usePriceSeries(portId, goodId)
  const [openedAt] = useState(() => Date.now())
  const points = trend.series?.points ?? []
  const news = useChartNews('price', portId, goodId, firstAtMs(points.map((p) => ({ atMs: Date.parse(p.at) }))))
  const values = points.map((p) => p.ask ?? p.bid)
  return (
    <div className="py-2" data-testid="trend-row">
      <SpanPicker value={trend.span} onChange={trend.setSpan} />
      {trend.series === undefined ? (
        <Skeleton className="mt-2 h-40 w-full" />
      ) : points.length < 2 ? (
        <span className="mt-2 block h-10 text-t-caption text-ink-faint" data-testid="trend-empty">
          {t('ui.noData')}
        </span>
      ) : (
        <div className="mt-2">
          <PriceChart
            points={points}
            slotSeconds={(trend.series as PriceSeries).step_seconds}
            nowMs={openedAt}
            compact
            news={news.news}
            label={t('ui.pastPricesAxis', { name, n: values.length, lo: formatPriceFigure(Math.min(...values)), hi: formatPriceFigure(Math.max(...values)) })}
          />
        </div>
      )}
      {news.card}
    </div>
  )
}

/** THE ONE BRASS BUTTON: same place, same size on every act; only its word changes.
 *  WAITING IS NOT "NO" (tests/flicker.spec.ts): until the bill's first answer lands (the trip's board, the quay's buy ceiling) the
 *  button's place is held by a pulse of its own size, never a grey button: a grey button that turns on by itself a moment later
 *  is the blink the owner asked gone (2026-09-30), and it says "you cannot" when the truth is "not known yet". */
function Brass({ act, label, disabled, waiting = false, busy, onClick }: { act: string; label: string; disabled: boolean; waiting?: boolean; busy: boolean; onClick: () => void }) {
  const t = useT()
  if (waiting) return <Skeleton className="h-12 w-full rounded-control" data-testid="trade-act-waiting" data-act={act} />
  return (
    <Button variant="primary" size="lg" className="w-full" onClick={onClick} disabled={disabled} busy={busy} busyLabel={t('ui.sending')} data-testid="trade-act" data-act={act} data-confirm="">
      {label}
    </Button>
  )
}

/** WAITING ENDS ONCE (PR #907, tests/map.shipFullPath.spec.ts): true only until the bill's FIRST answer is in, and never again on
 *  this mount. Read straight off `loading`, the pulse came back on every later question of the same bill (her version moves as she
 *  sails, the units are written in): with a refused board there is no view to hold, so each re-ask put the pulse back and the real
 *  button, with its answer, was gone again. After the first answer the button stands and greys only for a reason of its own. A new
 *  bill (another city, good or side) is a new mount (Trade.tsx keys it), so it waits afresh. */
function useFirstAnswer(pending: boolean): boolean {
  const [answered, setAnswered] = useState(!pending)
  if (!answered && !pending) setAnswered(true)
  return !answered && pending
}

/** The tons a count of this good takes. */
function useBulk(code: string): number {
  return useWorld((s) => s.goodByCode[code]?.bulk ?? 1)
}

/** DOCKED AT THIS CITY: the trade itself, now (useTrade → cmd.issue). */
function QuayAct({ side, fleet, portId, city, market: good, noGain = false, head = false, wide = false, flip, modes, onDone }: BillProps & { market: MarketGood; portId: string }) {
  const t = useT()
  // THE COUNT: hers once she sets it (`qty`); until then the bill's own (`auto`: her last choice against what may be taken now, read
  // again whenever that moves), kept in state only because the dry run below is asked before the ceiling it is sized by is known
  const [qty, setQty] = useState<number | null>(null)
  const [auto, setAuto] = useState<number | null>(null)
  const count = qty ?? auto
  const sent = useRef<{ units: number; total: number | null } | null>(null)
  const aboard = fleetCargoByCode(fleet)[good.code] ?? 0
  // 0497: selling all she carries is the grammar's ALL
  const trade = useTrade(
    fleet,
    side,
    good,
    count,
    () => {
      const s = sent.current
      // the count is hers to choose again: the next one starts from her last choice, against what is left
      setQty(null)
      onDone({ side, units: s?.units ?? count ?? 0, good: good.name, total: s?.total ?? null, sailTo: null })
    },
    undefined,
    side === 'sell' && count !== null && count > 0 && count === aboard,
  )
  const { capacity, step, act } = trade
  const lot = Math.max(1, Math.round(step))
  const ceiling = side === 'buy' ? (capacity.bound?.max ?? 0) : aboard
  const ducats = useWorld((s) => s.ducats)
  // HER LAST CHOICE SIZES A BUY (owner row 406, Leg 0: the count went back to Max after every buy): the chip or the count she set last
  // (quantityMode.ts), against what may be bought now; with none made yet, the first count of 2026-11-22. A sale opens on all of it.
  const remembered = useRememberedQuantity(side === 'buy' ? BUY_COUNT : null, 1, ceiling)
  const chosen = Math.min(qty ?? (side === 'sell' ? ceiling : (remembered ?? firstBuy(ceiling, ducats, good.buy))), ceiling)
  // the default and the clamp when the ceiling moves, written back in place so the quantity previewed is the one on the button
  if (ceiling > 0 && count !== chosen) (qty === null ? setAuto : setQty)(chosen)
  const refused = side === 'buy' && (good.available === false || good.offered === false)
  const live = !act.sending && chosen > 0 && act.ready && !refused
  const waiting = useFirstAnswer(side === 'buy' && capacity.loading && capacity.bound === null)
  const sale = side === 'sell' && chosen > 0 ? act.preview : null
  const bulk = useBulk(good.code)
  const used = fleetHoldUsed(fleet)
  const total = fleetHoldTotal(fleet)
  const cost = chosen > 0 && act.total !== null ? act.total : null
  const profit = side === 'sell' && !act.previewLoading ? (sale?.trip_net ?? null) : null
  const figures: BillFigure[] =
    side === 'buy'
      ? [
          { key: 'cost', label: t('desk.cost'), value: cost === null ? null : money(cost), testid: 'good-detail-total' },
          { key: 'each', label: t('desk.buy'), value: formatPriceFigure(good.buy) },
          ...(act.preview?.tax_total ? [{ key: 'tax', label: t('desk.tax'), value: money(act.preview.tax_total), testid: 'buy-tax' }] : []),
        ]
      : [
          // goods that cost her nothing (a Land haul, spoils: the served cost is 0) were not bought: no "Bought 0" (owner row 399)
          ...(sale?.cost === 0 || (sale == null && paidPerTun(fleet, good.code) === 0)
            ? []
            : [{ key: 'bought', label: t('trade.bought'), value: sale?.cost == null ? null : money(sale.cost), testid: 'sale-pair-bought' }]),
          { key: 'sells', label: t('desk.sells'), value: sale?.total == null ? null : money(sale.total), testid: 'sale-pair-sells' },
          { key: 'profit', label: t(profit !== null && profit < 0 ? 'ui.loss' : 'desk.profit'), value: profit === null ? null : signed(profit), tone: profit !== null && profit < 0 ? 'danger' : 'success', testid: 'trade-profit' },
        ]
  return (
    <BillPaper
      side={side}
      fleet={fleet}
      portId={portId}
      city={city}
      good={{ good_id: good.good_id, code: good.code, name: good.name, category: good.category, rarity: good.rarity, class: good.class, price: side === 'buy' ? good.buy : good.sell }}
      head={head}
      wide={wide}
      flip={flip}
      modes={modes}
      warn={side === 'buy' && noGain}
      hold={{ after: Math.max(0, used + (side === 'buy' ? chosen : -chosen) * bulk), total }}
      figures={figures}
      refusal={act.refusal}
      units={
        ceiling > 0 ? (
          <Stepper
            value={chosen}
            onChange={setQty}
            max={side === 'buy' ? Math.max(ceiling, Math.floor(good.stock)) : aboard}
            cap={ceiling}
            min={1}
            step={1}
            lot={lot}
            most={side === 'sell' ? 'all' : 'max'}
            why={side === 'buy' ? whyOf(t, boundWhy(capacity.bound?.binding)) : undefined}
            remember={side === 'buy' ? BUY_COUNT : undefined}
            label={t('ui.unitsOf', { good: good.name })}
            unit={t('desk.unitWord', { count: chosen })}
            data-testid="trade-tray-qty"
          />
        ) : (
          <Row
            label={t('desk.units')}
            tone="muted"
            value={side === 'sell' ? t('desk.holdEmpty') : capacity.loading ? t('ui.checkingMax') : capacity.bound?.binding === HOLD_BOUND ? t('desk.holdFull') : t('ui.maxUnknown')}
            hairline={false}
            data-testid="trade-units-none"
          />
        )
      }
      deal={chosen > 0 ? <BargainPress key={`${good.code}:${side}`} fleet={fleet.id} goodId={good.good_id} code={good.code} side={side} /> : undefined}
      button={
        <Brass
          act={side}
          label={t(side === 'buy' ? 'desk.buy' : 'desk.sell')}
          disabled={!live}
          waiting={waiting}
          busy={act.sending}
          onClick={() => {
            sent.current = { units: chosen, total: act.total ?? (act.preview?.qty === chosen ? act.preview.total : null) }
            act.send()
          }}
        />
      }
      more={
        side === 'sell' && chosen > 0 ? (
          <SaleLines
            boughtEach={sale?.basis ?? null}
            cost={sale?.cost ?? null}
            sellEach={sale?.avg_price ?? null}
            tax={sale?.tax ?? null}
            taxOf={sale?.profit ?? null}
            wages={sale?.wages ?? null}
            dockFee={sale?.dock_fee ?? null}
            profit={sale?.trip_net ?? null}
            dim={act.previewLoading}
          />
        ) : null
      }
    />
  )
}

/** NOT A TRADE WHERE SHE LIES: the trip — Buy & sell (bought here, sold there), Sail & buy, Sail & sell — one press. */
function TripAct({
  side,
  fleet,
  portId,
  city,
  good,
  market,
  sellAt,
  most = null,
  noGain = false,
  choices = null,
  onChoose,
  trip,
  head = false,
  wide = false,
  flip,
  modes,
  onDone,
}: BillProps & { portId: string; sellAt: string | null }) {
  const t = useT()
  const plan = useDeskPlan((s) => s.plan)
  const set = useDeskPlan((s) => s.set)
  const b = trip.board
  const aboard = fleetCargoByCode(fleet)[good.code] ?? 0
  // the plan for THIS good and THIS city (useTripPlan opens it); until it stands, the bill waits for it
  const mine =
    plan && plan.good === good.code && (side === 'buy' ? plan.buyAt === city && plan.sellAt === sellAt : plan.sellAt === city && plan.buyAt === null) ? plan : null
  const sells = side === 'sell' || sellAt !== null
  // THE MOST SHE CAN TAKE: the served count of this trip (`most`: a trip bought where she lies), else the board sized by her free hold
  // (asked for no units); kept while units are asked. NEVER THE COUNT IN HAND (owner row 406, Leg 0): a trip opens on its served count,
  // and with no ceiling of its own the stepper took that count for its ceiling, so once 5 was typed "+" and Max were dead at 5.
  const capNow = b && (b.qty.basis === 'capacity' || b.qty.basis === 'step') ? b.qty.units : null
  const servedCap = most?.units ?? capNow
  const [cap, setCap] = useState<number | null>(null)
  if (servedCap !== null && servedCap !== cap) setCap(servedCap)
  // the plan for this bill is opened by useTripPlan's effect (a render or two), then its board is read: the button waits for that first answer
  const waiting = useFirstAnswer(!mine || trip.loading)
  const go = useTripGo({
    fleet,
    plan: mine ?? { good: good.code, buyAt: null, sellAt: null, units: null, max: null, min: null },
    board: mine ? b : null,
    units: trip.units,
    onQueued: () => onDone({ side, units: side === 'buy' ? (mine?.units ?? cap ?? 0) : aboard, good: good.name, total, sailTo: sellAt ?? city, profit }),
    onRefused: (_r, kept) => onDone({ side, units: 0, good: good.name, total: null, sailTo: sellAt ?? city, refused: { kept } }),
  })
  // THE FIRST COUNT (`firstBuy`), written into the plan once the board has sized her hold, so Go buys exactly the units the board priced
  const step = useWorld((st) => st.snapshot?.config.trade_step_tuns ?? 1)
  const lot = Math.max(1, Math.round(step))
  const ducats = useWorld((st) => st.ducats)
  // HER LAST CHOICE SIZES THE BUY (owner row 406, Leg 0: the count went back to Max after every buy): once when the bill opens, and again
  // each time the most she can take moves (a buy just landed). With no choice made yet a trip keeps its served count, and a plan opened
  // for no units takes the first count of 2026-11-22 (`firstBuy`).
  const remembered = useRememberedQuantity(side === 'buy' ? BUY_COUNT : null, 1, cap ?? 0)
  const planned = mine !== null
  const plannedUnits = mine?.units ?? null
  const sizedFor = useRef<number | null>(null)
  useEffect(() => {
    if (side !== 'buy' || !planned || cap === null || cap <= 0 || sizedFor.current === cap) return
    sizedFor.current = cap
    const n = remembered ?? (plannedUnits === null ? firstBuy(cap, ducats, good.price) : null)
    if (n !== null && n !== plannedUnits) set({ units: n })
  }, [side, planned, plannedUnits, cap, remembered, ducats, good.price, set])

  const units = side === 'buy' ? (mine?.units ?? cap) : aboard
  // with no served ceiling (a sale she chose herself), the largest count this bill has held: a count typed down can be raised again
  const [seen, setSeen] = useState(0)
  if (units !== null && units > seen) setSeen(units)
  const total = side === 'buy' ? (go.buyRow && b?.qty.basis !== 'on_board' ? -go.buyRow.cost : null) : (go.sellRow?.proceeds ?? null)
  const profit = sells ? (go.sellRow?.profit ?? null) : null
  const label = go.stop ?? t(sellAt !== null ? 'desk.buySell' : side === 'buy' ? 'desk.sailBuy' : 'desk.sailSell')
  const unfit = sailFix(fleet)

  // A TRIP FROM WHERE SHE LIES has a second press: buy here only, the same units (useTrade → cmd.issue, the docked act's door)
  const here = side === 'buy' && sellAt !== null && cargoPort(fleet) === city && market !== null
  const sentHere = useRef<number | null>(null)
  const quay = useTrade(fleet, 'buy', here ? market : null, units ?? null, () =>
    onDone({ side: 'buy', units: units ?? 0, good: good.name, total: sentHere.current, sailTo: null }),
  )

  // WHY THE COUNT STOPS THERE: her coin (served), what her quay's own ceiling says when it is the tighter one, else her hold beside the
  // trip's supplies; a buy she sails to is sized by her free hold
  const quayBound = here ? quay.capacity.bound : null
  const capWhy: TKey | null =
    side !== 'buy' || cap === null ? null : most?.purse ? 'ui.capPurse' : quayBound && quayBound.max <= cap ? boundWhy(quayBound.binding) : here ? 'ui.capTrip' : 'ui.capHold'

  const bulk = useBulk(good.code)
  const used = fleetHoldUsed(fleet)
  const hold = fleetHoldTotal(fleet)
  // the chart's line: the plan's legs, harbour to harbour ([lat, lon] pairs)
  const course = useMemo(() => trip.legs.flatMap((l) => l.path.map(([lat, lon]) => ({ lat, lon }))), [trip.legs])
  const figures: BillFigure[] = [
    side === 'buy'
      ? ({ key: 'cost', label: t('desk.cost'), value: mine && total !== null ? money(-total) : null, testid: 'good-detail-total' } as BillFigure)
      : paidPerTun(fleet, good.code) === 0
        ? null   // goods that cost her nothing were not bought: no "Bought 0" (owner row 399)
        : { key: 'bought', label: t('trade.bought'), value: go.sellRow?.cost == null ? null : money(go.sellRow.cost), testid: 'sale-pair-bought' },
    ...(sells
      ? [
          { key: 'sells', label: t('desk.sells'), value: go.sellRow?.proceeds == null ? null : money(go.sellRow.proceeds), testid: 'sale-pair-sells' },
          { key: 'profit', label: t(profit !== null && profit < 0 ? 'ui.loss' : 'desk.profit'), value: profit === null ? null : signed(profit), tone: (profit !== null && profit < 0 ? 'danger' : 'success') as BillFigure['tone'], testid: 'trade-profit' },
        ]
      : [
          {
            key: 'supplies',
            label: t('desk.supplies'),
            value: go.supplies ? signed(-go.supplies.cost) : null,
            tone: (go.supplies && !go.supplies.fits ? 'danger' : 'ink') as BillFigure['tone'],
            testid: 'plan-supplies',
          },
        ]),
    { key: 'time', label: t('desk.time'), value: go.days !== null ? realTime(go.days) : null, testid: 'plan-days' },
  ].filter((f): f is BillFigure => f !== null)
  // AT SEA NOTHING IS SOLD (owner row 401, 2026-12-07: "if it is carried on ship, it shouldn't have ability to sell, since it is outside
  // city"): a fleet that lies in no port (under sail, at anchor) has no Sell press, here or by a trip; the bill still says where it would
  // sell and what it would leave. In a port she sells there, or sails to the city in hand and sells (the trip).
  const atSea = side === 'sell' && cargoPort(fleet) === null
  return (
    <BillPaper
      side={side}
      fleet={fleet}
      portId={portId}
      city={city}
      good={good}
      head={head}
      wide={wide}
      flip={flip}
      modes={modes}
      warn={side === 'buy' && noGain}
      sellAt={sellAt}
      course={course}
      legs={trip.legs.length}
      choices={side === 'buy' && sellAt !== null ? choices : null}
      onChoose={onChoose}
      hold={units !== null ? { after: Math.max(0, used + (side === 'buy' ? units : -units) * bulk), total: hold } : null}
      figures={figures}
      refusal={go.refusal ?? quay.act.refusal}
      units={
        units !== null && units > 0 ? (
          <Stepper
            value={units}
            onChange={(n) => (side === 'buy' ? set({ units: n }) : undefined)}
            max={side === 'buy' ? (cap ?? Math.max(seen, units)) : aboard}
            min={side === 'buy' ? 1 : aboard}
            step={1}
            lot={side === 'buy' ? lot : undefined}
            most={side === 'sell' ? 'all' : 'max'}
            why={side === 'buy' ? whyOf(t, capWhy) : undefined}
            remember={side === 'buy' ? BUY_COUNT : undefined}
            label={t('ui.unitsOf', { good: good.name })}
            unit={t('desk.unitWord', { count: units })}
            data-testid="trade-tray-qty"
          />
        ) : (
          <Row label={t('desk.units')} tone="muted" value={side === 'sell' ? t('desk.holdEmpty') : trip.loading ? '…' : t('desk.unitsAll')} hairline={false} data-testid="trade-units-none" />
        )
      }
      button={
        atSea ? (
          <Note tone="neutral" data-testid="trade-sell-in-port">
            {t('trade.sellInPort')}
          </Note>
        ) : (
        <>
          {go.noCourse && (
            <Note tone="danger" data-testid="trade-no-water">
              {t('desk.noWater', { port: portNameOf(useWorld.getState().portByCode, go.noCourse) })}
            </Note>
          )}
          {mine && !go.refusal && go.why && (
            <Note tone="warning" data-testid="trade-why">
              {go.why}
            </Note>
          )}
          {unfit ? (
            // SHE CANNOT SAIL (owner row 402, 2026-12-07 play test: seven Buy & sells bought and did not sail): the reason and its one press
            // stand where the trip's press was (domain/fleet `sailFix`, live/FixButton.tsx: the Inn's hire or the yard's repair at the
            // server's price). Mended, the world is read back and the trip's press returns.
            <div className="flex min-w-0 flex-col gap-2" data-testid="trade-cant-sail" data-code={unfit.code}>
              <Note tone="danger" code={unfit.code} figures={unfit.code === 'E_CREW_SHORT' ? { have: unfit.have, need: unfit.need, unit: 'crew' } : undefined} data-testid="trade-cant-sail-why">
                {unfit.code === 'E_CREW_SHORT' ? t('desk.cantSailCrew', { have: formatInt(unfit.have), need: formatInt(unfit.need) }) : t('codes.E_FLAGSHIP_DISABLED')}
              </Note>
              <WorkerFixButton fix={unfit.fix} worker={fleet.id} className="w-full" />
            </div>
          ) : (
            <Brass act={sellAt !== null ? 'buy-sell' : side === 'buy' ? 'sail-buy' : 'sail-sell'} label={label} disabled={!mine || !go.ready} waiting={waiting} busy={go.pending} onClick={go.go} />
          )}
        </>
        )
      }
      second={
        here ? (
          <Button
            size="lg"
            className="w-full"
            onClick={() => {
              sentHere.current = quay.act.total
              quay.act.send()
            }}
            disabled={!quay.act.ready || quay.act.sending}
            busy={quay.act.sending}
            busyLabel={t('ui.sending')}
            data-testid="trade-act-here"
            data-act="buy"
          >
            {t('desk.buy')}
          </Button>
        ) : undefined
      }
      more={
        <div data-testid="plan-estimate">
          {sells && mine && (
            <SaleLines
              boughtEach={side === 'sell' ? paidPerTun(fleet, good.code) : (go.buyRow?.price_each ?? null)}
              cost={go.sellRow?.cost ?? null}
              sellEach={go.sellRow?.price_each ?? null}
              tax={go.sellRow?.profit_tax ?? null}
              taxOf={go.sellRow && go.sellRow.proceeds !== null && go.sellRow.cost !== null ? go.sellRow.proceeds - go.sellRow.cost : null}
              wages={go.sellRow?.wages ?? null}
              dockFee={go.sellRow ? dockFeeOf(go.sellRow) : null}
              dockNote={go.sellRow?.dues ? taxFactorWords(go.sellRow.dues) : null}
              profit={profit}
            />
          )}
          {sells && <Row label={t('desk.supplies')} value={<Figure value={go.supplies ? formatPriceDelta(-go.supplies.cost) : '—'} tone={go.supplies && !go.supplies.fits ? 'danger' : 'ink'} />} />}
          {go.onCredit > 0 && <Row label={t('desk.onCredit')} value={<Figure value={formatPriceDelta(-go.onCredit)} tone="warning" />} data-testid="plan-on-credit" />}
          {/* 0475: THE SECOND GOOD, ticked; the one press buys and sells both. Only for the units it was served for. */}
          {sellAt !== null && mine?.also && mine.units === mine.also.with && (
            <AlsoLine also={mine.also} onToggle={() => mine.also && set({ also: { ...mine.also, on: !mine.also.on } })} />
          )}
          <div className="mt-2 flex items-center gap-3">
            <Chip on={mine?.insure === true} onClick={() => set({ insure: !mine?.insure })} className="shrink-0 whitespace-nowrap" data-testid="plan-insure">
              {t('desk.insure')}
            </Chip>
          </div>
          {/* 0477: her standing order when raiders close (drawn only while the early sighting is lit) */}
          <IfAttacked fleetId={fleet.id} />
          {/* 0554: her standing answers at sea (a storm, a wreck, a strange sail), with their coin at this plan's stake. Dark: nothing. */}
          {sells && <SeaOrders fleetId={fleet.id} cargo={side === 'buy' && total !== null ? -total : 0} />}
          {fleet.ready_at && !fleet.voyage && <ReadyIn at={fleet.ready_at} />}
          {mine && <PlanVoyage fleet={fleet} board={b} buyRow={go.buyRow} sellRow={go.sellRow} />}
        </div>
      }
    />
  )
}

/** The name the buy bill's count is remembered under (quantityMode.ts): one for the plain buy and the trip, so the choice follows her. */
const BUY_COUNT = 'trade.buy'

/** A ceiling's reason in words, for the quantity control; null: none to say. */
const whyOf = (t: ReturnType<typeof useT>, key: TKey | null): string | null => (key ? t(key) : null)

/** THE FIRST COUNT (2026-11-22, P0; decided by default): the most she can take or what HALF her coin buys at this price, whichever is
 *  smaller, and at least one. Max still asks for all. Coin or price unknown: `most`. */
function firstBuy(most: number, ducats: number | null, price: number | null | undefined): number {
  if (ducats === null || price == null || !(price > 0)) return most
  return Math.max(1, Math.min(most, Math.floor(ducats / 2 / price)))
}

/** 0475: THE SECOND GOOD'S LINE: a tick and the good, its units and the served profit. */
function AlsoLine({ also, onToggle }: { also: NonNullable<PlanDraft['also']>; onToggle: () => void }) {
  const t = useT()
  const goodByCode = useWorld((s) => s.goodByCode)
  const name = properName('good', also.good, goodByCode[also.good]?.name ?? also.good)
  return (
    <div className={PLAN_LINE_CLASS} data-testid="plan-also" data-good={also.good} data-units={also.units} data-on={also.on}>
      <Chip on={also.on} onClick={onToggle} className="shrink-0 whitespace-nowrap" data-testid="plan-also-tick">
        {t('desk.alsoLoad')}
      </Chip>
      <span className="text-t-caption text-ink" data-testid="plan-also-good">
        {name} {formatInt(also.units)}
      </span>
      <span className={`ml-auto text-t-caption font-semibold tabular-nums ${also.on ? 'text-success' : 'text-ink-faint'}`} data-testid="plan-also-profit">
        {formatPriceDelta(also.profit)}
      </span>
    </div>
  )
}

/** THE TRIP'S DOCK FEE: the served row's own `dock_fee` (0361); a world before 0361: the destination's fee. */
function dockFeeOf(row: BoardSellRow): number | null {
  return row.dock_fee !== undefined ? row.dock_fee : (row.dues?.fee ?? row.port_fee)
}

/** 0490: THE SALE, LINE BY LINE: Paid each, Sells each, the tax, wages and dock fee (each only when not 0), and Profit with its share
 *  of the cost. Every figure is handed in served. */
function SaleLines({
  boughtEach,
  cost,
  sellEach,
  tax,
  taxOf = null,
  wages,
  dockFee,
  dockNote = null,
  profit,
  dim = false,
}: {
  boughtEach: number | null
  cost: number | null
  sellEach: number | null
  tax: number | null
  /** 0565: the profit the tax is charged on (served), so the line says its share: "Tax 12%". */
  taxOf?: number | null
  wages: number | null
  dockFee: number | null
  dockNote?: string | null
  profit: number | null
  dim?: boolean
}) {
  const t = useT()
  const taxPct = taxShareWords(tax, taxOf)
  const unit = (n: number | null) => <Figure value={n === null ? '—' : formatPriceFigure(n)} />
  const cut = (n: number | null, label: string, testid: string, note: string | null = null) =>
    n !== null && n !== 0 ? <Row label={label} value={<Figure value={note ? `${formatPriceDelta(-n)} · ${note}` : formatPriceDelta(-n)} />} data-testid={testid} /> : null
  return (
    <div className={`pb-1 transition-opacity ${dim ? 'opacity-60' : ''}`} data-testid="sale-lines" data-profit={profit ?? undefined}>
      {/* goods that cost her nothing were not bought: no "Paid each 0" (owner row 399) */}
      {boughtEach !== 0 && <Row label={t('trade.boughtEach')} value={unit(boughtEach)} data-testid="sale-bought" data-each={boughtEach ?? undefined} />}
      <Row label={t('trade.sellsEach')} value={unit(sellEach)} data-testid="sale-sells" data-each={sellEach ?? undefined} />
      {cut(tax, taxPct ? `${t('desk.tax')} ${taxPct}` : t('desk.tax'), 'sale-tax')}
      {cut(wages, t('desk.wages'), 'sale-wages')}
      {cut(dockFee, t('desk.dockFee'), 'sale-dock', dockNote)}
      <Row
        label={t('desk.profit')}
        value={
          <span className="inline-flex items-baseline gap-1.5 tabular-nums">
            <Figure value={profit === null ? '—' : formatPriceDelta(profit)} tone={profit === null ? 'faint' : profit >= 0 ? 'success' : 'danger'} />
            {profit !== null && cost !== null && cost > 0 && (
              <span className={`text-t-caption ${profit >= 0 ? 'text-success' : 'text-danger'}`} data-testid="sale-profit-pct">
                {formatPctDelta(profit / cost)}
              </span>
            )}
          </span>
        }
        hairline={false}
        data-testid="sale-profit"
      />
    </div>
  )
}

/** 0237: "Ready in 0:42" while she is in her port time — a live countdown to the served `ready_at`. */
function ReadyIn({ at: readyAt }: { at: string }) {
  const t = useT()
  const { nowMs } = useShellState()
  const at = instantMs(readyAt)
  if (at === null || at <= nowMs) return null
  return (
    <span className="mt-2 block text-t-caption text-ink-muted" data-testid="trade-ready-in">
      {t('domain.readyIn', { t: formatCountdown(at - nowMs) })}
    </span>
  )
}

