import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  Bar,
  Button,
  Crate,
  FOLD,
  Figure,
  FoldMark,
  Icon,
  KEEP_WORDS_CLASS,
  MARK_PLATE_CLASS,
  MarketScene,
  masteredTone,
  Note,
  PRESS_ROW_CLASS,
  Skeleton,
  SortChips,
  scrollRegionClass,
  useSortChoice,
  Unfolded,
  useBackLayer,
  useWide,
} from '../../../components/ui'
import { fleetCargoByCode, fleetCrew, fleetHoldTotal, fleetHoldUsed, fleetStoresSpace, whereabouts } from '../../../domain/fleet'
import { tradeRows, type TradeGoodRow } from '../../../domain/market'
import type { PlanDraft } from '../../../domain/plan'
import { useBestSales, usePriceWhy } from '../../../live/useDesk'
import { usePortMarket } from '../../../live/usePortMarket'
import { portNameOf, useWorld } from '../../../live/worldStore'
import { WorldEventsLine } from '../../../live/WorldEventLine'
import { useNearEvent } from '../../../live/eventReach'
import { FirstVoyageLine } from '../../../live/FirstVoyageLine'
import { useShellState } from '../../../app/shellState'
import type { BestSale, FleetView } from '../../../lib/rpc'
import { useDeskGood } from '../../../store/deskGood'
import { useDeskHandoff } from '../../../store/deskHandoff'
import { formatInt, formatOfTotal, formatPriceFigure, MINUS, formatVoyageDays, gameTimeOfDayMs } from '../../../lib/format'
import { useT } from '../../../lib/i18n'
import { useDeskView } from '../deskView'
import { GoalCard } from '../GoalCard'
import { PricesClock } from '../PricesClock'
import { Queue } from '../Queue'
import { RouteFold } from '../RouteFold'
import { InsuredVoyages } from '../plans/InsuredVoyages'
import { TradeMap, type OrderPick } from '../plans/TradeMap'
import { useTripPlan } from '../plans/useTripPlan'
import { Bill } from './Bill'
import { FleetHead, FleetList, MeterMark } from './TradeFleet'
import { useFleetFold } from './useFleetFold'
import { passageTime } from './passageTime'
import { useMasteryLevels } from '../../../live/goodsMastery'
import { usePins } from '../../../live/pins'
import { PricesPress } from '../../../live/prices/PricesPress'
import { HoldGoods } from './HoldGoods'
import { CityChips } from './CityChips'
import { ShipInfo } from './ShipInfo'
import { saleChoices } from './saleChoice'
import { doneWords, type TradeDone } from './tradeDone'
import { useTradeCity } from './tradeCity'
import { TradeStatus } from './TradeStatus'
import { TradeToast } from '../../../live/TradeToast'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// TRADE — THE MARKET IS A PLACE (2026-12-03, the port renewal; docs/design/renewal-2026-12-03/b-port.md, b-port.mock.html "Trade")
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// Three layers, as on every screen of the port: the picture (the market's arcade and its crates, her fleet at the quay, the prices'
// clock on a plate), the desk (the harbour chips, the goods), and ONE paper: the bill of the good in hand (Bill.tsx, the one trade
// surface).
//
//   PHONE    the goods are plain rows OF THE PAGE (no box of their own: the review's breach 1). A row pressed unfolds IN PLACE into
//            its bill and its one brass button; pressed again, or Back, it folds. Nothing above it moves.
//   DESKTOP  three columns: the place (picture, chips, her ship, her hold, supplies and crew, the prices' clock), the goods as crates,
//            and the bill, ALWAYS THERE AND ALWAYS FULL: the best good is chosen on arrival, and a crate pressed only changes what the
//            bill names.
//
// What a row opens: the good's BEST SALE from here (world.best_sales) as a trip, Buy & sell, when one pays; else a plain Buy where she
// lies, or Sail & buy. A good she carries is sold from SELL (her hold, HoldGoods.tsx): a place pressed there opens that sale. The
// standing route, her orders and the ship stand under the goods, each a fold.

/** The orders' map takes no harbour press (it draws a pressed order). */
const NO_CITY = () => {}

/** The goods' orders (SortChips): what pays first, the cheapest first, by name. */
const TRADE_SORTS = ['pay', 'cheap', 'name'] as const

/** The hold's place in the pick: the Sell crate / row (her cargo and where it sells best). */
const HOLD = '__hold'

export function Trade({ fleets, fleet, onFleet }: { fleets: readonly FleetView[]; fleet: FleetView; onFleet: (id: string) => void }) {
  const t = useT()
  const wide = useWide()
  const portByCode = useWorld((s) => s.portByCode)
  const goodByCode = useWorld((s) => s.goodByCode)
  const picked = useDeskGood((s) => s.code)
  const side = useDeskGood((s) => s.side)
  const pickGood = useCallback((code: string | null, s: 'buy' | 'sell' = 'buy') => useDeskGood.setState({ code, side: s }), [])
  const setFocus = useDeskGood((s) => s.setFocus)
  const focus = useDeskGood((s) => s.focus)

  // THE CITY IN HAND (tradeCity.ts). AN ARRIVAL HANDS THE MARKET BACK TO WHERE SHE LIES (2026-11-23, finding 27).
  const { home, city, here, docked } = useTradeCity(fleet)
  const lay = useRef<{ fleet: string; docked: string | null }>({ fleet: fleet.id, docked })
  useEffect(() => {
    const was = lay.current
    lay.current = { fleet: fleet.id, docked }
    if (was.fleet !== fleet.id || docked === null || docked === was.docked) return
    if (focus !== null && focus !== docked) setFocus(null)
  }, [fleet.id, docked, focus, setFocus])
  const cityPort = city ? (portByCode[city] ?? null) : null
  const quay = usePortMarket(cityPort?.id ?? null)
  const aboard = useMemo(() => fleetCargoByCode(fleet), [fleet])
  const nearEvent = useNearEvent(home, fleet.speed_kn)

  // THE BEST SALES (0348): one read for the market — per city in hand, at the market's edge, never on the beat
  const best = useBestSales(fleet.id, fleet.version, cityPort?.id ?? null)
  const sales = useMemo<ReadonlyMap<string, BestSale> | null>(
    () => (best.view && best.view.port === city ? new Map(best.view.goods.map((g) => [g.good, g])) : null),
    [best.view, city],
  )
  // THE GOODS, the best paying sale first (the mock's order): what pays, by its profit; then the rest as the market lists them.
  // THE ORDER IS TAKEN ONCE PER CITY, when its sales first land, and kept while she stays on it: a sale re-read (a trade, a new price)
  // changes the figures on the rows, never where the rows stand (b-port.md law 1: nothing moves by itself).
  const listed = useMemo(() => tradeRows(quay.market?.goods ?? [], aboard, goodByCode), [quay.market, aboard, goodByCode])
  // HER PINNED GOODS STAND FIRST (owner row 406, Leg 3). The order is taken again when she pins or unpins one: her own press, never
  // a price moving.
  const pins = usePins().goods
  const pinKey = useMemo(() => pins.map((g) => g.code).sort().join(' '), [pins])
  const pinnedCodes = useMemo(() => new Set(pinKey.split(' ').filter(Boolean)), [pinKey])
  const [order, setOrder] = useState<{ key: string; codes: readonly string[] } | null>(null)
  // THE ORDER SHE CHOSE (owner row 406, Leg 6: sort chips, kept across reloads): what pays first (as it always stood), the cheapest
  // first, or by name; her pinned goods (Leg 3) stand first in every order. A chip pressed re-orders once; the order is then kept.
  const [goodsSort, setGoodsSort] = useSortChoice('trade.goods', TRADE_SORTS, 'pay')
  const orderKey = `${fleet.id}:${city ?? ''}:${goodsSort}:${pinKey}`
  // by what pays, the order waits for the sales; by price or name it needs the market alone
  if ((goodsSort !== 'pay' || sales !== null) && listed.length > 0 && order?.key !== orderKey) {
    const pay = (r: TradeGoodRow) => {
      const s = sales?.get(r.code)
      return r.buy !== null && s && s.pays && s.profit !== null ? s.profit : null
    }
    const pin = (r: TradeGoodRow) => (pinnedCodes.has(r.code) ? 0 : 1)
    // a good with no figure for the sort (it does not pay, the city does not sell it) stands after the ones that have one
    const figure = (r: TradeGoodRow) => (goodsSort === 'pay' ? pay(r) : goodsSort === 'cheap' ? (r.buy === null ? null : -r.buy) : null)
    const codes = listed
      .map((r, i) => ({ r, i, p: figure(r) }))
      .sort(
        (a, b) =>
          pin(a.r) - pin(b.r) ||
          (goodsSort === 'name'
            ? a.r.name.localeCompare(b.r.name) || a.i - b.i
            : a.p === null
              ? b.p === null
                ? a.i - b.i
                : 1
              : b.p === null
                ? -1
                : b.p - a.p || a.i - b.i),
      )
      .map((x) => x.r.code)
    setOrder({ key: orderKey, codes })
  }
  const rows = useMemo<TradeGoodRow[]>(() => {
    if (!order || order.key !== orderKey) return listed
    const at = new Map(order.codes.map((c, i) => [c, i]))
    // a good the market lists later than the order stands after the ordered ones, in the market's own order
    return listed.map((r, i) => ({ r, k: at.get(r.code) ?? order.codes.length + i })).sort((a, b) => a.k - b.k).map((x) => x.r)
  }, [listed, order, orderKey])

  // THE BEST GOOD ON ARRIVAL: once per fleet and city, when the market and its sales have landed and nothing is in hand there.
  // ON A WIDE GLASS THE BILL IS NEVER BLANK (b-port.md law 1; review 2026-12-06: after a trip the bill column stood empty until a
  // reload): whenever nothing valid is in hand there (none, or a good this market does not list), the best good is taken again. On a
  // phone the bill is a fold the player closes, so there it is picked once per city only.
  const arrived = useRef<string | null>(null)
  const ready = quay.market !== undefined && !best.loading
  useEffect(() => {
    const key = `${fleet.id}:${city ?? ''}`
    // ON A PHONE ONLY WHERE SHE LIES (CI 2026-12-06, desk.plan @390: a trip sent, its bill closed, then her next stop's market landed
    // and the city's "first" pick opened a bill again over the page): at sea nothing opens by itself; she is greeted when she docks.
    if (!ready || (!wide && !here)) return
    const inHand = picked !== null && picked !== HOLD ? rows.find((r) => r.code === picked) : undefined
    // a bill that can stand: the hold, or a good this market lists on the side it can be traded (a sale only of what she carries)
    // (on a phone, as before: any good this market lists stands)
    const valid = picked === HOLD || (inHand !== undefined && (!wide || (side === 'sell' ? inHand.units > 0 : inHand.buy !== null)))
    // a phone takes the city once, as it always did (even with no goods listed yet); a wide glass comes back while its bill is blank
    if (arrived.current === key && (!wide || valid || rows.length === 0)) return
    arrived.current = key
    if (valid) return
    const first = rows.find((r) => r.buy !== null) ?? rows[0]
    if (first) pickGood(first.code, sideOf(first))
  }, [ready, fleet.id, city, rows, picked, side, pickGood, wide, here])

  // THE PLAIN BUY WHERE SHE LIES, chosen over a good's paying trip (Details' first line): the quay's own bill, with the bargain and the tax
  const [plain, setPlain] = useState<string | null>(null)
  // THE SALE CHOSEN for a trip (P1, saleChoice.ts): the card's best sale unless another place was pressed
  const [tripTo, setTripTo] = useState<{ good: string; buyAt: string; sellAt: string; units: number } | null>(null)
  const row = picked && picked !== HOLD ? (rows.find((r) => r.code === picked) ?? null) : null
  const sale = row ? sales?.get(row.code) : undefined
  const isPlain = here && plain !== null && picked !== null && plain === `${city}:${picked}`
  const pays = side === 'buy' && row !== null && row.buy !== null && sale !== undefined && sale.pays && sale.port !== null && sale.basis !== 'on_board' && city
  const tripSale = pays && !isPlain ? sale : null
  const tripNow = useMemo(
    () =>
      tripSale && row && city
        ? tripTo && tripTo.good === row.code && tripTo.buyAt === city
          ? tripTo
          : { good: row.code, buyAt: city, sellAt: tripSale.port as string, units: tripSale.units ?? 0 }
        : null,
    [tripSale, row, city, tripTo],
  )

  // Sell at a city she is NOT at: a carried good its quay does not list is bid for by world.price_why (owner row 231)
  const sellUnlisted = side === 'sell' && !here && row !== null && row.sell === null && row.units > 0
  const bid = usePriceWhy(sellUnlisted ? (cityPort?.id ?? null) : null, row?.goodId ?? null)
  const price = row ? (side === 'buy' ? row.buy : (row.sell ?? (sellUnlisted ? (bid.view?.bid ?? null) : null))) : null
  const billRow = row && row.goodId && price !== null ? row : null
  // where a carried good's crate reads the bid the bill reads (useShownSell): the city in hand, when she does not lie there
  const bidAt = here ? null : (cityPort?.id ?? null)

  // THE PLAN (useTripPlan, the one plan-sync): the trip, or a one-ended trade at a city she is not at
  const also = tripNow && tripSale && tripNow.sellAt === tripSale.port && tripSale.top ? { ...tripSale.top, with: tripNow.units, on: true } : null
  const want: PlanDraft | null =
    billRow && city && tripNow
      ? { good: billRow.code, buyAt: city, sellAt: tripNow.sellAt, units: tripNow.units, max: null, min: null, insure: false, also }
      : billRow && city && !here
        ? { good: billRow.code, buyAt: side === 'buy' ? city : null, sellAt: side === 'sell' ? city : null, units: null, max: null, min: null, insure: false }
        : null
  const { plan: tripPlan, trip } = useTripPlan(fleet, want)
  const choicesNow = useMemo(
    () => (tripNow ? saleChoices(trip.board, tripNow.buyAt, tripNow.sellAt, tripSale?.port ?? null) : null),
    [tripNow, trip.board, tripSale],
  )
  // while the board is read again (a sale pressed, More opened) the places stand as they were: the list never empties under the eye
  const choiceKey = tripNow ? `${tripNow.good}:${tripNow.buyAt}` : null
  const [heldChoices, setHeldChoices] = useState<{ key: string; rows: NonNullable<typeof choicesNow> } | null>(null)
  if (choicesNow && choiceKey && (heldChoices?.key !== choiceKey || heldChoices.rows !== choicesNow)) setHeldChoices({ key: choiceKey, rows: choicesNow })
  const choices = choicesNow ?? (heldChoices && heldChoices.key === choiceKey ? heldChoices.rows : null)
  const chooseSale = (port: string) => {
    if (!tripNow || port === tripNow.sellAt) return
    setTripTo({ ...tripNow, sellAt: port, units: tripPlan?.units ?? tripNow.units })
  }

  // A CITY PRESSED (a chip, a cargo place): the city in hand; its market is read and its best good chosen
  const pressCity = (code: string) => setFocus(code)
  // A GOOD PRESSED: on a phone the open one folds again (and Back folds it); on the desk the bill only changes what it names
  const close = useCallback(() => useDeskGood.setState({ code: null }), [])
  const back = useBackLayer(close, !wide && picked !== null)
  // A PRESS NEVER MOVES THE ROW UNDER THE FINGER (b-port.md law 1). A row pressed below an open one folds the open one away; the page is
  // then scrolled by exactly what the pressed row rose, so it stands where it was pressed (and its bill opens under it).
  const page = useRef<HTMLDivElement>(null)
  const anchor = useRef<{ key: string; top: number } | null>(null)
  const rowOf = (key: string) => page.current?.querySelector<HTMLElement>(key === HOLD ? '[data-testid="trade-hold"]' : `[data-testid="trade-good"][data-good="${CSS.escape(key)}"]`) ?? null
  const hold = (key: string) => {
    const el = rowOf(key)
    anchor.current = el ? { key, top: el.getBoundingClientRect().top } : null
  }
  useLayoutEffect(() => {
    const a = anchor.current
    if (!a) return
    // a row of another city's board is not drawn until that board is read: the place is held until it is, or another row is pressed
    const el = a.key === picked ? rowOf(a.key) : null
    if (a.key !== picked || el) anchor.current = null
    if (!el || !page.current) return
    page.current.scrollTop += el.getBoundingClientRect().top - a.top
  }, [picked, rows])
  const pressGood = (r: TradeGoodRow) => {
    hold(r.code)
    if (!wide && picked === r.code) return back()
    setTripTo(null)
    setPlain(null)
    pickGood(r.code, sideOf(r))
  }
  const pressHold = () => {
    hold(HOLD)
    if (!wide && picked === HOLD) return back()
    pickGood(HOLD)
  }
  // A PLACE CHOSEN FOR A GOOD (her hold's Sell, a city of the Prices table): that city and that good in hand, on that side
  const pressPlace = (code: string, good: string, s: 'buy' | 'sell') => {
    // ON A PHONE the good's own row opens far up the list and the hold's fold closes: the row is brought to the head of the glass, its
    // amount and Sell under it (owner row 406, Leg 0: pressing "Here" left the view on other rows, the bill 600 px above it)
    if (!wide && page.current) anchor.current = { key: good, top: page.current.getBoundingClientRect().top + 8 }
    setTripTo(null)
    setPlain(null)
    pressCity(code)
    pickGood(good, s)
  }
  const pressCargo = (code: string, good: string) => pressPlace(code, good, 'sell')

  // A BEST SALE HANDED OVER FROM HQ (store/deskHandoff.ts): once that fleet is in hand at the city it was priced from, it is pressed here
  const pressBest = (s: BestSale) => {
    if (!city || s.port === null) return
    if (s.basis === 'on_board') return pressCargo(s.port, s.good)
    setTripTo({ good: s.good, buyAt: city, sellAt: s.port, units: s.units ?? 0 })
    pickGood(s.good, 'buy')
  }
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
  // A ROUTE ASKED FOR FROM HQ: the route page opens for this fleet (RouteFold's own page)
  const routeAsk = useDeskHandoff((s) => s.route)
  const setRouteOpen = useDeskView((s) => s.setRouteOpen)
  useEffect(() => {
    if (routeAsk !== fleet.id) return
    useDeskHandoff.getState().clearRoute()
    setRouteOpen(true)
  }, [routeAsk, fleet.id, setRouteOpen])

  // THE TOAST after a trade or a trip queued. A trip sent: she has left, the bill goes; a trade where she lies keeps it, for the next lot.
  const [toast, setToast] = useState<string | null>(null)
  // NO DEAD END AFTER A SALE (owner row 406, Leg 0: on a phone the bill was left on "No cargo" with a dead Sell). Once the hold no longer
  // carries the good just sold where she lies, its bill turns to Buy where the city sells it, and folds away where it does not. The desk
  // moves on by its own rule (the effect above: a pick that is no longer valid is replaced).
  const sold = useRef<string | null>(null)
  useEffect(() => {
    if (sold.current === null) return
    if (picked !== sold.current || side !== 'sell') {
      sold.current = null
      return
    }
    // the board is being read again, or she still carries some: nothing to do yet
    if (quay.market === undefined || (row !== null && row.units > 0)) return
    sold.current = null
    if (wide) return
    if (row !== null && row.buy !== null) pickGood(row.code, 'buy')
    else back()
    // `back` is the layer's own press
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picked, side, row, wide, pickGood, quay.market])
  const clearToast = useCallback(() => setToast(null), [])
  // ONLY ITS OWN BILL GOES (PR #907, tests/map.shipFullPath.spec.ts at 390): a trip is queued after its press, on the wire; by the time it
  // lands the player may have opened another city's good, and the fold that `back` closes is THAT bill. So a trip that lands folds the
  // row only while the bill that sent it is still the one open (its key, the one Trade gives the Bill below); its toast is said either way.
  const openBill = useRef<string | null>(null)
  const done = (d: TradeDone, from: string) => {
    setToast(doneWords(t, d, (c) => portNameOf(portByCode, c)))
    if (d.side === 'sell' && d.sailTo === null && picked !== null) sold.current = picked
    // a refused trip did not leave: its bill stays, with the server's reason on it
    // THE SAME GOOD'S BILL, wherever it now stands (CI 2026-12-06, desk.plan @390): the bill's key names her city, and the trip sent moves
    // the city in hand (she is bound for the next stop) before this lands, so the key changed under the same bill and it stayed open over
    // the page. Only a bill of ANOTHER good, pressed since, is the player's own and stays.
    const good = (k: string | null) => (k === null ? null : k.split(':').slice(1, 3).join(':'))
    if (d.sailTo !== null && !d.refused && !wide && good(openBill.current) === good(from)) back()
  }

  // THE OTHER SIDE of a good she carries that is also sold here (a press only changes what the bill names): under the buttons, one outline
  // press (Buy from a sale, Sell from a purchase). A good's trip and its plain buy are the bill's own two presses (Bill.tsx).
  const carried = row !== null && row.units > 0 && row.buy !== null
  // Details' first line, where she lies and a good's best sale pays: the trip, or the plain buy (the bargain, the tax)
  const trips = here && row !== null && row.buy !== null && sale !== undefined && sale.pays && sale.port !== null && sale.basis !== 'on_board'
  const modes =
    trips && city && row ? (
      <div data-testid="bill-mode">
        <button
          type="button"
          onClick={() => setPlain(isPlain ? null : `${city}:${row.code}`)}
          className="flex min-h-11 w-full items-center text-left text-t-label font-semibold text-accent"
          data-side={isPlain ? 'trip' : 'plain'}
        >
          {t(isPlain ? 'desk.trip' : 'desk.buyHere')}
        </button>
      </div>
    ) : undefined
  // and PRICES: the good across every city she knows a price of (owner row 406, Leg 3), for this fleet
  const pricesPress = row !== null && row.goodId ? <PricesPress good={row.goodId} fleet={fleet.id} onTrade={pressPlace} className="w-full" data-testid="bill-prices" /> : null
  const flip =
    row !== null && (carried || pricesPress) ? (
      <div className="flex flex-col gap-2">
        {carried && (
          <div data-testid="bill-side">
            <Button size="lg" className="w-full" onClick={() => pickGood(row.code, side === 'sell' ? 'buy' : 'sell')} data-side={side === 'sell' ? 'buy' : 'sell'}>
              {t(side === 'sell' ? 'desk.buy' : 'desk.sell')}
            </Button>
          </div>
        )}
        {pricesPress}
      </div>
    ) : undefined
  // the most a trip bought here may load, as served for the sale in hand (the best sale's own count, or the far sale's)
  const tripMost =
    tripNow && tripSale
      ? tripNow.sellAt === tripSale.port && tripSale.units != null
        ? { units: tripSale.units, purse: tripSale.need != null }
        : tripSale.far && tripNow.sellAt === tripSale.far.port && tripSale.far.units != null
          ? { units: tripSale.far.units, purse: false }
          : null
      : null
  const billKey = billRow && city ? `${city}:${billRow.code}:${side}:${here && !tripNow ? 'here' : 'trip'}:${tripNow?.sellAt ?? ''}` : null
  useLayoutEffect(() => {
    openBill.current = billKey
  }, [billKey])
  const bill =
    billRow && city && billKey ? (
      <Bill
        key={billKey}
        side={side}
        fleet={fleet}
        city={city}
        good={{
          good_id: billRow.goodId as string,
          code: billRow.code,
          name: billRow.name,
          category: billRow.category,
          rarity: billRow.row?.rarity,
          class: billRow.row?.class ?? goodByCode[billRow.code]?.class,
          price: price as number,
        }}
        market={billRow.row}
        docked={here && !tripNow}
        sellAt={tripNow?.sellAt ?? null}
        most={tripMost}
        noGain={side === 'buy' && sale !== undefined && !sale.pays && !sale.short}
        trip={trip}
        choices={choices}
        onChoose={chooseSale}
        head={wide}
        wide={wide}
        flip={flip}
        modes={modes}
        onDone={(d) => done(d, billKey)}
      />
    ) : null
  const cargo = <HoldGoods fleet={fleet} city={city} picked={side === 'sell' && row ? row.code : null} onSell={pressCargo} onTrade={pressPlace} />
  const used = fleetHoldUsed(fleet)
  const holdTotal = fleetHoldTotal(fleet)
  const holdFigure = formatOfTotal(used, holdTotal)

  // ── THE PICTURE ──────────────────────────────────────────────────────────────────────────────
  const { nowMs } = useShellState()
  const hour = Math.floor(gameTimeOfDayMs(nowMs) / 3_600_000)
  const place = city ? portNameOf(portByCode, city) : ''
  const scene = (
    <MarketScene
      hour={hour}
      fleet={here ? { name: fleet.name, ships: fleet.ships, state: stateOf(fleet) } : undefined}
      tall={wide} label={t('desk.marketOf', { city: place })} className={wide ? 'rounded-plate ring-1 ring-edge' : ''} data-testid="trade-scene">
      {wide && <b className="absolute top-3 left-4 font-name text-t-hero font-bold text-ink [text-shadow:0_2px_6px_rgb(0_0_0/0.7)]">{t('desk.market')}</b>}
      {/* her fleet alongside the market's quay is the picture's own (MarketScene → FleetPicture, place quay): her ships; no plate over it,
          her name and hold stand on the chip at the picture's foot (phone) or the strip under the chips (desk) */}
    </MarketScene>
  )

  // ── THE FLEET IN HAND (TradeFleet.tsx): one chip or strip however many fleets; with more than one it opens her fleets in place ──
  // ANOTHER FLEET CHOSEN: the market is hers, where she lies (owner row 406, Leg 0: a city pressed for one fleet stayed in hand for
  // the next, so a fleet lying in Lisbon read Setubal's board and was offered Buy & sell there). The good in hand is let go with it.
  const chooseFleet = (id: string) => {
    if (id !== fleet.id) setFocus(null)
    onFleet(id)
  }
  const fold = useFleetFold()
  const many = fleets.length > 1
  const head = <FleetHead fleet={fleet} state={stateOf(fleet)} many={many} open={fold.open} onPress={fold.press} wide={wide} />
  const fleetList =
    many && fold.open ? <FleetList fleets={fleets} fleet={fleet} stateOf={stateOf} onChoose={(id) => fold.choose(() => chooseFleet(id))} /> : null
  // PHONE: the picture with her chip at its foot
  const picture = wide ? (
    scene
  ) : (
    <div className="relative">
      {scene}
      <div className="absolute bottom-2 left-3 flex max-w-[calc(55%-0.75rem)]">{head}</div>
    </div>
  )

  // ── THE GOODS ────────────────────────────────────────────────────────────────────────────────
  // the goods stand once their best sales have landed too: they are ordered by them, so a list drawn before would re-order under the eye
  const goodsState =
    !city ? (
      <Note tone="neutral">{t('desk.pickCity')}</Note>
    ) : quay.market === undefined || (sales === null && best.loading) ? (
      quay.refusal ? (
        <Note tone="danger">{quay.refusal.sentence}</Note>
      ) : (
        <div className={wide ? 'grid grid-cols-4 gap-3' : 'flex flex-col gap-2'}>
          {Array.from({ length: wide ? 8 : 4 }, (_, i) => (
            <Skeleton key={i} className={wide ? 'h-52 w-full' : 'h-15 w-full'} />
          ))}
        </div>
      )
    ) : rows.length === 0 ? (
      <Note tone="neutral" data-testid="trade-board-empty">
        {t('desk.noBuy')}
      </Note>
    ) : null

  const saleOf = (r: TradeGoodRow) => sales?.get(r.code)
  const holdOpen = picked === HOLD

  // her standing route: only once the routes are open (a door that says "Not open yet" is a dead end, the review's flows finding)
  const routesOpen = useWorld((s) => s.routes?.enabled === true)
  const routeRow = routesOpen ? <RouteFold fleet={fleet} /> : null
  const [ordersOpen, setOrdersOpen] = useState(false)
  const orders = (
    <div className="flex flex-col gap-2">
      <Button {...FOLD} aria-expanded={ordersOpen} onClick={() => setOrdersOpen((o) => !o)} data-testid="command-queue">
        <span className="flex-1 text-left">{t('desk.orders')}</span>
        <Figure value={formatInt(fleet.queue.length)} />
        <FoldMark />
      </Button>
      {ordersOpen && (
        <Unfolded className="flex min-w-0 flex-col gap-2 border-l-2 border-accent pl-3" data-testid="command-queue-page">
          <OrdersBody fleet={fleet} />
        </Unfolded>
      )}
    </div>
  )
  const foot = (
    <div className="flex min-w-0 flex-col gap-3" data-testid="trade-foot">
      {routeRow}
      {orders}
      <WorldEventsLine city={city} onCity={pressCity} near={nearEvent} />
      <GoalCard />
      <FirstVoyageLine />
    </div>
  )
  const toastLine = <TradeToast text={toast} onGone={clearToast} />
  // the goods' order, as chips over them (SortChips: they wrap, never scroll sideways)
  const sortChips = (
    <SortChips
      className="pb-2"
      data-testid="trade-sort"
      label={t('ui.sort')}
      options={TRADE_SORTS.map((id) => ({ id, label: t(id === 'pay' ? 'ui.sortProfit' : id === 'cheap' ? 'ui.sortCheap' : 'ui.sortName') }))}
      value={goodsSort}
      onChange={setGoodsSort}
    />
  )

  if (wide) {
    return (
      <div className={`${scrollRegionClass} pt-4`} data-testid="desk-trade">
        {/* the three share the width by ratio (25rem : 1fr : 23.75rem at 1440), so the stalls keep room for two crates at 1024 */}
        <div className="grid grid-cols-[minmax(16rem,0.8fr)_minmax(0,1fr)_minmax(19rem,0.76fr)] items-start gap-4" data-testid="trade-desk">
          {/* THE PLACE */}
          <section className="flex min-w-0 flex-col gap-3" data-testid="desk-pane-list">
            {picture}
            <CityChips fleet={fleet.id} home={home} city={city} onCity={pressCity} />
            {/* HER FLEET: one strip (her hulls, name, class, state); with several it opens her fleets in place under it */}
            <div className="flex min-w-0 flex-col" data-testid="trade-ship-head">
              {head}
              {fleetList}
              <TradeStatus fleet={fleet} compact board fill />
            </div>
            <Meters fleet={fleet} />
            <PricesClock className="min-h-6" />
            {foot}
          </section>
          {/* THE STALLS: a crate pressed only selects; the bill on the right is always there */}
          <section className="min-w-0" data-testid="trade-board" data-city={city ?? ''} data-docked={here ? 'true' : 'false'}>
            {goodsState === null && sortChips}
            {goodsState ?? (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(7.25rem,1fr))] gap-3" data-testid="trade-goods">
                {rows.map((r) => (
                  <GoodTile key={r.code} r={r} sale={saleOf(r)} bidAt={bidAt} on={picked === r.code} pinned={pinnedCodes.has(r.code)} onPress={() => pressGood(r)} />
                ))}
                <button
                  type="button"
                  aria-pressed={holdOpen}
                  onClick={pressHold}
                  className={`col-span-2 flex min-h-52 flex-col items-center justify-center gap-1 rounded-plate border border-dashed p-3 text-center transition hover:bg-desk-raised ${
                    holdOpen ? 'border-brass shadow-halo ring-1 ring-brass' : 'border-edge'
                  }`}
                  data-testid="trade-hold"
                >
                  <span className="text-ink-muted">
                    <CrateMark />
                  </span>
                  <b className="text-t-body text-ink">{t('desk.sell')}</b>
                  <span className="text-t-caption text-ink-muted">
                    {t('desk.holdRoom')} <b className="tabular-nums text-ink">{holdFigure}</b>
                  </span>
                </button>
              </div>
            )}
          </section>
          {/* THE BILL: always there, always full */}
          <section className="flex min-w-0 flex-col gap-3" data-testid="desk-pane-ticket">
            {holdOpen ? (
              <div className="bv-paper flex flex-col gap-2 p-3" data-testid="trade-hold-bill">
                <h2 className="font-name text-t-heading font-bold">{t('desk.cargo')}</h2>
                {cargo}
              </div>
            ) : (
              (bill ?? (city && quay.market !== undefined && rows.length > 0 ? <Skeleton className="h-[32rem] w-full" /> : null))
            )}
            {toastLine}
          </section>
        </div>
      </div>
    )
  }

  return (
    <div ref={page} className={`${scrollRegionClass} px-0!`} data-testid="desk-trade">
      {picture}
      <div className="flex min-w-0 flex-col gap-3 px-gutter pt-3">
        {fleetList}
        {/* AT SEA: where she is bound (her chip is at the picture's foot). On her state, never on the city in hand, so a chip pressed
            moves nothing under it */}
        {docked === null && (
          <div className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1" data-testid="trade-ship-head">
            <TradeStatus fleet={fleet} compact board />
          </div>
        )}
        <CityChips fleet={fleet.id} home={home} city={city} onCity={pressCity} />
        <PricesClock />
        <section className="flex min-w-0 flex-col" data-testid="trade-board" data-city={city ?? ''} data-docked={here ? 'true' : 'false'}>
          {goodsState === null && sortChips}
          {goodsState ?? (
            <div className="flex min-w-0 flex-col" data-testid="trade-goods">
              {rows.map((r) => (
                <Unfold key={r.code} open={picked === r.code} head={<GoodRow r={r} sale={saleOf(r)} bidAt={bidAt} open={picked === r.code} pinned={pinnedCodes.has(r.code)} onPress={() => pressGood(r)} />}>
                  {bill}
                </Unfold>
              ))}
              <Unfold
                open={holdOpen}
                head={
                  <button type="button" aria-expanded={holdOpen} onClick={pressHold} className={PRESS_ROW_CLASS} data-testid="trade-hold">
                    <span className={`${MARK_PLATE_CLASS} border-dashed`}>
                      <CrateMark />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <b className="text-t-body text-ink">{t('desk.sell')}</b>
                      <span className="text-t-caption text-ink-muted">
                        {t('desk.holdRoom')} <b className="tabular-nums text-ink">{holdFigure}</b>
                      </span>
                    </span>
                    <FoldMark className={holdOpen ? 'rotate-90' : ''} />
                  </button>
                }
              >
                <div className="pt-2" data-testid="trade-hold-bill">
                  {cargo}
                </div>
              </Unfold>
            </div>
          )}
        </section>
        {toastLine}
        <div className="pt-2 pb-4">{foot}</div>
      </div>
    </div>
  )
}

/** A row and, while it is open, what it unfolds into: one frame round both, so the bill reads as the row's. */
function Unfold({ open, head, children }: { open: boolean; head: ReactNode; children: ReactNode }) {
  return open ? (
    // the frame's top edge lies over the row's own place (-1 px for its 1-px edge), so the row it opens round does not move a pixel
    <div className="-mx-2 -mt-px mb-1 rounded-sheet border border-edge px-2 pb-3" data-testid="trade-unfold">
      {head}
      <div className="pt-2">{children}</div>
    </div>
  ) : (
    <>{head}</>
  )
}

/** A good opens on Sell when she carries it (a city that does not list it still bids: world.price_why); else on Buy. */
// WHICH SIDE A GOOD OPENS ON. A good this city does not sell opens on Sell (her cargo at its market). A good it DOES sell opens on Buy,
// carried or not (review 2026-12-06: a good just bought opened on Sell, at Max, under the brass button, and one press sold it back at a
// loss); her Sell is one press away on the bill's switch.
function sideOf(r: TradeGoodRow): 'buy' | 'sell' {
  return r.buy === null ? 'sell' : 'buy'
}

/** Her state as the port draws it: Idle (in port, nothing to do), Loading (orders waiting), At sea. */
function stateOf(f: FleetView): 'idle' | 'loading' | 'sea' {
  const w = whereabouts(f)
  if (w.kind === 'sailing') return 'sea'
  return f.queue.length > 0 ? 'loading' : 'idle'
}

/** What a good's best sale says on its row and its crate: the profit, the city, the time; "no gain" faint. */
function saleWords(sale: BestSale | undefined, nameOf: (c: string) => string): { profit: string | null; where: string | null; time: string | null } {
  if (!sale || sale.port === null || sale.profit === null) return { profit: null, where: null, time: null }
  return {
    profit: (sale.profit > 0 ? '+' : sale.profit < 0 ? MINUS : '') + formatPriceFigure(Math.abs(sale.profit)),
    where: nameOf(sale.port),
    time: sale.days != null ? passageTime(sale.days) : null,
  }
}

/** THE PHONE'S ROW: the crate, the name and its price; the best sale's profit, city and time at the right. */
function GoodRow({ r, sale, bidAt, open, pinned, onPress }: { r: TradeGoodRow; sale: BestSale | undefined; bidAt: string | null; open: boolean; pinned: boolean; onPress: () => void }) {
  const t = useT()
  const sell = useShownSell(r, bidAt)
  const portByCode = useWorld((s) => s.portByCode)
  const w = saleWords(sale, (c) => portNameOf(portByCode, c))
  const pays = sale?.pays === true
  const mastered = useMasteryLevels().mastered(r.code)
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={onPress}
      className={`flex min-h-15 w-full items-start gap-3 py-2 text-left ${open ? '' : 'border-b border-edge'}`}
      data-testid="trade-good"
      data-good={r.code}
      data-buy={r.buy !== null || undefined}
      data-price={r.buy ?? undefined}
      data-sell={r.sell !== null || undefined}
      data-units={r.units}
      data-on={open || undefined}
      data-pinned={pinned || undefined}
    >
      {/* ONE LINE PER ROW (tests/align.spec.ts): every cell's first line sits on the crate's middle, however many lines a cell runs to */}
      <Crate code={r.code} category={r.category} />
      <span className="flex min-w-0 flex-1 flex-col pt-2.75">
        <b className={`text-t-body ${masteredTone(mastered, 'text-ink')} ${KEEP_WORDS_CLASS}`} data-name="" data-testid="trade-good-name" data-mastered={mastered ? 'true' : undefined}>{r.name}</b>
        <span className="text-t-caption text-ink-muted">
          {/* the price is one unit: its word and its figure never part */}
          <span className="whitespace-nowrap">
            {r.buy !== null ? (
              <>
                {t('desk.buy')} <b className="tabular-nums text-ink">{formatPriceFigure(r.buy)}</b>
              </>
            ) : (
              <>
                {t('desk.sell')} <b className="tabular-nums text-ink" data-testid="trade-good-sell">{sell === null ? '—' : formatPriceFigure(sell)}</b>
              </>
            )}
          </span>
          {r.units > 0 && <span className="tabular-nums"> · {t('desk.aboardN', { n: formatInt(r.units) })}</span>}
          {pinned && <span className="text-accent" data-testid="trade-good-pinned"> · {t('prices.pinned')}</span>}
        </span>
      </span>
      {r.buy !== null && w.profit !== null && (
        <span className="flex shrink-0 flex-col items-end pt-2.75 text-right" data-testid="trade-good-sale">
          <b className={`text-t-body tabular-nums ${pays ? 'text-success' : 'text-ink-faint'}`}>{w.profit}</b>
          <span className={`max-w-28 text-t-caption text-ink-muted ${KEEP_WORDS_CLASS}`}>
            {w.where}
            {w.time && ` · ${w.time}`}
          </span>
        </span>
      )}
      <FoldMark className={`mt-3.5 text-ink-muted ${open ? 'rotate-90' : ''}`} />
    </button>
  )
}

/** THE PRICE A CARRIED GOOD SELLS FOR HERE, AS THE BILL PRICES IT (review 2026-12-06, desktop #8 / phone #18: the crate said "Sell —" at
 *  the very port she sails to sell it in, while its bill said "Sell 101"). A city that does not list a good she carries still bids for it
 *  (world.price_why, owner row 231): the bill reads that bid (`sellUnlisted` above), and the crate reads the same read, the same question,
 *  so the two print one figure. `bidAt`: the city in hand's port id when she does not lie there (the bill asks only then), else null. */
function useShownSell(r: TradeGoodRow, bidAt: string | null): number | null {
  const unlisted = bidAt !== null && r.sell === null && r.units > 0 && r.buy === null
  const bid = usePriceWhy(unlisted ? bidAt : null, unlisted ? r.goodId : null)
  return r.sell ?? (unlisted ? (bid.view?.bid ?? null) : null)
}

/** THE DESK'S CRATE: the good's crate, name, price, and its best sale (profit, city, time). Lit when it is the bill's. */
function GoodTile({ r, sale, bidAt, on, pinned, onPress }: { r: TradeGoodRow; sale: BestSale | undefined; bidAt: string | null; on: boolean; pinned: boolean; onPress: () => void }) {
  const t = useT()
  const sell = useShownSell(r, bidAt)
  const portByCode = useWorld((s) => s.portByCode)
  const w = saleWords(sale, (c) => portNameOf(portByCode, c))
  const pays = sale?.pays === true
  const mastered = useMasteryLevels().mastered(r.code)
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onPress}
      className={`flex min-h-52 min-w-0 flex-col items-center gap-0.5 rounded-plate border bg-desk p-3 text-center transition hover:bg-desk-raised ${
        on ? 'border-brass shadow-halo ring-1 ring-brass' : 'border-edge'
      }`}
      data-testid="trade-good"
      data-good={r.code}
      data-buy={r.buy !== null || undefined}
      data-price={r.buy ?? undefined}
      data-sell={r.sell !== null || undefined}
      data-units={r.units}
      data-on={on || undefined}
      data-pinned={pinned || undefined}
    >
      {/* the crate, with her count aboard on its corner (a number: no line of its own, so a carried good's tile stands level with the rest) */}
      <span className="relative mb-2">
        <Crate code={r.code} category={r.category} size="lg" />
        {r.units > 0 && (
          <span
            className="absolute -top-1.5 -right-3 rounded-chip bg-accent px-1.5 text-t-caption font-bold tabular-nums text-night-deep"
            aria-label={t('desk.aboardN', { n: formatInt(r.units) })}
            data-testid="trade-good-aboard"
          >
            {formatInt(r.units)}
          </span>
        )}
        {/* her pin, on the crate's other corner (a mark: no line of its own) */}
        {pinned && (
          <span className="absolute -top-1.5 -left-3 flex h-5 w-5 items-center justify-center rounded-chip bg-surface text-accent ring-1 ring-accent" role="img" aria-label={t('prices.pinned')} data-testid="trade-good-pinned">
            <Icon name="tag" size={12} />
          </span>
        )}
      </span>
      {/* EVERY TILE HOLDS THE SAME LINES (two for the name, one for the price, two for the city, one for the time), so Buy, profit, city and
          time stand on one line across a row, whether a name or a city runs to one line or two */}
      <b className={`flex min-h-10 items-center justify-center text-t-label ${masteredTone(mastered, 'text-ink')} ${KEEP_WORDS_CLASS}`} data-name="" data-testid="trade-good-name" data-mastered={mastered ? 'true' : undefined}>{r.name}</b>
      <span className="text-t-caption text-ink-muted">
        {r.buy !== null ? t('desk.buy') : t('desk.sell')}{' '}
        <b className="tabular-nums text-ink" data-testid={r.buy !== null ? undefined : 'trade-good-sell'}>{r.buy !== null ? formatPriceFigure(r.buy) : sell === null ? '—' : formatPriceFigure(sell)}</b>
      </span>
      {r.buy !== null && w.profit !== null && (
        <span className="mt-auto flex flex-col items-center pt-2" data-testid="trade-good-sale">
          <b className={`text-t-heading tabular-nums ${pays ? 'text-success' : 'text-ink-faint'}`}>{w.profit}</b>
          <span className={`flex min-h-9 items-start justify-center text-t-caption text-ink-muted ${KEEP_WORDS_CLASS}`}>{w.where}</span>
          <span className="text-t-caption tabular-nums text-ink-muted">{w.time ?? ' '}</span>
        </span>
      )}
    </button>
  )
}

function CrateMark() {
  return (
    <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8l8-4 8 4v8l-8 4-8-4V8zM4 8l8 4 8-4M12 12v8" />
    </svg>
  )
}

/** HER HOLD, SUPPLIES AND CREW: three thick bars on the desk, word over figure (b-port.md: brass for load, green for condition). */
function Meters({ fleet }: { fleet: FleetView }) {
  const t = useT()
  const used = fleetHoldUsed(fleet)
  const total = fleetHoldTotal(fleet)
  const crew = fleetCrew(fleet)
  // the supplies' bar is her stores space, what is in it of how much (0345); a fleet with no stores space has the figure alone
  const space = fleetStoresSpace(fleet)
  const meter = (key: string, mark: 'hold' | 'cask' | 'crew', label: string, figure: string, pct: number | null, tone: 'accent' | 'success' | 'danger') => (
    <div className="flex flex-col gap-1.5" data-testid={`trade-meter-${key}`}>
      <span className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-t-label text-ink-muted">
          <MeterMark name={mark} />
          {label}
        </span>
        <b className="text-t-body tabular-nums text-ink">{figure}</b>
      </span>
      {pct !== null && <Bar pct={pct} tone={tone} size="tall" label={label} />}
    </div>
  )
  return (
    <div className="flex flex-col gap-3" data-testid="command-line">
      {meter('hold', 'hold', t('desk.holdRoom'), formatOfTotal(used, total), total > 0 ? (used / total) * 100 : 0, 'accent')}
      {meter('supplies', 'cask', t('desk.supplies'), formatVoyageDays(fleet.endurance_days), space && space.capT > 0 ? (space.aboardT / space.capT) * 100 : null, 'success')}
      {meter('crew', 'crew', t('desk.crewWord'), formatOfTotal(crew.aboard, crew.max), crew.max > 0 ? (crew.aboard / crew.max) * 100 : 0, crew.short > 0 ? 'danger' : 'success')}
    </div>
  )
}

/** HER ORDERS, folded open: the queue (an order pressed: its route on a small map, and its estimate, under it — row 217), the insured
 *  voyages, the ship. */
function OrdersBody({ fleet }: { fleet: FleetView }) {
  const cancel = useWorld((s) => s.cancel)
  const clearQueue = useWorld((s) => s.clear)
  const [pick, setPick] = useState<OrderPick | null>(null)
  return (
    <>
      <Queue
        fleet={fleet}
        onCancel={(position) => cancel(fleet.id, position)}
        onClear={() => clearQueue(fleet.id)}
        picked={pick?.kind === 'order' ? pick.id : pick?.kind === 'voyage' ? 'voyage' : null}
        onPick={setPick}
      />
      {pick && <TradeMap fleet={fleet} plan={null} pick={pick} onClose={() => setPick(null)} scrollOnPick={false} city={null} onCity={NO_CITY} />}
      <InsuredVoyages />
      <ShipInfo fleet={fleet} />
    </>
  )
}
