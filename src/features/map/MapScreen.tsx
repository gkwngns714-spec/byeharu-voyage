import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { FleetView, PortMerchant, SnapshotPort, TrafficFleet } from '../../lib/rpc'
import type { SeaNav } from '../../lib/sea'
import { pointToken } from '../../domain/passage'
import { zoneAt } from '../../domain/seas'
import { useCommandDraft } from '../../domain/order'
import { useShellState } from '../../app/shellState'
import { portNationOf, useWorld } from '../../live/worldStore'
import { useShipPath } from '../../live/useShipPath'
import { useMerchantsHere } from '../../live/useMerchantsHere'
import { merchantParts } from '../../live/merchantLine'
import { worldLoadSteps } from '../../live/loadSteps'
import { CargoSheet } from '../../live/CargoSheet'
import { NavySheet } from '../../live/NavySheet'
import { PirateSheet } from '../../live/PirateSheet'
import { MerchantSheet } from '../../live/MerchantSheet'
import { FightSheet } from '../../live/FightSheet'
import { BattleScreen } from '../../live/battle/BattleScreen'
import { JoinBar } from '../../live/battle/JoinBar'
import { RouteEditor } from '../../live/RouteEditor'
import { fleetsAtPort, fleetsBoundFor, loopD, onDrawnLand, PlaceLine, portFogState, toggleSelection, type MapSelection } from '../../chart'
import { CHART_WIDTH } from '../../lib/geo'
import { Button, DeskTraySlot, DetailPage, LoadMeter, useBackLayer, type TraySlot } from '../../components/ui'
import { useT } from '../../lib/i18n'
import { ChartMessage } from './ChartMessage'
import { ChartStage } from './ChartStage'
import { CityHarbour } from './CityHarbour'
import { FleetPlates } from './FleetPlates'
import { planPlates, type PlateSize } from './fleetPlateBoxes'
import { FleetRoster } from './FleetRoster'
import { PlaceOrder } from './PlaceOrder'
import { PortLine } from './placeLine'
import { RouteBar } from './RouteBar'
import { RoutePill } from './RoutePill'
import { routeOnGlass, type OrderCourse } from './orderCourse'
import { useChartTap } from './useChartTap'
import { useGoToTaker } from './useGoToTaker'
import { useMapLayers } from './useMapLayers'
import { useMapModel, useTapRef } from './useMapModel'
import { useMerchantCards } from './useMerchantCards'
import { useRouteMode } from './useRouteMode'
import { VoyageTray } from './VoyageTray'
import { ZoneTray } from './ZoneTray'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// MAP — one ink chart on paper, and the order beside it (2026-12-03, docs/design/renewal-2026-12-03/b-port.md).
//
// THE PAGE IS TWO PARTS, AND NEITHER COVERS THE OTHER. The chart (ChartStage.tsx) fills what is left; the ORDER AREA is a fixed
// strip under it on a phone and a fixed column beside it on a desktop. A press on the chart only changes what the order area
// names: a harbour's order (PlaceOrder.tsx), her fleet, a merchant's card, a battle, a sea; with nothing chosen, her fleets.
// Back closes what was chosen. Nothing slides in, nothing docks, nothing follows the scroll (the review: choosing a harbour on a
// phone covered the whole map).
//
//   NOTHING IN `features/map` MAY PICK AN ARGUMENT, BOUND A QUANTITY, OR JUDGE AN ORDER. One composer, one grammar, one judge
// (`cmd.preview`, run and rolled back), one issue path; the send flow (useSendFleet.ts) is a second CALLER of each.
//
// THE PARTS: the chart's data (useMapModel), the layers (useMapLayers), route mode (useRouteMode), the pressed ship's card
// (useMerchantCards), the tap (useChartTap), go-to (useGoToTaker); the chart (ChartStage) and her named fleets on it (FleetPlates);
// the order area (below). This file holds the one selection and composes them.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

const NO_TRAFFIC: readonly TrafficFleet[] = []
const NO_MERCHANTS: readonly PortMerchant[] = []

/** The order area's frame: a fixed strip under the chart on a phone, a fixed column beside it from `lg`. Its size never changes. */
const ORDER_AREA =
  // ON A SHORT PHONE the strip gives up height first (to 11 rem; its body scrolls, its Send stays at its foot), so the chart
  // stays at least as tall as it is wide (CHART_AREA): a squat chart would show the whole world as a band with empty paper
  // above and below it (chartView.ts `maxSpanX`).
  'relative flex h-[18.5rem] min-h-[11rem] shrink lg:shrink-0 flex-col overflow-hidden border-t border-plate-edge bg-surface lg:h-auto lg:w-[24rem] lg:border-t-0 lg:border-l ' +
  // A PHONE ON ITS SIDE has no height for a strip: the order stands beside the chart, as on a desktop.
  '[@media(orientation:landscape)_and_(max-height:35rem)]:h-auto [@media(orientation:landscape)_and_(max-height:35rem)]:w-[20rem] [@media(orientation:landscape)_and_(max-height:35rem)]:border-t-0 [@media(orientation:landscape)_and_(max-height:35rem)]:border-l'
/** The chart's place: what the order leaves, and on a phone held upright a little taller than wide (chartView.ts `maxSpanX` reads a square glass as a wide one). */
const CHART_AREA = 'relative min-h-0 flex-1 max-lg:portrait:min-h-[calc(100vw+1rem)]'
/** The page: the chart and the order, a column on a phone held upright, a row on a desktop or a phone on its side. */
const MAP_PAGE = 'flex h-full w-full flex-col lg:flex-row [@media(orientation:landscape)_and_(max-height:35rem)]:flex-row'

export function MapScreen() {
  const t = useT()
  const phase = useWorld((s) => s.phase)
  const fatal = useWorld((s) => s.fatal)
  const snapshot = useWorld((s) => s.snapshot)
  const seaNav = useWorld((s) => s.seaNav)
  const fleets = useWorld((s) => s.fleets)
  const readAt = useWorld((s) => s.readAt)
  const trafficReadAt = useWorld((s) => s.trafficReadAt)
  // THE MERCHANTS (0099): read on the shell's beat while this screen is up — the one seam a screen has into the cadence.
  const traffic = useWorld((s) => s.traffic)
  const wantTraffic = useWorld((s) => s.wantTraffic)
  useEffect(() => wantTraffic(), [wantTraffic])

  // THE LOADING METER (owner row 255): the world's three steps (live/loadSteps.ts) and this screen's own read, the first roster of
  // the ships at sea. It stands ON the chart's place, so it moves nothing when it goes.
  const boot = useWorld((s) => s.boot)
  const asked = useWorld((s) => s.trafficWanted > 0)
  const world = worldLoadSteps(t, boot)
  const ships = { id: 'ships', label: t('map.loadShips'), done: traffic !== null }
  const steps = asked || world.some((s) => !s.done) ? [...world, ships] : world
  const up = phase === 'ready' && snapshot !== null && seaNav !== null

  return (
    <div className={MAP_PAGE} data-testid="map-screen">
      {phase === 'failed' ? (
        <div className={CHART_AREA}>
          <ChartMessage refusal={fatal} />
        </div>
      ) : up ? (
        <MapChart
          ports={snapshot.ports}
          seaNav={seaNav}
          fleets={fleets}
          traffic={traffic?.enabled ? traffic.fleets : NO_TRAFFIC}
          readAt={readAt}
          trafficReadAt={trafficReadAt}
          meter={<LoadMeter steps={steps} className="w-56 max-w-[calc(100%-7rem)] rounded-chip bg-surface/90 px-3 shadow-sheet" data-testid="map-load" />}
        />
      ) : (
        <>
          <div className={CHART_AREA}>
            <ChartMessage refusal={null} />
            <MeterHost>
              <LoadMeter steps={steps} className="w-56 max-w-[calc(100%-7rem)] rounded-chip bg-surface/90 px-3 shadow-sheet" data-testid="map-load" />
            </MeterHost>
          </div>
          <aside className={ORDER_AREA} data-testid="map-order" />
        </>
      )}
    </div>
  )
}

function MeterHost({ children }: { children: ReactNode }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-3 z-20 flex justify-center" data-testid="map-load-host">
      {children}
    </div>
  )
}

function MapChart({
  ports: snapshotPorts,
  seaNav,
  fleets: fleetViews,
  traffic: trafficRows,
  readAt,
  trafficReadAt,
  meter,
}: {
  ports: readonly SnapshotPort[]
  /** The served navigable-water grid — the tap-on-open-water snap reads it (0039). */
  seaNav: SeaNav
  fleets: readonly FleetView[]
  /** Merchant fleets (0099) — never in `fleets`, so nothing about YOUR fleets sees one. */
  traffic: readonly TrafficFleet[]
  readAt: number | null
  /** When the merchants landed — their own drift instant (see `buildChartModel`). */
  trafficReadAt: number | null
  meter: ReactNode
}) {
  const t = useT()
  // THE ONE CLOCK (src/app/shellState.ts): it ticks a countdown's wording and the drift.
  const { nowMs } = useShellState()
  // WHICH HULL IS IN HAND is `domain/order`'s draft, app-wide; pressing a fleet here points it.
  const selectFleet = useCommandDraft((s) => s.selectFleet)

  // THE ONE SELECTION: what the order area names. Back closes it (useBackLayer: one step on the history while something is chosen).
  const [selection, setSelection] = useState<MapSelection>(null)
  useBackLayer(() => setSelection(null), selection !== null)
  const selectOwn = useCallback(
    (id: string) => {
      selectFleet(id)
      setSelection({ kind: 'fleet', id })
    },
    [selectFleet],
  )

  const route = useRouteMode(fleetViews, () => setSelection(null), selectOwn)
  const layers = useMapLayers(selection, fleetViews[0]?.id)
  const cards = useMerchantCards(selection, trafficRows)
  const chartRef = useRef<HTMLDivElement>(null)
  const tap = useTapRef()
  const chart = useMapModel({
    snapshotPorts,
    fleetViews,
    traffic: cards.traffic,
    readAt,
    trafficReadAt,
    nowMs,
    selection,
    routeFor: route.routeFor,
    race: layers.race,
    raceOn: layers.raceOn,
    chartRef,
    tap,
  })
  const { model, portsByCode, fog, surface } = chart
  useChartTap({ tapRef: tap, chart, seaNav, routeTap: route.tap, zoneTap: layers.zoneTap, selectFleet, setSelection })

  // HER WHOLE PATH WHEN ONE OF YOURS IS PRESSED (owner row 225): the leg she is on is her track; the queued stops after it, or her
  // standing route's lap, are the planned course with each stop numbered.
  const pressedView = selection?.kind === 'fleet' ? (fleetViews.find((f) => f.id === selection.id) ?? null) : null
  const shipPath = useShipPath(pressedView, nowMs)
  const pathD = useMemo(() => (shipPath.courses.length > 0 ? loopD(shipPath.courses) : null), [shipPath.courses])

  // A city's order reads the flags again when it opens (they change once a day; the beat asks hourly).
  const allegiance = useWorld((s) => s.allegiance)
  const loadAllegiance = useWorld((s) => s.loadAllegiance)
  const openPort = selection?.kind === 'port' ? selection.code : null
  useEffect(() => {
    if (openPort !== null) void loadAllegiance()
  }, [openPort, loadAllegiance])

  // WHAT THE ORDER AREA IS ABOUT.
  const selectedFleet = selection?.kind === 'fleet' ? (model.fleets.find((f) => f.fleet.id === selection.id) ?? null) : null
  const place = useMemo(() => {
    if (selection?.kind === 'port') {
      const port = portsByCode.get(selection.code)
      return port ? { dest: { kind: 'port' as const, code: port.code, name: port.name }, port } : null
    }
    if (selection?.kind === 'sea') return { dest: { kind: 'sea' as const, at: selection.at }, port: null }
    return null
  }, [selection, portsByCode])
  const placeGrey = fog !== null && place?.port != null && portFogState(fog, place.port) !== 'sight'
  // THE SEA THE PLACE IS IN (while the Seas layer is on), named on the order's line. A harbour is placed at its roads.
  const placeSea = useMemo(() => {
    if (!place || !layers.seaCells) return null
    const at = place.port ? place.port.roadstead : place.dest.kind === 'sea' ? place.dest.at : null
    const code = at ? zoneAt(layers.seaCells, at.lat, at.lon) : null
    const row = code === null ? null : (layers.seas.rows.find((r) => r.zone.code === code) ?? null)
    return row ? { name: row.zone.name } : null
  }, [place, layers.seaCells, layers.seas.rows])
  const placePortCode = place?.port?.code ?? null
  const placePortId = placePortCode ? (snapshotPorts.find((p) => p.code === placePortCode)?.id ?? null) : null
  // A MERCHANT OPENED FROM THE CITY'S LIST is remembered WITH the harbour she was opened from: her row (and a RESTING merchant is
  // served by the harbour and by nothing else) would be gone with the city's selection, so the harbour's read stays asked.
  const [viaHarbour, setViaHarbour] = useState<{ id: string; code: string; fleet: string } | null>(null)
  const { merchantId } = cards
  const harbourId = placePortId ?? (merchantId !== null && viaHarbour?.fleet === merchantId ? viaHarbour.id : null)
  const harbourCode = placePortCode ?? (merchantId !== null && viaHarbour?.fleet === merchantId ? viaHarbour.code : null)
  const merchantsHere = useMerchantsHere(harbourId)
  // EVERY merchant the harbour concerns, unfiltered (owner, 2026-10-14); the list groups them (src/live/merchantGroups.ts).
  const harbourRows = merchantsHere.view?.enabled && merchantsHere.view.port === harbourCode ? merchantsHere.view.merchants : NO_MERCHANTS
  const selectedMerchant = merchantId ? (trafficRows.find((r) => r.id === merchantId) ?? harbourRows.find((r) => r.id === merchantId) ?? null) : null
  // the battle whose ring was pressed: its served card, kept as last served once the ring has left the map
  const fightId = selection?.kind === 'fight' ? selection.id : null
  const servedFight = fightId !== null ? (chart.fightCards.find((c) => c.id === fightId) ?? null) : null
  const [keptFight, setKeptFight] = useState(servedFight)
  if (servedFight !== null && servedFight !== keptFight) setKeptFight(servedFight)
  const openFight = fightId !== null ? (servedFight ?? (keptFight?.id === fightId ? keptFight : null)) : null
  // THE BATTLE SCREEN opens from Watch on the fight's card, and from nothing else.
  const [battleId, setBattleId] = useState<string | null>(null)

  const mark = useGoToTaker({ chart, harbourRows, trafficRows, setSelection })

  // THE COURSE OF THE ORDER IN HAND (PlaceOrder.tsx hands it up): drawn on the chart while a place is chosen.
  const [orderCourse, setOrderCourse] = useState<OrderCourse | null>(null)
  const orderD = useMemo(
    () => (place && orderCourse ? loopD(orderCourse.legs.map((leg) => leg.map(([lat, lon]) => ({ lat, lon })))) : null),
    [place, orderCourse],
  )

  // Her fleets from the order area's list: the chart comes to her, and (outside route mode) she is chosen.
  const pressFleet = (id: string) => {
    if (route.routeFor === null) {
      selectFleet(id)
      setSelection((current) => toggleSelection(current, { kind: 'fleet', id }))
    }
    const target = model.fleets.find((f) => f.fleet.id === id)
    if (target) surface.centreOn(target.at)
  }
  // A press on her plate on the chart: chosen, as a press on her hull is.
  const pressPlate = (id: string) => {
    if (route.routeFor !== null) return
    selectFleet(id)
    setSelection((current) => toggleSelection(current, { kind: 'fleet', id }))
  }

  const box = surface.viewBox
  // each plate's size as drawn (FleetPlates.tsx reports it): the plan stands and holds every plate inside the glass by it
  const [plateSizes, setPlateSizes] = useState<ReadonlyMap<string, PlateSize>>(() => new Map())
  const onPlateSize = useCallback((id: string, size: PlateSize) => {
    setPlateSizes((was) => {
      const old = was.get(id)
      if (old && old.w === size.w && old.h === size.h) return was
      return new Map(was).set(id, size)
    })
  }, [])
  const plates = useMemo(
    () => {
      const rings = chart.backdrop.coast?.rings
      const upp = surface.unitsPerPx
      const landAt =
        box && rings
          ? (g: { x: number; y: number }) => onDrawnLand(rings, { x: ((((box.x + g.x * upp + CHART_WIDTH / 2) % CHART_WIDTH) + CHART_WIDTH) % CHART_WIDTH) - CHART_WIDTH / 2, y: box.y + g.y * upp })
          : undefined
      return planPlates(model.fleets, chart.ports, box, upp, plateSizes, box && orderCourse ? routeOnGlass(orderCourse.legs, box, upp) : [], landAt)
    },
    [model.fleets, chart.ports, chart.backdrop.coast, box, surface.unitsPerPx, plateSizes, orderCourse],
  )
  const keepOut = useMemo(() => [...surface.chromeBoxes, ...plates.boxes], [surface.chromeBoxes, plates])

  // THE SLOT: a card that opens as a docked tray (a merchant's, a battle's) stands in the order area as a pane (trayContext.ts).
  const [slotEl, setSlotEl] = useState<HTMLElement | null>(null)
  const slot = useMemo<TraySlot | null>(() => (slotEl ? { el: slotEl } : null), [slotEl])
  const close = () => setSelection(null)
  const nameOf = (code: string) => portsByCode.get(code)?.name ?? code
  const merchantLine = selectedMerchant ? <PlaceLine parts={merchantParts(selectedMerchant, nameOf, nowMs)} /> : null

  let order: ReactNode
  if (route.routeView) {
    order = <RouteBar fleetName={route.routeView.name} route={route.route} name={nameOf} onCancel={route.end} onFinal={() => void route.final()} onRepeat={route.setRepeatStops} />
  } else if (selectedFleet) {
    order = <VoyageTray key={selectedFleet.fleet.id} fleet={selectedFleet} portsByCode={portsByCode} nowMs={nowMs} onClose={close} onSetRoute={() => route.start(selectedFleet.fleet.id)} />
  } else if (selectedMerchant && cards.cargoId !== null) {
    order = <CargoSheet key={selectedMerchant.id} card={cards.cargoCard && cards.cargoCard.fleet.id === selectedMerchant.id ? cards.cargoCard : null} line={merchantLine} onClose={close} />
  } else if (selectedMerchant && cards.navyId !== null) {
    order = <NavySheet key={selectedMerchant.id} card={cards.navyCard && cards.navyCard.fleet.id === selectedMerchant.id ? cards.navyCard : null} line={merchantLine} onClose={close} />
  } else if (selectedMerchant && cards.pirateId !== null) {
    order = <PirateSheet key={selectedMerchant.id} card={cards.pirateCard && cards.pirateCard.fleet.id === selectedMerchant.id ? cards.pirateCard : null} line={merchantLine} onClose={close} />
  } else if (selectedMerchant) {
    order = <MerchantSheet key={selectedMerchant.id} card={cards.card && cards.card.fleet.id === selectedMerchant.id ? cards.card : null} line={merchantLine} onClose={close} />
  } else if (layers.zoneRow) {
    order = <ZoneTray key={layers.zoneRow.zone.code} row={layers.zoneRow} onClose={close} />
  } else if (openFight) {
    order = (
      <FightSheet
        key={openFight.id}
        card={openFight}
        onClose={close}
        actions={
          <>
            {openFight.ticks && (
              <Button variant="primary" onClick={() => setBattleId(openFight.id)} data-testid="fight-sheet-watch">
                {t('join.watch')}
              </Button>
            )}
            <JoinBar card={openFight} fleets={chart.joinFleets} nowMs={nowMs} allCards={chart.fightCards} />
          </>
        }
      />
    )
  } else if (place) {
    order = (
      <PlaceOrder
        key={place.dest.kind === 'port' ? place.dest.code : pointToken(place.dest.at)}
        dest={place.dest}
        sea={placeSea}
        unseen={placeGrey}
        onCourse={setOrderCourse}
        // 0526: a city she knows but does not have in sight can be sailed to, and nothing about it is shown
        line={place.port ? (placeGrey ? t('map.fogKnown') : <PortLine model={model} port={place.port} merchants={harbourRows} allegiance={portNationOf(allegiance, place.port.code)} />) : t('map.openSea')}
        harbour={
          place.port &&
          !placeGrey && (
            <CityHarbour
              portCode={place.port.code}
              merchants={harbourRows}
              landed={merchantsHere.view !== null && (!merchantsHere.view.enabled || merchantsHere.view.port === harbourCode)}
              here={fleetsAtPort(model, place.port.code)}
              bound={fleetsBoundFor(model, place.port.code)}
              portsByCode={portsByCode}
              nowMs={nowMs}
              // A MERCHANT IS READ, NEVER COMMANDED — from the list exactly as from her hull.
              onOpenMerchant={(id) => {
                if (placePortId && placePortCode) setViaHarbour({ id: placePortId, code: placePortCode, fleet: id })
                setSelection({ kind: 'merchant', id })
              }}
              onOpenFleet={selectOwn}
            />
          )
        }
      />
    )
  } else {
    order = <FleetRoster fleets={fleetViews} selectedId={null} onSelect={pressFleet} />
  }

  return (
    <>
      <div className={CHART_AREA}>
        <ChartStage
          chartRef={chartRef}
          chart={chart}
          selection={selection}
          zones={layers.zones}
          regions={layers.regionsOn}
          portFlags={layers.portFlags}
          plannedD={route.routeView ? route.d : (orderD ?? pathD)}
          pathStops={route.routeView ? route.stops : shipPath.stops}
          race={layers.race !== null}
          mark={mark}
          keepOut={keepOut}
          plates={
            box && (
              <>
              {orderCourse && !route.routeView && <RoutePill course={orderCourse} box={box} unitsPerPx={surface.unitsPerPx} />}
              <FleetPlates
                fleets={model.fleets}
                places={plates.places}
                views={fleetViews}
                box={box}
                unitsPerPx={surface.unitsPerPx}
                selectedId={selection?.kind === 'fleet' ? selection.id : null}
                nowMs={nowMs}
                onPress={pressPlate}
                sizes={plateSizes}
                onSize={onPlateSize}
              />
              </>
            )
          }
        />
        <MeterHost>{meter}</MeterHost>
      </div>
      <aside ref={setSlotEl} className={ORDER_AREA} data-testid="map-order" data-order={route.routeView ? 'route' : (selection?.kind ?? 'fleets')}>
        <DeskTraySlot.Provider value={slot}>{order}</DeskTraySlot.Provider>
      </aside>
      {/* THE BATTLE SCREEN stands BESIDE the chart's surface (owner 2026-11-15: "i can't close it"): inside it, the surface took the
          press on Close for a gesture of its own. */}
      {battleId !== null && (
        <BattleScreen
          key={battleId}
          battleId={battleId}
          onClose={() => setBattleId(null)}
          actions={(() => {
            const card = chart.fightCards.find((c) => c.id === battleId) ?? (openFight?.id === battleId ? openFight : null)
            return card ? <JoinBar card={card} fleets={chart.joinFleets} nowMs={nowMs} allCards={chart.fightCards} /> : null
          })()}
        />
      )}
      {/* REPEAT'S PAGE stands BESIDE the chart's surface, not in it: a press on the page is the page's, never a pan. */}
      {route.routeView && route.repeatStops && (
        <DetailPage title={t('map.routeTitle')} onClose={route.closeRepeat} data-testid="route-repeat-page">
          <RouteEditor fleet={route.routeView} route={null} seed={route.repeatStops} onDone={route.repeatDone} />
        </DetailPage>
      )}
    </>
  )
}
