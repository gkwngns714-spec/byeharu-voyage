import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { DetailPage, Icon, SummaryRow, useWide } from '../../../components/ui'
import { fleetCargoByCode, fleetHoldTotal, fleetHoldUsed } from '../../../domain/fleet'
import { useBestSales, usePriceWhy } from '../../../live/useDesk'
import { usePortMarket } from '../../../live/usePortMarket'
import { portNameOf, useWorld } from '../../../live/worldStore'
import type { BestSale, FleetView } from '../../../lib/rpc'
import { useDeskGood } from '../../../store/deskGood'
import { useDeskHandoff } from '../../../store/deskHandoff'
import { useDeskView } from '../deskView'
import { formatInt, formatOfTotal } from '../../../lib/format'
import { useT } from '../../../lib/i18n'
import type { DeskLayout } from '../DeskFrame'
import { Queue } from '../Queue'
import { RouteFold } from '../RouteFold'
import { InsuredVoyages } from '../plans/InsuredVoyages'
import type { PlanDraft } from '../../../domain/plan'
import { useDeskPlan } from '../plans/planDraft'
import { TradeMap, type OrderPick } from '../plans/TradeMap'
import { useTripBoard } from '../plans/useTripBoard'
import { CargoBest } from './CargoBest'
import { CityPrices } from './CityPrices'
import { ShipInfo } from './ShipInfo'
import { CityChips, TradeBoard } from './TradeBoard'
import { FromHere } from './FromHere'
import { tradeRows, type TradeGoodRow } from '../../../domain/market'
import { TradePanel } from './TradePanel'
import { saleChoices } from './saleChoice'
import { doneWords, type TradeDone } from './tradeDone'
import { useTradeCity } from './tradeCity'
import { TradeStatus } from './TradeStatus'
import { TradeToast } from './TradeToast'
import { WorldEventsLine } from '../../../live/WorldEventLine'
import { useNearEvent } from '../../../live/eventReach'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// TRADE — ONE SCREEN, BOTH SIDES, AND THE SMALL MAP AT THE BOTTOM (owner 2026-10-30)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// *"the map on command - buy and sell - is quiet the bad feeling. i am thinking of removing the map, just have
// combined buy and sell tab with trade goods when docked, choosing a fleet."* → *"make the map small, and show at
// bottom, foldable."*
//
// The Buy and Sell faces (BuySell.tsx, row 218) were two faces over ONE city — picked on a mini-map at the top — and
// the map did the city-picking. They are ONE face now. Its goods stand in ONE list (TradeBoard.tsx): every row carries
// BOTH prices — the city's ask (Buy) and its bid (Sell) side by side — and the panel (TradePanel.tsx) opens on
// whichever button is pressed: Buy / Sell where she lies, Sail & buy / Sail & sell anywhere else (owner row 229/231).
//
//   CHIPS      a short strip of harbours nearest her — a city pressed on it (or on the map) is the city in hand.
//   BOARD      that city's goods as cards: both prices, ▲▼ on the day, the day's line, her units aboard, and a Buy
//              and a Sell button on each (dead where there is no such side).
//   CARGO      her cargo, and the best places to sell it (CargoBest.tsx, owner row 231).
//   MAP        the small map (plans/TradeMap.tsx) at the BOTTOM, FOLDABLE: a thin toggle; expanded, the map and the
//              pressed order's estimate. The fold changes only the map's own height — the board above never moves.
//   PANEL      a button pressed opens THE trade panel (TradePanel.tsx): the chart, the units, the money, ONE button.
//   ORDERS     the standing route, the queue, the insured voyages, and the ship under them.
//
// A city pressed MOVES the map to it (row 231); an order pressed draws its route and estimate on it (row 217).
//
// THE BEST SALE (0348, owner row 307): each card names the good's best sale from the city in hand (world.best_sales, ONE
// read here for the whole board). Pressed: a good aboard opens Sail & sell at that city (as a cargo row does); a good
// not aboard opens THE TRIP — bought here (the city in hand), sold there — at the units the figure was priced for, in the
// same panel, even where she lies: its first profit is the card's, from the same served row.

export function Trade({ fleet, layout }: { fleet: FleetView; layout: DeskLayout }) {
  const t = useT()
  const wide = useWide()
  const cancel = useWorld((s) => s.cancel)
  const clearQueue = useWorld((s) => s.clear)
  const portByCode = useWorld((s) => s.portByCode)
  const goodByCode = useWorld((s) => s.goodByCode)
  const picked = useDeskGood((s) => s.code)
  const pickGood = useDeskGood((s) => s.pick)
  const setFocus = useDeskGood((s) => s.setFocus)
  const plan = useDeskPlan((s) => s.plan)
  const openPlan = useDeskPlan((s) => s.open)

  // The city in hand (tradeCity.ts: the one reading; the line that says where she is reads the same)
  const { home, city, here, docked } = useTradeCity(fleet)
  // AN ARRIVAL HANDS THE BOARD BACK TO WHERE SHE LIES (2026-11-23, third play-test finding 27): a Cadiz chip pressed at Gibraltar stayed
  // the city in hand after she sailed to Lisbon, "In port Lisbon" over Cadiz's board. When this fleet comes into a harbour (a new
  // `docked`), a city pressed elsewhere is let go; one she has just arrived at is the same city and stays.
  const focus = useDeskGood((s) => s.focus)
  const lay = useRef<{ fleet: string; docked: string | null }>({ fleet: fleet.id, docked })
  useEffect(() => {
    const was = lay.current
    lay.current = { fleet: fleet.id, docked }
    if (was.fleet !== fleet.id || docked === null || docked === was.docked) return
    if (focus !== null && focus !== docked) setFocus(null)
  }, [fleet.id, docked, focus, setFocus])
  const cityPort = city ? (portByCode[city] ?? null) : null
  const nearEvent = useNearEvent(home, fleet.speed_kn)
  const quay = usePortMarket(cityPort?.id ?? null)
  const aboard = useMemo(() => fleetCargoByCode(fleet), [fleet])

  // THE CARDS: the city's goods in one list, both sides' prices in each row.
  const rows = useMemo<TradeGoodRow[]>(() => tradeRows(quay.market?.goods ?? [], aboard, goodByCode), [quay.market, aboard, goodByCode])

  // THE BEST SALES (0348): one read for the board — per city in hand, at the market's edge, never on the beat
  const best = useBestSales(fleet.id, fleet.version, cityPort?.id ?? null)
  const sales = useMemo<ReadonlyMap<string, BestSale> | null>(
    () => (best.view && best.view.port === city ? new Map(best.view.goods.map((g) => [g.good, g])) : null),
    [best.view, city],
  )

  // THE TRIP A BEST SALE OPENS (0348): bought at the city in hand, sold at its best city, for the units it was priced at
  const [tripTo, setTripTo] = useState<{ good: string; buyAt: string; sellAt: string; units: number } | null>(null)

  // THE SIDE OF THE OPEN PANEL — the combined board's Buy and Sell buttons each open one; the same good pressed on
  // the side already open closes it.
  // (X1: a good handed over from the HQ Market or Office > City > Market opens on the side pressed there, live/tradeOnDesk.ts)
  const [side, setSide] = useState<'buy' | 'sell'>(() => useDeskGood.getState().side)
  // THE PAGES (the compact face, below) and the page a tray was opened from: closing that tray goes back to it
  const [page, setPage] = useState<'cargo' | 'map' | 'orders' | null>(null)
  const [backTo, setBackTo] = useState<'cargo' | null>(null)
  const openSide = useCallback(
    (s: 'buy' | 'sell', code: string) => {
      // the same good's Buy pressed while its best-sale trip is open switches to the plain Buy, never closes (0348)
      const fromTrip = tripTo !== null && tripTo.good === code
      setTripTo(null)
      setBackTo(null)
      if (picked === code && side === s && !fromTrip) pickGood(null)
      else {
        setSide(s)
        pickGood(code)
      }
    },
    [picked, side, pickGood, tripTo],
  )

  // Sell at a city she is NOT at: a carried good its quay does not list is bid for by world.price_why (owner row 231).
  const pickedAny = rows.find((r) => r.code === picked) ?? null
  const sellUnlisted = side === 'sell' && !here && pickedAny && pickedAny.sell === null && pickedAny.units > 0
  const pickedBid = usePriceWhy(sellUnlisted ? (cityPort?.id ?? null) : null, pickedAny?.goodId ?? null)
  const price = pickedAny ? (side === 'buy' ? pickedAny.buy : (pickedAny.sell ?? (sellUnlisted ? (pickedBid.view?.bid ?? null) : null))) : null
  const pickedRow = pickedAny && pickedAny.goodId && price !== null && (side === 'buy' || pickedAny.sell !== null || sellUnlisted) ? pickedAny : null
  // the best-sale trip stands while its good is the one open, on Buy, at the city it was opened from
  const tripNow = tripTo && pickedRow && tripTo.good === pickedRow.code && tripTo.buyAt === city && side === 'buy' ? tripTo : null

  // THE TRIP (not docked at the city in hand): Sail & buy plans buy there; Sail & sell plans sell what is aboard there.
  // A best sale pressed (0348) plans buy here AND sell there, docked or not.
  const want: PlanDraft | null =
    pickedRow && city && tripNow
      ? { good: pickedRow.code, buyAt: city, sellAt: tripNow.sellAt, units: tripNow.units, max: null, min: null, insure: false }
      : pickedRow && city && !here
        ? { good: pickedRow.code, buyAt: side === 'buy' ? city : null, sellAt: side === 'sell' ? city : null, units: null, max: null, min: null, insure: false }
        : null
  const matches = (p: PlanDraft | null, w: PlanDraft) => p !== null && p.good === w.good && p.buyAt === w.buyAt && p.sellAt === w.sellAt
  const tripPlan = want && matches(plan, want) ? plan : null
  useEffect(() => {
    if (want && !matches(plan, want)) openPlan(want)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `want` is rebuilt every render; its four keys are the dependency
  }, [want?.good, want?.buyAt, want?.sellAt, plan, openPlan])
  const trip = useTripBoard(fleet, tripPlan)

  // THE ORDER PRESSED (row 217): one of hers, for this fleet. Pressed again, or Close, clears it.
  const [orderPick, setOrderPick] = useState<(OrderPick & { fleet: string }) | null>(null)
  const pickNow: OrderPick | null = orderPick?.fleet === fleet.id ? orderPick : null
  const choose = (p: OrderPick | null) => setOrderPick(p ? { ...p, fleet: fleet.id } : null)

  // A CITY PRESSED (the map, the chip strip, a cargo row): it is the city in hand, and the map glides to it (row 231)
  const [goTo, setGoTo] = useState<{ code: string; n: number; fleet: string } | null>(null)
  const pressCity = (code: string) => {
    setFocus(code)
    setGoTo((g) => ({ code, n: (g?.n ?? 0) + 1, fleet: fleet.id }))
  }
  // A PLACE PRESSED ON THE MAP (owner 2026-11-25: "click them for info – price info"): it is the city in hand, as it was, and
  // its prices stand over the map (CityPrices.tsx, the board's own read and rows). Shut by its own close, by "Trade here"
  // (the map closes on that city's board) and with the map's page.
  const [pricesOpen, setPricesOpen] = useState(false)
  const pressPlace = (code: string) => {
    pressCity(code)
    // one thing over the foot of the glass at a time: a good's panel gives way to the place's prices
    pickGood(null)
    // with an order's estimate up the press only takes the city in hand, as before: a sheet shut now would open by itself when the estimate closes
    setPricesOpen(orderPick?.fleet !== fleet.id)
  }
  const closePage = () => {
    setPricesOpen(false)
    setPage(null)
  }
  // a cargo row: that city and that good, ready to go — it is a SELL there (CargoBest is the sell aid, owner row 231).
  // It always OPENS for that city — never the board buttons' toggle (a second row for the same good must switch the
  // city, not close: openSide's `picked === good && side === 'sell'` would read the stale good and close instead).
  //
  // IT CLOSES THE PAGE IT WAS PRESSED ON (2026-11-11, the trade-flow slice). Your cargo is a full-screen page and the panel
  // stands on the Trade screen under it, so a row pressed lit up and showed nothing: the tray had opened behind the page.
  // The page closes, the tray shows; closing the tray (its Back) opens the page again, so she is back where she pressed.
  const pressCargo = (code: string, good: string) => {
    setTripTo(null)
    pressCity(code)
    setSide('sell')
    pickGood(good)
    setBackTo(page === 'cargo' ? 'cargo' : null)
    setPage(null)
  }

  // A BEST SALE PRESSED (0348): her cargo — Sail & sell there (the cargo row's press); else the trip from the city in
  // hand, its plan opened at the card's units (the effect above keeps it while its good, buy and sell cities stand)
  // 0351: `to` is the sale's other served choice — the same trip, to that city, at that sale's served units
  const pressBest = (s: BestSale, to: { port: string; units: number | null } | null = null) => {
    const sellAt = to?.port ?? s.port
    if (!city || sellAt === null) return
    if (s.basis === 'on_board') {
      pressCargo(sellAt, s.good)
      return
    }
    const units = (to ?? s).units ?? 0
    // 0475: the card's second good for the same harbour rides along (the sheet's line, ticked); another city pressed: none
    const top = !to && s.top ? { ...s.top, with: units, on: true } : null
    setTripTo({ good: s.good, buyAt: city, sellAt, units })
    openPlan({ good: s.good, buyAt: city, sellAt, units, max: null, min: null, insure: false, also: top })
    setSide('buy')
    pickGood(s.good)
    setBackTo(null)
  }
  // A BEST SALE HANDED OVER FROM HQ'S BOARD (store/deskHandoff.ts, docs/design/hq-command-2026-11-23.md): once that fleet is in hand
  // at the city the board priced it from, it is pressed here, by the one press a card on this board makes. Taken once.
  // It is taken in the store's callback (now, and on any later hand-over), so the press runs as an event, not in the render.
  useEffect(() => {
    let live = true
    const take = () => {
      const h = useDeskHandoff.getState().best
      if (!live || !h || h.fleet !== fleet.id || city !== h.at) return
      useDeskHandoff.getState().clearBest()
      pressBest(h.sale)
    }
    queueMicrotask(take)
    const stop = useDeskHandoff.subscribe(take)
    return () => {
      live = false
      stop()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `pressBest` is rebuilt every render; the fleet and the city are the dependency
  }, [fleet.id, city])
  // A ROUTE ASKED FOR FROM HQ'S FLEET ROW: the route page opens for this fleet (RouteFold's own page).
  const routeAsk = useDeskHandoff((s) => s.route)
  const setRouteOpen = useDeskView((s) => s.setRouteOpen)
  useEffect(() => {
    if (routeAsk !== fleet.id) return
    useDeskHandoff.getState().clearRoute()
    setRouteOpen(true)
  }, [routeAsk, fleet.id, setRouteOpen])
  const pickedSale = pickedRow ? sales?.get(pickedRow.code) : undefined
  // A CHOICE OF WHERE TO SELL (2026-11-22, P1; saleChoice.ts): the open trip's best three places to sell, rows of the trip's
  // own board (served, at the units the sheet holds); the card's sale is the default. A place pressed is the same trip
  // to that city AT THE SAME UNITS — the units its row was priced for, so the sheet's profit is the row's to the coin.
  const choices = useMemo(
    () => (tripNow ? saleChoices(trip.board, tripNow.buyAt, tripNow.sellAt, pickedSale?.port ?? null) : null),
    [tripNow, trip.board, pickedSale],
  )
  const chooseSale = (port: string) => {
    if (!tripNow || port === tripNow.sellAt) return
    const units = (tripPlan?.units ?? null) !== null ? (tripPlan?.units as number) : tripNow.units
    setTripTo({ ...tripNow, sellAt: port, units })
    openPlan({ good: tripNow.good, buyAt: tripNow.buyAt, sellAt: port, units, max: null, min: null, insure: tripPlan?.insure ?? false })
  }

  // THE TOAST after a trade or a trip queued
  const [toast, setToast] = useState<string | null>(null)
  const clearToast = useCallback(() => setToast(null), [])
  const done = (d: TradeDone) => {
    setToast(doneWords(t, d, (c) => portNameOf(portByCode, c)))
    pickGood(null)
    setBackTo(null)
  }
  // the tray's Back: the good is put down, and a tray opened from a page goes back to that page
  const closePanel = () => {
    pickGood(null)
    if (backTo) setPage(backTo)
    setBackTo(null)
  }

  // THE COMPACT FACE (owner, 2026-10-31): the board is the subject; Cargo, Map and Orders are
  // summary rows with their key figures, each opening a full-screen page. Nothing unfolds in place.
  const cargoFigure = formatOfTotal(fleetHoldUsed(fleet), fleetHoldTotal(fleet))
  const mapFigure = city ? portNameOf(portByCode, city) : undefined
  const cargo = <CargoBest fleet={fleet} city={city} picked={pickedRow ? pickedRow.code : null} onPress={pressCargo} />

  // THE CITY PICKER stands at the head of the board on a phone, and in the wide desk's left pane (the layout below)
  const chips = <CityChips fleet={fleet.id} home={home} city={city} onCity={pressCity} />
  // 0469: the world events (a famine, a festival, a blockade); a press puts the harbour in hand. Nothing while dark or none is on.
  // X8 (live/eventReach.ts): only the events within two hours' sail of her place; the far ones stand on Stats > News.
  const events = <WorldEventsLine city={city} onCity={pressCity} near={nearEvent} />
  // FROM HERE (roadmap slice 4; X3 folded the Routes tab into it): where she lies, the best sale to each of up to three harbours,
  // read off the board's own cards; a tile pressed is that card pressed. Only where she lies: a city pressed elsewhere is not "here".
  // So it stands UNDER the city chips (and on a phone under the orders), never above them: it comes and goes with a chip press, and a
  // chip press moves no chip and nothing under the chips (tests/trade.flow.spec.ts T8; it stood above them from #822 and pulled the
  // chips 174 px up when another city was pressed).
  const fromHere = here ? <FromHere sales={sales} open={tripNow ? { good: tripNow.good, sellAt: tripNow.sellAt } : null} onBest={pressBest} /> : null
  // WHERE SHE IS, at the head of the wide desk's left pane: in port, or under way to her destination (TradeStatus.tsx).
  // On a phone the same line stands beside her name (CommandScreen.tsx): the glass has no line to spare (tests/onepage.spec.ts).
  const status = <TradeStatus fleet={fleet} />
  const board = (
    <TradeBoard
      city={city}
      docked={here}
      quay={quay}
      rows={rows}
      picked={pickedRow ? pickedRow.code : null}
      onBuy={(code) => openSide('buy', code)}
      onSell={(code) => openSide('sell', code)}
      sales={sales}
      onBest={pressBest}
    />
  )

  const panel =
    pickedRow && city ? (
      <TradePanel
        key={`${city}:${pickedRow.code}:${side}:${here && !tripNow ? 'here' : 'trip'}:${tripNow?.sellAt ?? ''}`}
        side={side}
        fleet={fleet}
        city={city}
        good={{
          good_id: pickedRow.goodId as string,
          code: pickedRow.code,
          name: pickedRow.name,
          category: pickedRow.category,
          rarity: pickedRow.row?.rarity,
          // the class is the same served number in both payloads, so a carried good this quay does not list still has one
          class: pickedRow.row?.class ?? goodByCode[pickedRow.code]?.class,
          price: price as number,
        }}
        market={pickedRow.row}
        docked={here && !tripNow}
        sellAt={tripNow?.sellAt ?? null}
        // "no sale pays" is not the word for a good she cannot pay for (0351 `short`): that one's card says "No money"
        noGain={side === 'buy' && pickedSale !== undefined && !pickedSale.pays && !pickedSale.short}
        trip={trip}
        mode={wide ? 'pane' : 'docked'}
        choices={choices}
        onChoose={chooseSale}
        onClose={closePanel}
        onDone={done}
      />
    ) : null

  // the standing route above the queue (0092, COMMAND_DESK §3.5: the one thing that writes orders by
  // itself); the row opens the route's page (consistency row 38)
  const routeRow = <RouteFold fleet={fleet} picked={pickNow?.kind === 'route'} onPick={(on) => choose(on ? { kind: 'route' } : null)} />
  const queue = (
    <Queue
      fleet={fleet}
      onCancel={(position) => cancel(fleet.id, position)}
      onClear={() => clearQueue(fleet.id)}
      picked={pickNow?.kind === 'order' ? pickNow.id : pickNow?.kind === 'voyage' ? 'voyage' : null}
      onPick={choose}
    />
  )
  // THE CARGO DOOR CARRIES NO FIGURE (owner, 2026-10-31: *"no info duplicate info needed"*): the
  // desk's strip already prints her hold, and Fleets is the cargo fact's home. The door opens the
  // board whole, whose own title carries the figure — one readout, one home.
  // ON A PHONE THE TWO DOORS SHARE ONE LINE (2026-11-12; the layout below). Neither prints the word "Open" since 2026-11-23 (the
  // chevron says it; docs/design/visual-overhaul-2026-11-23.md, slice 1). So the Map door carries the city it opens on at every
  // width: alone it would read "Map", the nav's own cell (tests/consistency.spec.ts: two controls never share a label).
  const cargoRow = <SummaryRow title={t('desk.cargo')} onClick={() => setPage('cargo')} data-testid="cargo-open" />
  const mapRow = <SummaryRow title={t('desk.bigMap')} onClick={() => setPage('map')} data-testid="trade-map-open" />
  const ordersRow = <SummaryRow title={t('desk.orders')} figure={formatInt(fleet.queue.length)} onClick={() => setPage('orders')} data-testid="command-queue" />
  // THE MAP OF PLACES STANDS ON THE FACE (owner, 2026-11-25: "In the trade tab there should be a map"). Its box is the glass's (on a
  // phone its middle, where a pressed place glides, stays above a sheet over the lower half, 667 px tall included), so nothing
  // under it moves; while the big map's page is open the box stands empty (two charts never draw at once).
  const faceMap = (
    <div className="mb-2 h-[clamp(10rem,calc(100dvh-30rem),260px)] lg:h-[max(16rem,calc(100dvh-32rem))]" data-testid="trade-face-map-box">
      {page !== 'map' && (
        <TradeMap key={fleet.id} fleet={fleet} plan={null} pick={null} onClose={() => choose(null)} scrollOnPick={false} city={city} onCity={pressPlace} goTo={goTo?.fleet === fleet.id ? goTo : null} face />
      )}
    </div>
  )
  // THE DOORS UNDER THE MAP, at both sizes, and nothing moves them
  const doors = (
    <div className="mb-2 grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-2">
      <div>{cargoRow}</div>
      <div>{mapRow}</div>
    </div>
  )
  const prices = pricesOpen && city && !pickNow && (
    <CityPrices city={city} docked={here} quay={quay} rows={rows} onTrade={closePage} onClose={() => setPricesOpen(false)} pane={page === null} />
  )
  const pages = (
    <>
      {!wide && page === null && prices}
      {page === 'cargo' && (
        <DetailPage title={t('desk.cargo')} figure={cargoFigure} onClose={() => setPage(null)} data-testid="cargo-open-page">
          {cargo}
        </DetailPage>
      )}
      {page === 'map' && (
        <DetailPage title={t('shell.tab_Map')} figure={mapFigure} onClose={closePage} data-testid="trade-map-open-page">
          <TradeMap
            fleet={fleet}
            plan={trip.drawing}
            pick={pickNow}
            onClose={() => choose(null)}
            scrollOnPick={!wide}
            city={city}
            onCity={pressPlace}
            goTo={goTo}
          />
          {/* the place's prices, inside the page so they stand over it; not while an order's estimate is up (its map takes no press) */}
          {prices}
        </DetailPage>
      )}
      {page === 'orders' && (
        <DetailPage title={t('desk.orders')} figure={formatInt(fleet.queue.length)} onClose={() => setPage(null)} data-testid="command-queue-page">
          {queue}
          {/* 0213: the insured voyages under way and what the insurance paid — only when there are any. */}
          <InsuredVoyages />
          {/* row 233: the ship under the orders */}
          <ShipInfo fleet={fleet} />
        </DetailPage>
      )}
    </>
  )

  const toastLine = <TradeToast text={toast} onGone={clearToast} />

  return layout(
    wide
      ? {
          // THE WIDE DESK'S THREE PANES (2026-11-11, the trade-layout slice; docs/dev-log/2026-11-11-trade-layout.md). Measured
          // at 1,280 before it: the left pane held two rows (Route, Orders) in 626 px of height, and the centre pane, 430 px
          // wide, held everything else. The frame is the desk's and the same on every face (DeskFrame.tsx), so the parts move,
          // not the panes: WHERE AND WHAT SHE HAS on the left (the city picker, her cargo, the map, the route, the orders), THE
          // GOODS alone in the centre, the trade panel on the right.
          testid: 'desk-trade',
          list: (
            <>
              {status}
              {events}
              {faceMap}
              {doors}
              {chips}
              {routeRow}
              {ordersRow}
              {/* last: it stands only once her best sales land, so above the doors it moved them on every change of fleet (2026-11-25) */}
              {fromHere}
            </>
          ),
          main: (
            <>
              {board}
              {toastLine}
              {pages}
            </>
          ),
          // a place's prices stand in the right pane, so they cover neither the map nor the list
          side: prices && page === null ? (
            <div className="h-full min-h-0">{prices}</div>
          ) : panel ? (
            <div className="h-full min-h-0" data-testid="here-tray">
              {panel}
            </div>
          ) : (
            // THE PANE WITH NO GOOD PRESSED CARRIES HER SHIP (2026-11-13). It was one line, "Press a good.", in a pane 350 px
            // wide and the whole desk tall: 34 px of it used. The ship block (owner row 233: cargo, crew, wages, stores,
            // provisions, the buying skills) stood only behind the Orders door; on the wide desk it stands here until a good
            // is pressed, under the same line. Not while a page is open: the Orders page draws the same block, and one
            // screen never holds two of it.
            <div className="bv-scroll h-full min-h-0 overflow-y-auto px-4 pb-4" data-testid="desk-idle">
              {/* the hint wears the desk's own mark, the scales (visual pass 2), so the line reads as the Trade pane's and not a stray caption */}
              <p className="flex items-center gap-2 pt-4 text-t-caption text-ink-faint" data-testid="desk-slot-hint">
                <Icon name="scales" size={16} className="shrink-0 text-accent" />
                {t('desk.pickGood')}
              </p>
              {page === null && <ShipInfo fleet={fleet} aside />}
            </div>
          ),
        }
      : {
          testid: 'desk-trade',
          order: ['list', 'main', 'side'],
          list: (
            <>
              {/* The summaries stand ABOVE the board so they stay reachable while the trade
                  panel (a docked tray) covers the lower half. */}
              {/* SIDE BY SIDE, ONE LINE (2026-11-12): the two doors took two 44-px lines of a 390-px glass that has none to
                  spare. The goods card is 14 px taller since its best sale's city is printed whole, and the cards' pane must
                  hold a whole row of them (TradeBoard.tsx); with the doors on one line the face still fits the glass without
                  scrolling (tests/onepage.spec.ts), with 22 px in hand. */}
              {faceMap}
              {doors}
              <div className="min-h-[12.5rem]">{board}</div>
              {events}
              <div className="mb-2" />
              {chips}
            </>
          ),
          main: (
            <>
              {panel}
              {toastLine}
              {pages}
            </>
          ),
          side: (
            <div className="mt-2">
              {routeRow}
              {ordersRow}
              {/* last, as on the wide glass: it lands late, and above them it moved Route and Orders */}
              <div className="-mb-2 mt-2">{fromHere}</div>
            </div>
          ),
        },
  )
}
