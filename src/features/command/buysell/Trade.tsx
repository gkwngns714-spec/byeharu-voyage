import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Button, GroupHeading, Hint, MarketScene, Note, Skeleton, SortChips, scrollRegionClass, useBackLayer, useWide } from '../../../components/ui'
import { fleetCargoByCode, fleetHoldTotal, fleetHoldUsed, whereabouts } from '../../../domain/fleet'
import { sellsAt, tradeRows, type TradeGoodRow } from '../../../domain/market'
import { useBestSales } from '../../../live/useDesk'
import { usePortMarket } from '../../../live/usePortMarket'
import { portNameOf, useWorld } from '../../../live/worldStore'
import { useNearEvent } from '../../../live/eventReach'
import { useShellState } from '../../../app/shellState'
import type { BestSale, FleetView, SaleAsk } from '../../../lib/rpc'
import { useDeskGood } from '../../../store/deskGood'
import { formatOfTotal, gameTimeOfDayMs } from '../../../lib/format'
import { useT } from '../../../lib/i18n'
import { TradeStrips } from './TradeStrips'
import { TradeMore } from './TradeMore'
import { FleetHead, FleetList } from './TradeFleet'
import { useFleetFold } from './useFleetFold'
import { CityChips } from './CityChips'
import { TradeBoardRow } from './TradeBoardRow'
import { TradeGoodTray } from './TradeGoodTray'
import { GoodTrip } from './GoodTrip'
import { doneWords, type TradeDone } from './tradeDone'
import { BasketSizer, BuyAmount, BuyBar } from './BuyBasket'
import { useBasket } from './useBasket'
import { BillBar, BillCell, FaceTabs, type TradeFace } from './faceParts'
import { SellAmount, SellBar, SellLine } from './SellFace'
import { sheetWords, useSellSheet, type SheetDone } from './useSellSheet'
import { BOARD_SORTS, useBoardOrder } from './useBoardOrder'
import { useShownSell } from './useShownSell'
import { useTradeCity } from './tradeCity'
import { TradeStatus } from './TradeStatus'
import { TradeToast } from '../../../live/TradeToast'
import { useFirstCargo } from '../../../live/useFirstCargo'
import { useLotSales } from '../../../live/useWeek'
import { shown } from '../../../app/launchList'
import { JobsFace, JobsHere } from './JobsFace'
import { useNearPrices, useNearRule } from '../../../live/prices/useNearPrices'
import { usePricesMayBeLit } from '../../../live/pins'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// TRADE: ONE ROW A GOOD, ONE BILL LINE, ONE PRESS (UX plan 2026-12-15, slice B5: docs/design/ux-review-2026-12-15/PLAN.md §7 "Trade")
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// From the top: the market's picture with her fleet on it, the city chips (where she lies first, and chosen), Buy | Sell, the one bill
// line with the one brass press, and the goods, one row each. Under them the week's news of this city.
//
//   BUY   the goods the city sells, the cheap ones first. Add puts a good in the basket; the bill line says the cost, and Buy buys it.
//   SELL  her hold, every good ticked; the bill line says the profit and what she gets, and "Sell all" sells it.
//
// IT OPENS ON SELL WITH CARGO AND ON BUY WITH NONE, at the city she lies in: on a visit, for another fleet, and after every arrival; a
// hold sold empty turns to Buy. A city or good handed over by another screen (HQ, Prices, Find) is opened as asked, once.
//
// A GOOD PRESSED OPENS ITS TRAY OVER THE PAGE (TradeGoodTray.tsx): its count and its Prices. NO PRESS MOVES THE PAGE: the bill line is as high
// empty, full, waiting or refused; a row is as high whatever it says; the tray, her fleets' list and the toast stand over the page.
//
// WHERE SHE CANNOT TRADE (at sea, or another city's board) the prices are to read: no Add, and the bill line says so in the press's
// place. The way there is the Map's one Send.
//
// DESKTOP: the goods at the left; the place (picture, her fleet, the news) at the right, as wide as the tray, which opens over it.
//
// WHAT THE GAME WOULD ANSWER FOR HER (the best sale on a row, the Profit sort, a good's trip, her first cargo's sale) is asked and drawn
// only while the launch list shows `answers`.

const ANSWERS = shown('answers')
/** The third face, Jobs (the city's ship jobs), while the launch list shows it. */
const JOBS = shown('shipJobs')
/** No rows: one list for every render, so a sheet with nothing to show is not handed a new one each time. */
const NO_ROWS: readonly TradeGoodRow[] = []
const NO_ASKS: readonly SaleAsk[] = []
const NO_IDS: readonly string[] = []

// THE PRESSES ON THE GOOD AND THE CITY IN HAND. A face or a city pressed lets the good go: it belongs to where it was pressed.
const setFace = (f: TradeFace) => useDeskGood.setState((s) => (s.side === f && !s.jobs ? s : { side: f, jobs: false, code: null }))
const openJobs = () => useDeskGood.setState({ jobs: true, code: null })
const pressCity = (code: string) => useDeskGood.setState((s) => (s.focus === code ? s : { focus: code, code: null }))
const pressPlace = (code: string, good: string, side: TradeFace) => useDeskGood.setState({ focus: code, code: good, side })
const letGo = () => useDeskGood.setState({ code: null })

export function Trade({ fleets, fleet, onFleet }: { fleets: readonly FleetView[]; fleet: FleetView; onFleet: (id: string) => void }) {
  const t = useT()
  const wide = useWide()
  const portByCode = useWorld((s) => s.portByCode)
  const goodByCode = useWorld((s) => s.goodByCode)
  const picked = useDeskGood((s) => s.code)
  const side = useDeskGood((s) => s.side)
  const jobsOpen = useDeskGood((s) => s.jobs) && JOBS
  const asked = useDeskGood((s) => s.asked)
  const { home, city, here, docked } = useTradeCity(fleet)
  const aboard = useMemo(() => fleetCargoByCode(fleet), [fleet])
  const laden = Object.values(aboard).some((n) => n > 0)

  // THE FACE IT OPENS ON, at her own city: on a visit, for another fleet, on an arrival. What another screen handed over is taken once.
  // (Leaving port is none of these: the page stays as it is.)
  const lay = useRef<{ fleet: string; docked: string | null } | null>(null)
  useLayoutEffect(() => {
    const was = lay.current
    lay.current = { fleet: fleet.id, docked }
    if (asked) {
      useDeskGood.setState({ asked: false })
      return
    }
    if (was !== null && was.fleet === fleet.id && (docked === null || docked === was.docked)) return
    useDeskGood.setState({ focus: null, code: null, side: laden ? 'sell' : 'buy', jobs: false })
  }, [fleet.id, docked, asked, laden])

  const cityPort = city ? (portByCode[city] ?? null) : null
  const quay = usePortMarket(cityPort?.id ?? null)
  const nearEvent = useNearEvent(home, fleet.speed_kn)
  // THE BEST SALES (0348), an answer: one read for the market, per city in hand, at the market's edge
  const best = useBestSales(ANSWERS ? fleet.id : null, fleet.version, ANSWERS ? (cityPort?.id ?? null) : null)
  const sales = useMemo<ReadonlyMap<string, BestSale> | null>(
    () => (best.view && best.view.port === city ? new Map(best.view.goods.map((g) => [g.good, g])) : null),
    [best.view, city],
  )
  const listed = useMemo(() => tradeRows(quay.market?.goods ?? [], aboard, goodByCode), [quay.market, aboard, goodByCode])
  const board = useBoardOrder(`${fleet.id}:${city ?? ''}`, listed, sales)
  const holdRows = useMemo(() => listed.filter((r) => r.units > 0), [listed])
  // (with Jobs open neither sheet is: no bill is asked for a face that is not drawn)
  const sellHere = !jobsOpen && side === 'sell' && here
  const buyHere = !jobsOpen && side === 'buy' && here
  const rows = side === 'buy' ? board.rows : holdRows
  // the city's port id when she does not lie there: what a carried good it does not list would fetch (useShownSell)
  const bidAt = here ? null : (cityPort?.id ?? null)

  // ── THE GOOD IN HAND: its tray. One step back, whatever closes it. ──
  const row = picked ? (rows.find((r) => r.code === picked) ?? null) : null
  const back = useBackLayer(letGo, row !== null)
  const pressGood = (r: TradeGoodRow) => (picked === r.code ? back() : useDeskGood.setState({ code: r.code }))
  const rowSell = useShownSell(row, bidAt)
  // HER HOLD AT A CITY SHE DOES NOT LIE IN (Sell): what all she carries of each good would sell for there, the server's figure
  // (world.sale_totals, 0589: only for a city whose prices she may see). Where she lies the Sell bill's own dry run says it.
  const lotAsks = useMemo<readonly SaleAsk[]>(
    () => (side === 'sell' && !here && city ? holdRows.slice(0, 24).map((r) => ({ port: city, good: r.code, units: r.units })) : NO_ASKS),
    [side, here, city, holdRows],
  )
  const lotSales = useLotSales(fleet.id, lotAsks, fleet.version)
  const lotOf = (code: string) => lotSales?.find((s) => s.good === code && s.total !== null)
  const rowPrice = side === 'buy' ? (row?.buy ?? null) : rowSell
  // WHERE EACH GOOD SHE CAN BUY HERE SELLS (domain/market/nearPrice.ts): one line under the row. Asked only on the
  // Buy face of the city she lies in, the goods one after another, never on the beat (live/prices/useNearPrices.ts).
  const buyIds = useMemo(() => (buyHere ? board.rows.flatMap((r) => (r.buy !== null && r.goodId ? [r.goodId] : [])) : NO_IDS), [buyHere, board.rows])
  const nearRows = useNearPrices(buyHere ? fleet : null, city, buyIds)
  const nearRule = useNearRule()
  const nearLit = usePricesMayBeLit()
  const nearOf = (r: TradeGoodRow) => (!buyHere || !nearLit || !r.goodId || r.buy === null ? undefined : nearRows === null ? null : (sellsAt(nearRows.get(r.goodId) ?? [], city, nearRule) ?? 'none'))

  // HER FIRST CARGO (0569, live/useFirstCargo.ts), an answer: Trade opens ONCE on its sale at the city the server chose with it
  const { want: firstWant, opened: firstOpened } = useFirstCargo(ANSWERS ? fleet.id : null)
  useEffect(() => {
    if (!firstWant || !here || !city || !best.view || best.view.port !== city) return
    const sale = best.view.goods.find((g) => g.good === firstWant.good && g.basis === 'on_board')
    firstOpened(firstWant.key)
    if (!(aboard[firstWant.good] > 0) || !sale || !sale.pays || sale.port === null) return
    pressPlace(firstWant.sellAt ?? sale.port, sale.good, 'sell')
  }, [firstWant, firstOpened, here, city, best.view, aboard])

  // ── THE TOAST, and what follows a trade ──
  const [toast, setToast] = useState<string | null>(null)
  const clearToast = useCallback((was: string) => setToast((now) => (now === was ? null : now)), [])
  /** A job's delivery, or its refusal, in the one toast (JobsFace.tsx). */
  const said = (words: string) => words !== '' && setToast(words)
  // AFTER A SALE she stays on Sell while cargo is left, and is turned to Buy once the hold is empty. The press's answer comes before the
  // world is read back, so the turn waits for the read that shows her fleet after the sale (its version has moved).
  const soldFrom = useRef<number | null>(null)
  const [sold, setSold] = useState(0)
  useEffect(() => {
    if (soldFrom.current === null || fleet.version === soldFrom.current) return
    soldFrom.current = null
    if (side === 'sell' && here && !laden) setFace('buy')
  }, [sold, fleet.version, side, here, laden])
  const sheetDone = (d: SheetDone) => {
    setToast(sheetWords(t, d))
    if (d.side === 'sell' && d.lines.length > 0) {
      soldFrom.current = d.from
      setSold((n) => n + 1)
    }
  }
  // a trip sent: she has left, and its good's tray goes with her, unless another good has been opened since
  const tripDone = (d: TradeDone, good: string) => {
    setToast(doneWords(t, d, (c) => portNameOf(portByCode, c)))
    if (d.sailTo !== null && !d.refused && useDeskGood.getState().code === good) back()
  }

  // THE TWO SHEETS, where she lies. Each asks its dry run only while its face is open. `stamp`: what the market last read as, so a price
  // step asks the bill again (useTradeEach.ts); the prices' sum is enough to tell.
  const stamp = useMemo(() => String((quay.market?.goods ?? []).reduce((n, g) => n + g.mid, 0)), [quay.market])
  const basket = useBasket(fleet, here ? city : null, buyHere, stamp, sheetDone)
  const sheet = useSellSheet(fleet, here ? holdRows : NO_ROWS, sellHere, stamp, sheetDone)

  // ── THE PICTURE, HER FLEET ON IT ──
  const { nowMs } = useShellState()
  const scene = (
    <MarketScene
      hour={Math.floor(gameTimeOfDayMs(nowMs) / 3_600_000)}
      fleet={here ? { name: fleet.name, ships: fleet.ships, state: stateOf(fleet) } : undefined}
      tall={wide}
      label={t('desk.marketOf', { city: city ? portNameOf(portByCode, city) : '' })}
      className={wide ? 'rounded-plate ring-1 ring-edge' : ''}
      data-testid="trade-scene"
    >
      {wide && <b className="absolute top-3 left-4 font-name text-t-hero font-bold text-ink [text-shadow:0_2px_6px_rgb(0_0_0/0.7)]">{t('desk.market')}</b>}
    </MarketScene>
  )
  const fold = useFleetFold()
  const many = fleets.length > 1
  const head = <FleetHead fleet={fleet} state={stateOf(fleet)} many={many} open={fold.open} onPress={fold.press} wide={wide} />
  // her fleets open OVER the page, under the fleet in hand: nothing moves for them
  const fleetList = many && fold.open && (
    <div className={`absolute top-full z-30 rounded-sheet border border-plate-edge bg-surface p-2 shadow-sheet ${wide ? 'inset-x-0' : 'inset-x-3'}`}>
      <FleetList fleets={fleets} fleet={fleet} stateOf={stateOf} onChoose={(id) => fold.choose(() => onFleet(id))} />
    </div>
  )

  // ── THE BILL LINE: one height in every state ──
  const bill = !here ? (
    <BillBar label={t(side === 'buy' ? 'desk.buy' : 'desk.sell')} word={t(docked === null ? 'desk.atSea' : 'desk.pricesOnly')} data-testid="trade-no-bill">
      <BillCell label={t('desk.holdRoom')} value={formatOfTotal(fleetHoldUsed(fleet), fleetHoldTotal(fleet))} />
    </BillBar>
  ) : side === 'buy' ? (
    <BuyBar fleet={fleet} basket={basket} />
  ) : laden ? (
    <SellBar fleet={fleet} sheet={sheet} />
  ) : (
    // nothing aboard: no paper and no dead press, and the line keeps its place
    <NoCargo onBuy={() => setFace('buy')} />
  )

  // ── THE GOODS ──
  // the Buy face's groups: her pinned goods, the good buys, the rest (after her pins alone, the rest under no word)
  const cut = board.pinned + board.good
  const groups: { key: string; word: string | null; rows: readonly TradeGoodRow[] }[] =
    side === 'buy' && cut > 0
      ? [
          { key: 'pinned', word: t('prices.pinned'), rows: rows.slice(0, board.pinned) },
          { key: 'good', word: t('desk.goodBuys'), rows: rows.slice(board.pinned, cut) },
          { key: 'other', word: board.good > 0 ? t('desk.otherGoods') : null, rows: rows.slice(cut) },
        ].filter((g) => g.rows.length > 0)
      : [{ key: 'all', word: null, rows }]
  const goods = !city ? (
    <Note tone="neutral">{t('desk.pickCity')}</Note>
  ) : quay.market === undefined || (ANSWERS && sales === null && best.loading) ? (
    quay.refusal ? (
      <Note tone="danger">{quay.refusal.sentence}</Note>
    ) : (
      <div className="flex flex-col gap-2">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-13 w-full" />
        ))}
      </div>
    )
  ) : side === 'buy' && rows.length === 0 ? (
    <Note tone="neutral" data-testid="trade-board-empty">
      {t('desk.noBuy')}
    </Note>
  ) : rows.length === 0 ? (
    !here && <NoCargo onBuy={() => setFace('buy')} />
  ) : (
    <div className="flex min-w-0 flex-col" data-testid="trade-goods">
      {groups.map((g) => (
        <Fragment key={g.key}>
          {g.word && <GroupHeading className="mt-2 mb-0! first:mt-0">{g.word}</GroupHeading>}
          {/* two to a line where the column has the room for both */}
          <div className="grid min-w-0 grid-cols-1 gap-x-6 xl:grid-cols-2">
            {g.rows.map((r) =>
              sellHere ? (
                <SellLine key={r.code} fleet={fleet} r={r} sheet={sheet} open={picked === r.code} onOpen={() => pressGood(r)} onPrices={pressPlace} />
              ) : (
                <TradeBoardRow
                  key={r.code}
                  r={r}
                  side={side}
                  pinned={board.pinnedCodes.has(r.code)}
                  sale={sales?.get(r.code)}
                  lot={lotOf(r.code)}
                  bidAt={bidAt}
                  open={picked === r.code}
                  onPress={() => pressGood(r)}
                  basket={buyHere ? basket : null}
                  fleet={fleet.id}
                  near={nearOf(r)}
                  onPrices={pressPlace}
                />
              ),
            )}
          </div>
        </Fragment>
      ))}
    </div>
  )
  // the Buy face's other orders, while the answers are shown (useBoardOrder.ts)
  const sorts = ANSWERS && side === 'buy' && (
    <SortChips
      data-testid="trade-sort"
      tight
      label={t('ui.sort')}
      options={BOARD_SORTS.map((id) => ({ id, label: t(id === 'pay' ? 'ui.sortProfit' : id === 'cheap' ? 'ui.sortCheap' : 'ui.sortName') }))}
      value={board.sort}
      onChange={board.setSort}
    />
  )
  const [moreOpen, setMoreOpen] = useState(false)
  const foot = (
    <TradeStrips
      open={moreOpen}
      onToggle={() => setMoreOpen((o) => !o)}
      city={city}
      onCity={pressCity}
      near={nearEvent}
      orders={fleet.queue.length}
      more={<TradeMore fleet={fleet} wide={wide} />}
    />
  )
  const staged = basket.goods.map((c) => listed.find((r) => r.code === c)).filter((r): r is TradeGoodRow => r !== undefined)
  const desk = (
    <section className="flex min-w-0 flex-col gap-2" data-testid="trade-board" data-city={city ?? ''} data-docked={here ? 'true' : 'false'} data-face={side}>
      <CityChips fleet={fleet.id} home={home} city={city} wide={wide} onCity={pressCity} />
      <FaceTabs face={side} onFace={setFace} jobs={JOBS ? { open: jobsOpen, onOpen: openJobs } : undefined} />
      {jobsOpen ? (
        <JobsFace fleet={fleet} city={city} portId={cityPort?.id ?? null} here={here} aboard={aboard} onSaid={said} />
      ) : (
        <>
          {bill}
          {/* where she lies with a job's good on board: the job and its one press stand over her hold */}
          {JOBS && sellHere && laden && city && cityPort && <JobsHere fleet={fleet} city={city} portId={cityPort.id} aboard={aboard} onSaid={said} />}
          {sorts}
          {goods}
          {buyHere && staged.map((r) => <BasketSizer key={r.code} fleet={fleet} r={r} basket={basket} />)}
        </>
      )}
    </section>
  )
  const amount =
    row === null ? null : buyHere && row.buy !== null ? (
      <BuyAmount key={row.code} fleet={fleet} r={row} basket={basket} />
    ) : sellHere ? (
      <SellAmount key={row.code} fleet={fleet} r={row} sheet={sheet} />
    ) : null
  const trip = ANSWERS && row && city && !sellHere && rowPrice != null && (
    <GoodTrip
      key={`${city}:${side}:${row.code}`}
      fleet={fleet}
      city={city}
      here={here}
      side={side}
      row={row}
      price={rowPrice}
      sale={sales?.get(row.code)}
      onDone={(d) => tripDone(d, row.code)}
    />
  )
  // what stands over the page
  const over = (
    <>
      <TradeToast text={toast} onGone={clearToast} />
      {row && <TradeGoodTray fleet={fleet} r={row} side={side} price={rowPrice} lot={lotOf(row.code)} amount={amount} trip={trip} onPrices={pressPlace} onClose={back} />}
    </>
  )

  if (wide) {
    return (
      <div className={`${scrollRegionClass} pt-4 pb-4`} data-testid="desk-trade">
        <div className="grid grid-cols-[minmax(0,1fr)_var(--page-side)] items-start gap-6" data-testid="trade-desk">
          {desk}
          <section className="flex min-w-0 flex-col gap-3" data-testid="desk-pane-list">
            {scene}
            <div className="relative flex min-w-0 flex-col" data-testid="trade-ship-head">
              {head}
              {fleetList}
              <TradeStatus fleet={fleet} compact fill />
            </div>
            {foot}
          </section>
        </div>
        {over}
      </div>
    )
  }
  return (
    <div className={`${scrollRegionClass} px-0!`} data-testid="desk-trade">
      {/* THE PICTURE, A SHORT BAND on a phone: its foot (the quay, her ships) shows, the sky is cut. The band is as high as her fleet's
          chip needs (64 px for a name of one line; a long name is printed whole, and the band grows for it, never over the top bar). */}
      <div className="relative">
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute inset-x-0 bottom-0">{scene}</div>
        </div>
        <div className="relative flex min-h-16 items-end justify-between gap-2 px-3 py-2">
          <div className={`flex min-w-0 ${docked === null ? 'max-w-[55%]' : ''}`}>{head}</div>
          {/* under way: where she is bound, on the picture, so it takes no room from the page */}
          {docked === null && (
            <div className="flex min-h-11 max-w-[45%] items-center rounded-plate bg-night-deep/90 px-2" data-testid="trade-ship-head">
              <TradeStatus fleet={fleet} compact />
            </div>
          )}
        </div>
        {fleetList}
      </div>
      <div className="flex min-w-0 flex-col gap-2 px-gutter pt-2 pb-4">
        {desk}
        {foot}
      </div>
      {over}
    </div>
  )
}

/** Nothing aboard, in the bill line's own height: one line, and the one press that leads somewhere (the play-test of 2026-12-28: the
 *  Sell face said only "No cargo"). Buy is where this city's goods are, each with its Prices. */
function NoCargo({ onBuy }: { onBuy: () => void }) {
  const t = useT()
  return (
    <div className="flex h-14 min-w-0 items-center justify-between gap-3">
      <Hint data-testid="sell-empty">{t('desk.holdEmptySee')}</Hint>
      <Button size="sm" className="shrink-0" onClick={onBuy} data-testid="sell-empty-buy">
        {t('desk.buy')}
      </Button>
    </div>
  )
}

/** Her state as the port draws it: Idle (in port, nothing to do), Loading (orders waiting), At sea. */
function stateOf(f: FleetView): 'idle' | 'loading' | 'sea' {
  if (whereabouts(f).kind === 'sailing') return 'sea'
  return f.queue.length > 0 ? 'loading' : 'idle'
}
