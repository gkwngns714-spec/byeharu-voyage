import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { createPortal } from 'react-dom'
import { DetailPage, InFold, Note, Skeleton, useBackLayer, useFoldSlot } from '../components/ui'
import { alongsideAt, cargoPort, fleetCargoByCode } from '../domain/fleet'
import { useCommandDraft } from '../domain/order'
import { buildingTier, hasBuilding } from '../domain/port'
import { tradeRows } from '../domain/market'
import type { PlanDraft } from '../domain/plan'
import { PORT_FACES } from '../live/cityFaces'
import { PortAcademy } from '../live/PortAcademy'
import { PortInn } from '../live/PortInn'
import { PortTrade } from '../live/PortTrade'
import { PortWorkstation } from '../live/PortWorkstation'
import { PortYard } from '../live/PortYard'
import { useYardAsk } from '../live/yardAsk'
import { useTradeFace } from '../live/tradeFace'
import { useBestSales, usePriceWhy } from '../live/useDesk'
import { usePortMarket } from '../live/usePortMarket'
import { portNameOf, useWorld } from '../live/worldStore'
import type { FleetView, SnapshotPort } from '../lib/rpc'
import { useT } from '../lib/i18n'
import type { DeskLayout } from '../features/command/DeskFrame'
import { Invest } from '../features/command/invest/Invest'
import { Report } from '../features/command/report/Report'
import { AllMoves } from '../features/city/board/HqBoard'
import { Queue } from '../features/command/Queue'
import { RouteFold } from '../features/command/RouteFold'
import { HoldGoods } from '../features/command/buysell/HoldGoods'
import { TradePanel } from '../features/command/buysell/TradePanel'
import { BasketSheet } from '../features/command/buysell/BuyBasket'
import { sheetWords, type SheetDone } from '../features/command/buysell/useSellSheet'
import { saleChoices } from '../features/command/buysell/saleChoice'
import { doneWords, type TradeDone } from '../features/command/buysell/tradeDone'
import { TradeToast } from '../live/TradeToast'
import { useDeskPlan } from '../features/command/plans/planDraft'
import { useTripBoard } from '../features/command/plans/useTripBoard'
import { AssignSheet, WorkerSheet } from '../features/city/corp/AssignSheet'
import { PlaceFace } from '../features/city/PlaceFace'
import { PLACE_WORD } from '../features/city/placeWords'
import { BerthSend } from '../features/city/board/BerthSend'
import { AwayRecords } from './AwayRecords'
import { askKey, askOfParams, HQ_ASK_FIELDS, openHq, useHqPlace, type HqAsk } from './hqPlace'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE SHEETS OVER HQ (2026-11-24, docs/design/simplify-2026-11-24.md S1; the one door is hqPlace.ts `openHq`)
// IN THE SHELL, NOT IN A SCREEN: it composes the faces of two screens (features/city's HQ and features/command's desk parts), and no
// screen may import another (tests/sections.spec.ts); the shell may use any screen.
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// A press on HQ opens its activity HERE, over HQ, never on another tab: the existing face composed, nothing rewritten —
//   place             one of the quay's five doors (features/city/PlaceFace.tsx), folded directly under HQ's picture;
//   invest / report   the Office's two faces (Invest.tsx, Report.tsx), their parts one under the other in a DetailPage;
//   yard              PortYard of that city, a hull's sheet open when the card named one;
//   craft             PortWorkstation of that city (its Craft), for her fleet lying there;
//   academy           PortAcademy: the captain studies and their queue;
//   inn               PortInn of that city, for her fleet lying there;
//   requests          the city's market on its Requests face (PortTrade), where a request is fulfilled;
//   trade             THE trade sheet (TradePanel), composed by its props: Buy / Sell where she lies, Sail & buy / Sail & sell
//                     elsewhere, and a best sale's trip (bought here, sold there) at the units the card was priced for;
//   fleet             her cargo and where it sells (HoldGoods), her route (RouteFold), her orders (Queue).
//   assign / worker   H1 (docs/design/hq-corp-2026-11-24.md C3): the one Assign sheet for a worker, and a worker's own sheet
//                     (features/city/corp/AssignSheet.tsx).
// Each is a layer (useBackLayer): its back arrow, Escape and the browser's back close it, and HQ under it is as it was.

/** The desk's parts, one under the other: a face of the desk read in a sheet. */
const stack: DeskLayout = (p) => (
  <div data-testid={p.testid} className="flex flex-col gap-4" {...p.marks}>
    {(p.order ?? ['list', 'main', 'side']).map((k) => (
      <div key={k} className="min-w-0">
        {p[k]}
      </div>
    ))}
  </div>
)

/** The packed column a page's content stands in (CityFace's own measure). */
function PageBody({ children }: { children: ReactNode }) {
  return <div className="mx-auto w-full max-w-2xl">{children}</div>
}

const faceWord = (id: 'building_yard' | 'workstation' | 'academy') => PORT_FACES.find((f) => f.id === id)!.label

/** HQ's sheet host: mounted once by the screen it stands over. */
export function HqSheet() {
  const t = useT()
  const ask = useHqPlace((s) => s.ask)
  const back = useHqPlace((s) => s.back)
  const close = useHqPlace((s) => s.close)
  const clear = useHqPlace((s) => s.clear)
  const portByCode = useWorld((s) => s.portByCode)
  const [params, setParams] = useSearchParams()
  const [toast, setToast] = useState<string | null>(null)
  const clearToast = useCallback((was: string) => setToast((now) => (now === was ? null : now)), [])

  // A LINK'S SHEET (hqPlace.ts `hqHref`): opened once, and its fields leave the URL, so the URL stays HQ's own
  useEffect(() => {
    const a = askOfParams(params)
    if (!a) return
    const next = new URLSearchParams(params)
    for (const k of HQ_ASK_FIELDS) next.delete(k)
    setParams(next, { replace: true })
    openHq(a)
  }, [params, setParams])
  // HQ left: nothing stands over it when it comes back
  useEffect(() => () => useHqPlace.getState().clear(), [])

  const done = (d: TradeDone) => setToast(doneWords(t, d, (c) => portNameOf(portByCode, c)))
  // the basket's press (a buy where she lies: owner row 408, one way to buy), said as Trade says it
  const bought = (d: SheetDone) => setToast(sheetWords(t, d))

  return (
    <>
      {/* A TRADE PRESSED INSIDE A DOOR'S FOLD (the Market's Buy) unfolds INSIDE that fold, under the press, and the fold stays: it used
          to replace it, and the fold going gave back the scroll it found when it opened (the top), so the press threw HQ up the glass.
          One keyed list, so the door's fold is the same fold before the trade, under it, and after it closes. The door's own arrow
          closes the door, the trade in it with it. */}
      {[...(ask?.sheet === 'trade' && back ? [back] : []), ...(ask ? [ask] : [])].map((a) => (
        <AskSheet key={askKey(a)} ask={a} onClose={a === ask ? close : clear} onDone={done} onBought={bought} />
      ))}
      <TradeToast text={toast} onGone={clearToast} />
    </>
  )
}

function AskSheet({ ask, onClose, onDone, onBought }: { ask: HqAsk; onClose: () => void; onDone: (d: TradeDone) => void; onBought: (d: SheetDone) => void }) {
  const t = useT()
  const fleets = useWorld((s) => s.fleets)
  const portByCode = useWorld((s) => s.portByCode)
  const draft = useCommandDraft((s) => s.fleetId)
  const port = 'port' in ask ? (portByCode[ask.port] ?? null) : null
  // the fleet named, else one of hers lying at that city (the one in hand first), else none: a read-only face
  const named = 'fleet' in ask && ask.fleet ? (fleets.find((f) => f.id === ask.fleet) ?? null) : null
  const lying = port ? (alongsideAt(fleets, port.code, draft).docked[0] ?? null) : null
  const fleet = named ?? lying

  switch (ask.sheet) {
    case 'place':
      return port ? (
        <DetailPage title={t(PLACE_WORD[ask.place])} onClose={onClose} data-testid="hq-sheet-place">
          <PlaceFace place={ask.place} port={port} />
        </DetailPage>
      ) : null
    case 'invest': {
      const inHand = fleets.find((f) => f.id === draft) ?? fleets[0] ?? null
      return (
        <DetailPage title={t('command.f_invest')} onClose={onClose} data-testid="hq-sheet-invest">
          {inHand ? <Invest fleet={inHand} layout={stack} /> : <Note tone="neutral">{t('hq.noFleet')}</Note>}
        </DetailPage>
      )
    }
    case 'report':
      return (
        <DetailPage title={t('command.f_report')} onClose={onClose} data-testid="hq-sheet-report">
          <Report layout={stack} />
        </DetailPage>
      )
    case 'away':
      return <AwayRecords onClose={onClose} />
    case 'moves':
      return (
        <DetailPage title={t('hq.moves')} onClose={onClose} data-testid="hq-sheet-moves">
          {/* the page's whole width, not PageBody's 672 px (the review of 2026-11-30: at 1,440 two narrow columns turned "Quicksilver to
              Sanlucar de Barrameda" on three lines beside 330 px of empty glass each side); the cards stand as HQ's Best moves do */}
          <AllMoves />
        </DetailPage>
      )
    case 'yard':
      return port ? <YardSheet port={port} fleet={fleet} hull={ask.hull ?? null} onClose={onClose} /> : null
    case 'craft':
      return port ? (
        <DetailPage title={faceWord('workstation')} word={port.name} onClose={onClose} data-testid="hq-sheet-craft">
          <PageBody>
            {hasBuilding(port, 'workstation') ? (
              <PortWorkstation portId={port.id} fleet={lying} tier={buildingTier(port, 'workstation')} />
            ) : (
              <Note tone="neutral">{t('city.noCraft')}</Note>
            )}
          </PageBody>
        </DetailPage>
      ) : null
    case 'academy':
      return (
        <DetailPage title={faceWord('academy')} onClose={onClose} data-testid="hq-sheet-academy">
          <PageBody>
            <PortAcademy />
          </PageBody>
        </DetailPage>
      )
    case 'inn':
      return port ? (
        <DetailPage title={t('city.inn')} word={port.name} onClose={onClose} data-testid="hq-sheet-inn">
          <PageBody>{hasBuilding(port, 'inn') ? <PortInn port={port} alongside={fleet} /> : <Note tone="neutral">{t('city.noInn')}</Note>}</PageBody>
        </DetailPage>
      ) : null
    case 'requests':
      return port ? <RequestsSheet port={port} fleet={fleet} onClose={onClose} /> : null
    case 'trade':
      return port && named ? <TradeSheet ask={ask} fleet={named} onClose={onClose} onDone={onDone} onBought={onBought} /> : null
    case 'fleet':
      return named ? <FleetSheet fleet={named} route={ask.route ?? false} onClose={onClose} /> : null
    case 'assign':
      return <AssignSheet ask={ask} onClose={onClose} />
    case 'worker':
      return <WorkerSheet worker={ask.worker} onClose={onClose} />
  }
}

/** The yard of that city; a hull named by the card has its sheet opened by the yard itself (PortYard reads `useYardAsk`). */
function YardSheet({ port, fleet, hull, onClose }: { port: SnapshotPort; fleet: FleetView | null; hull: string | null; onClose: () => void }) {
  const t = useT()
  useEffect(() => {
    if (hull) useYardAsk.getState().ask(hull)
  }, [hull])
  return (
    <DetailPage title={faceWord('building_yard')} word={port.name} onClose={onClose} data-testid="hq-sheet-yard">
      <PageBody>
        {hasBuilding(port, 'building_yard') ? (
          <PortYard portId={port.id} fleet={fleet} tier={buildingTier(port, 'building_yard')} />
        ) : (
          <Note tone="neutral">{t('city.noYard')}</Note>
        )}
      </PageBody>
    </DetailPage>
  )
}

/** The city's market turned to its Requests (where a request is fulfilled); a price pressed there opens the trade sheet. */
function RequestsSheet({ port, fleet, onClose }: { port: SnapshotPort; fleet: FleetView | null; onClose: () => void }) {
  const t = useT()
  const quay = usePortMarket(port.id)
  const turnTo = useTradeFace((s) => s.turnTo)
  useEffect(() => turnTo('requests'), [turnTo])
  return (
    <DetailPage title={t('city.jobsHeading')} word={port.name} onClose={onClose} data-testid="hq-sheet-requests">
      <PageBody>
        {!fleet ? (
          <Note tone="neutral">{t('hq.noFleet')}</Note>
        ) : quay.market === undefined ? (
          quay.refusal !== null ? (
            <Note tone="danger" code={quay.refusal.code} figures={quay.refusal.figures}>
              {quay.refusal.sentence}
            </Note>
          ) : (
            <Skeleton className="h-28 w-full" />
          )
        ) : (
          <PortTrade
            goods={quay.market.goods}
            fleet={fleet}
            port={port}
            onTrade={(good, side) => openHq({ sheet: 'trade', port: port.code, fleet: fleet.id, good: good.code, side })}
          />
        )}
      </PageBody>
    </DetailPage>
  )
}

/** A fleet's sheet: her cargo (a row pressed sells it there), her route, her orders. Asked from her row's Route, the route stands
 *  first (its row opens the route's own page). */
function FleetSheet({ fleet, route, onClose }: { fleet: FleetView; route: boolean; onClose: () => void }) {
  const t = useT()
  const cancel = useWorld((s) => s.cancel)
  const clearQueue = useWorld((s) => s.clear)
  const routeRow = (
    <div className="mb-4" data-testid="hq-sheet-fleet-route">
      <RouteFold fleet={fleet} />
    </div>
  )
  // LYING IDLE IN PORT (docked, no orders): her fold is the thing to do, Send, and only what she holds; no empty route, no empty orders
  const idle = fleet.status === 'DOCKED' && fleet.queue.length === 0
  const holds = fleetCargoByCode(fleet)
  const laden = Object.values(holds).some((n) => n > 0)
  return (
    <DetailPage title={fleet.name} onClose={onClose} data-testid="hq-sheet-fleet">
      <PageBody>
        {/* an idle fleet's fold is never a dead end: her best sale from there, and Send */}
        {idle && <BerthSend fleet={fleet} />}
        {route && routeRow}
        {(!idle || laden) && (
          <>
            <h2 className="pb-1 text-t-caption text-ink-faint">{t('hq.cargo')}</h2>
            <HoldGoods
              fleet={fleet}
              city={null}
              picked={null}
              onSell={(city, good) => openHq({ sheet: 'trade', port: city, fleet: fleet.id, good, side: 'sell' })}
              onTrade={(city, good, side) => openHq({ sheet: 'trade', port: city, fleet: fleet.id, good, side })}
            />
          </>
        )}
        {!route && !idle && <div className="mt-4">{routeRow}</div>}
        {!idle && (
          <>
            <h2 className="pb-1 text-t-caption text-ink-faint">{t('hq.orders')}</h2>
            <Queue fleet={fleet} onCancel={(position) => cancel(fleet.id, position)} onClear={() => clearQueue(fleet.id)} />
          </>
        )}
      </PageBody>
    </DetailPage>
  )
}

/** THE trade sheet: TradePanel composed by its props, as the desk composes it (Trade.tsx), for one ask. A docked tray: a bottom
 *  sheet on a phone, the side panel on a wide glass; its ✕, Escape and the browser's back close it. */
function TradeSheet({
  ask,
  fleet,
  onClose,
  onDone,
  onBought,
}: {
  ask: Extract<HqAsk, { sheet: 'trade' }>
  fleet: FleetView
  onClose: () => void
  onDone: (d: TradeDone) => void
  onBought: (d: SheetDone) => void
}) {
  // the tray's ✕ is the sheet's own back (useBackLayer.ts): the close comes on the step back, never beside it
  const back = useBackLayer(onClose)
  const portByCode = useWorld((s) => s.portByCode)
  const goodByCode = useWorld((s) => s.goodByCode)
  const plan = useDeskPlan((s) => s.plan)
  const openPlan = useDeskPlan((s) => s.open)

  // A BEST SALE (the board's card, Trade.tsx `pressBest`): her cargo is sold at its city; else the trip, bought here and sold there
  const sale = ask.best ?? null
  const onBoard = sale?.basis === 'on_board' && sale.port !== null
  const city = onBoard && sale?.port ? sale.port : ask.port
  const side = onBoard ? 'sell' : ask.side
  const cityPort = portByCode[city] ?? null
  const here = cargoPort(fleet) === city   // 0497: docked there, or a wreck lying there (her cargo is landed where she lies)
  const quay = usePortMarket(cityPort?.id ?? null)
  const aboard = useMemo(() => fleetCargoByCode(fleet), [fleet])
  const rows = useMemo(() => tradeRows(quay.market?.goods ?? [], aboard, goodByCode), [quay.market, aboard, goodByCode])
  const row = rows.find((r) => r.code === ask.good) ?? null

  // a carried good the city's quay does not list is bid for by world.price_why (owner row 231)
  // 0497: here too (a wreck's coral at a quay that does not list coral: the server buys it there, cmd.do_sell, and the sheet drew nothing)
  const sellUnlisted = side === 'sell' && row !== null && row.sell === null && row.units > 0
  const bid = usePriceWhy(sellUnlisted ? (cityPort?.id ?? null) : null, row?.goodId ?? null)
  const price = row ? (side === 'buy' ? row.buy : (row.sell ?? (sellUnlisted ? (bid.view?.bid ?? null) : null))) : null
  const best = useBestSales(fleet.id, fleet.version, cityPort?.id ?? null)
  const pickedSale = row && best.view?.port === city ? best.view.goods.find((g) => g.good === row.code) : undefined

  // THE TRIP: a best sale's (0348) at the units it was priced for, to the place chosen (P1); a city she is not at, one-ended
  const [sellAt, setSellAt] = useState<{ port: string; units: number } | null>(() =>
    sale && !onBoard && sale.port !== null ? { port: sale.port, units: sale.units ?? 0 } : null,
  )
  const also = sale && sellAt && sellAt.port === sale.port && sale.top ? { ...sale.top, with: sellAt.units, on: true } : null
  const want: PlanDraft | null =
    row && sellAt
      ? { good: row.code, buyAt: city, sellAt: sellAt.port, units: sellAt.units, max: null, min: null, insure: false, also }
      : row && !here
        ? { good: row.code, buyAt: side === 'buy' ? city : null, sellAt: side === 'sell' ? city : null, units: null, max: null, min: null, insure: false }
        : null
  const matches = (p: PlanDraft | null, w: PlanDraft) => p !== null && p.good === w.good && p.buyAt === w.buyAt && p.sellAt === w.sellAt
  const tripPlan = want && matches(plan, want) ? plan : null
  useEffect(() => {
    if (want && !matches(plan, want)) openPlan(want)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `want` is rebuilt every render; its three keys are the dependency
  }, [want?.good, want?.buyAt, want?.sellAt, plan, openPlan])
  const trip = useTripBoard(fleet, tripPlan)
  const choices = useMemo(() => (sellAt ? saleChoices(trip.board, city, sellAt.port, pickedSale?.port ?? null) : null), [sellAt, trip.board, city, pickedSale])
  const choose = (to: string) => {
    if (!sellAt || to === sellAt.port) return
    setSellAt({ port: to, units: tripPlan?.units ?? sellAt.units })
  }

  // ON HQ THE TRADE UNFOLDS IN PLACE (owner 2026-12-01, components/ui/foldPlace.ts): the tray in flow under the price pressed
  const slot = useFoldSlot()
  // what the market last read as: a price step asks the basket's bill again (live/useTradeEach.ts)
  const stamp = useMemo(() => String((quay.market?.goods ?? []).reduce((n, g) => n + g.mid, 0)), [quay.market])
  if (!row || !row.goodId || price === null) return null
  // A BUY WHERE SHE LIES IS THE BASKET'S (owner row 408, 2026-12-08: "Buy paths = basket only"): the good pressed is put in her basket
  // for this port, and the basket stands over the good's bill with its one press. The same basket Trade's Buy face fills.
  const basket =
    side === 'buy' && here && !sellAt ? <BasketSheet fleet={fleet} port={city} rows={rows} good={row.code} stamp={stamp} onDone={onBought} /> : undefined
  const panel = (
    <PanelBox folded={slot !== null}>
      <TradePanel
        key={`${city}:${row.code}:${side}:${here && !sellAt ? 'here' : 'trip'}:${sellAt?.port ?? ''}`}
        side={side}
        fleet={fleet}
        city={city}
        good={{
          good_id: row.goodId,
          code: row.code,
          name: row.name,
          category: row.category,
          rarity: row.row?.rarity,
          class: row.row?.class ?? goodByCode[row.code]?.class,
          price,
        }}
        market={row.row}
        docked={here && !sellAt}
        sellAt={sellAt?.port ?? null}
        noGain={side === 'buy' && pickedSale !== undefined && !pickedSale.pays && !pickedSale.short}
        trip={trip}
        mode={slot ? 'inline' : 'docked'}
        basket={basket}
        choices={choices}
        onChoose={choose}
        onClose={back}
        onDone={(d) => {
          onDone(d)
          // a trip sent: she has left, the sheet goes; a trade where she lies keeps the sheet, for the next lot
          if (d.sailTo !== null) back()
        }}
      />
    </PanelBox>
  )
  return slot ? createPortal(panel, slot) : panel
}

/** The trade's box: unfolded in place on HQ (InFold: under what was pressed; HQ's scroll given back on close), else the plain holder. */
function PanelBox({ folded, children }: { folded: boolean; children: ReactNode }) {
  return folded ? (
    <InFold data-testid="hq-sheet-trade" data-detail-fold="" className="my-3">
      {children}
    </InFold>
  ) : (
    <div data-testid="hq-sheet-trade">{children}</div>
  )
}
