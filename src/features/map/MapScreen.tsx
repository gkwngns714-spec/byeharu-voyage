import { armadaMarks } from './armadaMarks'
import { useArmadas } from '../../live/armadas'
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { PointerCoords } from './PointerCoords'
import { project, unproject, type LatLon, type Point, type ViewBox } from '../../lib/geo'
import type { FleetView, PortAllegiance, PortMerchant, SnapshotPort, TrafficFleet } from '../../lib/rpc'
import type { SeaNav } from '../../lib/sea'
import { pointToken } from '../../domain/passage'
import { pickSeaPoint, type SeaPick } from './seaPoint'
import { useShellState } from '../../app/shellState'
import { setMapReady } from '../../app/mapReady'
import { portNationOf, useWorld } from '../../live/worldStore'
import { useShipPath } from '../../live/useShipPath'
import { useChartFog } from '../../live/useChartFog'
import { useMapSquares } from '../../live/useMapSquares'
import { CityFlag } from '../../live/CityFlag'
import { usePortFlags } from '../../live/usePortFlags'
// THE MERCHANTS (0099): their sheet and its card are live-data React shared with PORT.
import { CargoSheet } from '../../live/CargoSheet'
import { NavySheet } from '../../live/NavySheet'
import { PirateSheet } from '../../live/PirateSheet'
import { MerchantSheet } from '../../live/MerchantSheet'
import { merchantParts } from '../../live/merchantLine'
import { useCargoShipCard } from '../../live/useCargoShipCard'
import { useNavyShipCard } from '../../live/useNavyShipCard'
import { usePirateShipCard } from '../../live/usePirateShipCard'
import { useMerchantCard } from '../../live/useMerchantCard'
import { useMerchantsHere } from '../../live/useMerchantsHere'
import { useFights } from '../../live/useFights'
import { useWorldEvents } from '../../live/useWorldEvents'
import { useHqPorts } from '../../live/useHqPorts'
import { useReachablePorts } from '../../live/useReachablePorts'
import { litRace, useNationRace } from '../../live/useNationRace'
import { useMapPin } from '../../live/pins'
import { useGoodPrices } from '../../live/useGoodPrices'
import { priceTiers } from '../../live/prices/priceRows'
import { PricesKey } from './PricesKey'
import type { MapEventMark } from '../../chart'
import { FightSheet } from '../../live/FightSheet'
import { BattleScreen } from '../../live/battle/BattleScreen'
import { JoinBar } from '../../live/battle/JoinBar'
import { fleetsInFight, type JoinFleet } from '../../live/battle/joinOffers'
// WHICH HULL IS IN HAND — `domain/order`'s draft, the SAME one FLEETS points at.
import { useCommandDraft } from '../../domain/order'
// THE CHART IS A SECTION OF ITS OWN (src/chart) and this screen composes it; nothing here draws.
import {
  buildChartModel,
  ChartCanvas,
  clampView,
  fitView,
  fleetsAtPort,
  fleetsBoundFor,
  GLYPH,
  GoToLink,
  GoToMarker,
  goToPoint,
  inOpenSquares,
  pointOpen,
  squareAt,
  squaresModel,
  GOTO_MIN_CLEAR_PX,
  GOTO_MARK_MS,
  goToSpan,
  PlaceLine,
  useGoTo,
  CHART_CHROME,
  type FleetOnChart,
  type GoToTarget,
  dotPorts,
  fightAt,
  fightPinsOf,
  fightRings,
  fightRimWins,
  fightTapWins,
  hitTest,
  onPlacedName,
  placedNames,
  mapFightsOf,
  pinFleets,
  pinTraffic,
  mapFleetsOf,
  loopD,
  mapTrafficOf,
  Minimap,
  minimapChosen,
  useMinimapPrefs,
  minTierForSpan,
  fogModel,
  fogPorts,
  knownPortsKey,
  portFogState,
  openingBounds,
  shipMarks,
  toggleSelection,
  useBackdrop,
  useChartShore,
  useChartSurface,
  useMapLayer,
  ViewControls,
  zoneShapes,
  type ZonesOnChart,
  visiblePorts,
  type ChartModel,
  type MapPort,
  type MapSelection,
  type PathStop,
} from '../../chart'
// The one table that says where a side tray stands, and therefore where the chrome stops.
import { Button, chromeAsideSideTrayClass, DetailPage, Icon, LoadMeter, seaName, seaWallAsks } from '../../components/ui'
import { worldLoadSteps } from '../../live/loadSteps'
import { ChartMessage } from './ChartMessage'
import { FleetsCorner } from './FleetsCorner'
import { VoyageTray } from './VoyageTray'
import { SendFleet } from './SendFleet'
import { useShutSeas } from '../../live/useFleetNav'
import { useSeaRows, useSeaZoneCells } from '../../live/useSeas'
import { ZoneTray } from './ZoneTray'
import { SquareTray } from './SquareTray'
import { zoneAt } from '../../domain/seas'
import { RouteBar } from './RouteBar'
import { RouteEditor } from '../../live/RouteEditor'
import { useRouteBuilder } from '../../live/route/useRouteBuilder'
import { useSendRoute } from './useSendRoute'
import { RouteSheet } from '../../app/RouteSheet'
import { openSend } from '../../live/openSend'
import { CityHarbour } from './CityHarbour'
import { merchantsCount, merchantsSummary } from '../../live/merchantGroups'
import { viewLeftFrame } from './frame'
import { formatDucats } from '../../lib/format'
import { useLocale, useT, t as tNow } from '../../lib/i18n'
import { shown } from '../../app/launchList'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// MAP — the chart is the ground, and the chrome hides until it is summoned.
//
// docs/UI_DIRECTION.md §6: keep the chart, the corner controls, the minimap (only when zoomed);
// cut the caption bar, the hint sentence, the `KEEP & SEND` label; fold the Fleets panel to a
// pill that opens a `Corner`, and the detail panel into a `Tray`. The owner's own map rules are
// the constraint: clean map, corners not centre, minimal words, no jargon, foldable, dismissible.
//
//   NOTHING IN `features/map` MAY PICK AN ARGUMENT, BOUND A QUANTITY, OR JUDGE AN ORDER.
// One composer, one grammar, one judge (`cmd.preview`, run and rolled back), one issue path. The
// send flow here (useSendRoute.ts) is a second CALLER of each, never a second authority. Nothing
// is handed off any more (2026-09-09): SAIL's one doorway is this chart, and a refusal's fix that
// still needs a choice is words in the refusal — the choice is made where its verb lives.
//
// Drawn: one coastline, the lanes close in, three glyphs, a dotted track for the CURRENT leg, two
// corners, a tray when something is tapped. Absent: other players (§E.5), the route beyond the
// current leg (the chart never invents water), and the four sentences §2 item 20 counted. Nothing
// moves by itself — the position is the server's, copied — and every control is anchored to the
// glass, never to a coordinate (docs/CORE_REUSE.md §1.5). The chart is `role="img"` with no
// focusable element; everything it says, the corner and the tray also say as ordinary controls.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

/** The view before the glass is measured: nothing, which is no fine coast. */
const NO_VIEW: ViewBox = { x: 0, y: 0, width: 0, height: 0 }

export function MapScreen() {
  const t = useT()
  const phase = useWorld((s) => s.phase)
  const fatal = useWorld((s) => s.fatal)
  const snapshot = useWorld((s) => s.snapshot)
  const seaNav = useWorld((s) => s.seaNav)
  const fleets = useWorld((s) => s.fleets)
  const readAt = useWorld((s) => s.readAt)
  const trafficReadAt = useWorld((s) => s.trafficReadAt)
  // THE MERCHANTS (0099, docs/NPC_TRADERS.md §8.1): read on the shell's beat while this screen is
  // up — the one seam a screen has into the cadence, never a clock of its own.
  const traffic = useWorld((s) => s.traffic)
  const wantTraffic = useWorld((s) => s.wantTraffic)
  useEffect(() => wantTraffic(), [wantTraffic])

  // THE LOADING METER (owner row 255, 2026-10-31: *"when reloading, for example opening the city,
  // or loading the map, show percentage of its loading time"*) — the city's meter, composed here
  // the same way: the world's three real steps ride the store's `boot` (live/loadSteps.ts, the one
  // list), and the fourth is this screen's own read, the first roster of the ships at sea
  // (`traffic`, null until it lands — dark or lit). One component (LoadMeter), measured work, no
  // timer. It stands ON the sea as an overlay — before the chart, and over it for the beat the
  // roster still takes — so it moves nothing when it goes, and it is gone the instant every step is.
  // The roster is a step from the first frame while the world opens (the effect above asks for it at
  // once); once the world is up, only from the moment it is asked (`trafficWanted`, this screen's
  // alone): a roster the store keeps is placed in the very call that asks for it, so a return to the
  // map commits no frame of meter for a read that is not pending.
  const boot = useWorld((s) => s.boot)
  const asked = useWorld((s) => s.trafficWanted > 0)
  const world = worldLoadSteps(t, boot)
  const ships = { id: 'ships', label: t('map.loadShips'), done: traffic !== null }
  const steps = asked || world.some((s) => !s.done) ? [...world, ships] : world

  // The arrival card waits for this (app/mapReady.ts): the chart is up and every step of the meter is done. A LAYOUT effect, so a card never
  // draws over the frame before the chart; it reads true again the moment the map leaves the glass.
  const painted = phase === 'ready' && !!snapshot && !!seaNav && steps.every((x) => x.done)
  useLayoutEffect(() => {
    setMapReady(painted)
    return () => setMapReady(true)
  }, [painted])

  // A FAILURE IS RENDERED, NEVER SPUN ON (DESIGN §F.5); an opening is the sea with the meter on it.
  if (phase === 'failed') return <ChartMessage refusal={fatal} />

  // The chart mounts ONLY with the world in hand, so it can freeze its opening frame on real fleets.
  return (
    <div className="relative h-full w-full">
      {phase !== 'ready' || !snapshot || !seaNav ? (
        <ChartMessage refusal={null} />
      ) : (
        <Chart
          ports={snapshot.ports}
          seaNav={seaNav}
          fleets={fleets}
          traffic={traffic?.enabled ? traffic.fleets : NO_TRAFFIC}
          readAt={readAt}
          trafficReadAt={trafficReadAt}
        />
      )}
      <div className="pointer-events-none absolute inset-x-0 top-3 z-20 flex justify-center" data-testid="map-load-host">
        <LoadMeter steps={steps} className="w-56 max-w-[calc(100%-7rem)] rounded-chip bg-surface/90 px-3 shadow-sheet" data-testid="map-load" />
      </div>
    </div>
  )
}

/** The one line under a harbour's name at peek: its country, how many merchants the city concerns
 *  and how many of them lie here, and which of yours are here or heading here. The merchants
 *  resting here are not drawn on the chart (chartModel.ts), so the city counts them — the
 *  harbour's own read (`world.port_merchants`), never the capped sea window — and the list itself
 *  is the harbour body (CityHarbour.tsx).
 *
 *  2026-11-23 (the visual overhaul's slice 4: "fewer words in trays, icon + number"): the counts are a sail and a figure, an
 *  anchor and a figure (`27 merchants · 2 in port` is their accessible name), and your fleets are their names after an anchor
 *  (here) or a route (heading here), the words kept as the glyph's name. */
function portLine(
  model: ChartModel,
  port: MapPort,
  merchants: readonly PortMerchant[],
  allegiance: PortAllegiance | undefined,
): ReactNode {
  const here = fleetsAtPort(model, port.code)
  const bound = fleetsBoundFor(model, port.code)
  // 0143 (D14): THE FLAG IT FLIES TODAY, in place of the modern country's name — none until read.
  const parts: ReactNode[] = allegiance ? [<CityFlag allegiance={allegiance} />] : []
  const count = merchantsCount(merchants, port.code)
  if (count.all > 0)
    parts.push(
      <span
        className="inline-flex items-center gap-2 whitespace-nowrap align-bottom"
        role="img"
        aria-label={merchantsSummary(merchants, port.code)}
        data-testid="map-place-merchants"
        data-all={count.all}
        data-in-port={count.inPort}
      >
        <GlyphFigure icon="ship" n={count.all} />
        {count.inPort > 0 && <GlyphFigure icon="anchor" n={count.inPort} />}
      </span>,
    )
  if (here.length > 0) parts.push(<OwnFleets icon="anchor" word={tNow('map.here')} fleets={here} />)
  else if (bound.length > 0) parts.push(<OwnFleets icon="route" word={tNow('map.headingHere')} fleets={bound} />)
  return parts.map((p, i) => (
    <Fragment key={i}>
      {i > 0 && ' · '}
      {p}
    </Fragment>
  ))
}

/** A glyph and its figure, one unit: `[sail] 27`. */
function GlyphFigure({ icon, n }: { icon: 'ship' | 'anchor'; n: number }) {
  return (
    <span className="inline-flex items-center gap-0.5 tabular-nums" aria-hidden="true">
      <Icon name={icon} size={14} />
      {n}
    </span>
  )
}

/** Your fleets here or bound here: the glyph that says which (its word as its name), then their names in brass. */
function OwnFleets({ icon, word, fleets }: { icon: 'anchor' | 'route'; word: string; fleets: readonly FleetOnChart[] }) {
  return (
    <span className="text-accent" data-testid="map-place-own">
      <span role="img" aria-label={word} className="mr-0.5 inline-flex align-[-2px]">
        <Icon name={icon} size={14} />
      </span>
      {fleetLinks(fleets)}
    </span>
  )
}

/** Your fleets by name, each a go-to link (src/chart/goTo.ts), comma-separated. */
function fleetLinks(fleets: readonly FleetOnChart[]): ReactNode {
  return fleets.map((f, i) => (
    <Fragment key={f.fleet.id}>
      {i > 0 && ', '}
      <GoToLink to={{ kind: 'fleet', id: f.fleet.id }}>{f.fleet.name}</GoToLink>
    </Fragment>
  ))
}

const NO_MERCHANTS: readonly PortMerchant[] = []

const NO_TRAFFIC: readonly TrafficFleet[] = []

function Chart({
  ports: snapshotPorts,
  seaNav,
  fleets: fleetViews,
  traffic: trafficRows,
  readAt,
  trafficReadAt,
}: {
  /** Merchant fleets (0099) — never in `fleets`, so nothing about YOUR fleets sees one. */
  traffic: readonly TrafficFleet[]
  ports: readonly SnapshotPort[]
  /** The served navigable-water grid — the tap-on-open-water snap reads it (0039). */
  seaNav: SeaNav
  fleets: readonly FleetView[]
  readAt: number | null
  /** When the merchants landed — their own drift instant (see `buildChartModel`). */
  trafficReadAt: number | null
}) {
  const t = useT()
  // THE ONE CLOCK (src/app/shellState.ts): it ticks a countdown's wording and 0075's drift.
  const { nowMs } = useShellState()

  // WHICH HULL IS IN HAND is `domain/order`'s draft, app-wide; tapping a fleet here points it.
  const selectFleet = useCommandDraft((s) => s.selectFleet)

  // THE PORTS AS THE CHART DRAWS THEM (row 92): served, then set on the drawn shore the moment
  // the coast arrives — one list, read by the model, the hit test, the frame and the picture.
  // THE COUNTRIES' CAPITALS (2026-11-15): their marks and names stay furthest out (src/chart/mapTypes.ts `capital`).
  const nationByCode = useWorld((s) => s.nationByCode)
  const capitals = useMemo(
    () => new Map(Object.values(nationByCode).flatMap((n) => (n.capital ? [[n.capital, n.code] as const] : []))),
    [nationByCode],
  )
  // her HQ cities wear a flag on the chart (owner 2026-11-30)
  const hqPorts = useHqPorts()
  // 0367: an armada at sea is ONE mark, under her name, carrying every hull of her fleets (armadaMarks.ts).
  const armadaList = useArmadas().armadas
  const fleets = useMemo(() => armadaMarks(mapFleetsOf(fleetViews), armadaList), [fleetViews, armadaList])
  const [selection, setSelection] = useState<MapSelection>(null)
  const [routeFor, setRouteFor] = useState<string | null>(null)
  // THE ONE SEND (UX plan B3; app/RouteSheet.tsx): while its tray stands over the chart a tap on a city adds it as a stop, a double tap on
  // open sea ends the route there, and the chart draws that route. useSendRoute.ts holds it; the tray draws the same one.
  const send = useSendRoute()
  const sendOpen = send.ask !== null
  const sendFleetId = send.fleet?.id ?? null
  // THE CITIES THE FLEET IN HAND CAN SAIL TO (owner 2026-12-01), a green ring: the fleet pressed on the chart, else the one in hand app-wide.
  // The server's verdict (src/live/useReachablePorts.ts: world.route_legs), never a reach worked out here.
  const draftFleetId = useCommandDraft((s) => s.fleetId)
  const reachFleet = useMemo(() => {
    const id = sendFleetId ?? routeFor ?? (selection?.kind === 'fleet' ? selection.id : null) ?? draftFleetId
    // none in hand yet (the Map opened first): the first one in port, as the desk would take her (DeskShell)
    return (id ? fleetViews.find((f) => f.id === id) : undefined) ?? fleetViews.find((f) => f.status === 'DOCKED') ?? null
  }, [sendFleetId, routeFor, selection, draftFleetId, fleetViews])
  const reachPorts = useReachablePorts(reachFleet, snapshotPorts)
  const backdrop = useBackdrop(snapshotPorts, capitals, hqPorts, reachPorts)

  // THE SEAS BY NAME (useSeaRows): which sea a pressed place lies in. The sea is one colour on the chart, and no sea is closed
  // (the sea limits are off, owner 2026-11-23; docs/design/hq-command-2026-11-23.md).
  const seas = useSeaRows()
  // THE MAP'S FILTER (src/chart/regionsFilter.ts): off, Regions or Seas, one at a time. Seas asks the zone raster (once a session).
  const layer = useMapLayer()
  const seasOn = layer === 'seas' && shown('codex')
  const seaCells = useSeaZoneCells(seasOn)
  const locale = useLocale()
  // a press on the water while Seas is on: the zone under it (set below, once the raster is in hand)
  const zoneTap = useRef<((at: Point) => string | null) | null>(null)

  // HER WHOLE PATH WHEN ONE OF YOURS IS PRESSED (owner row 225): the leg she is on is her track; the queued stops
  // after it, or her standing route's lap, are drawn as the planned course with each stop numbered.
  const pressedView = selection?.kind === 'fleet' ? (fleetViews.find((f) => f.id === selection.id) ?? null) : null
  const shipPath = useShipPath(pressedView, nowMs)
  const pathD = useMemo(() => (shipPath.courses.length > 0 ? loopD(shipPath.courses) : null), [shipPath.courses])

  // ROUTE MODE (owner row 209, docs/ROUTE_BUILDER.md): the ONE exception to "the map never takes an order" beside the
  // Send fleet tray. Started from a fleet's tray (Set route); while it lasts a city tap adds a stop (nothing else answers
  // a tap), no tray opens, and the chart draws the route being built — numbered stops, the start said "Now", the stop
  // not yet kept "?". Cancel or Final ends it, and a tap selects exactly as before. useRouteBuilder.ts decides.
  const routeView = routeFor !== null ? (fleetViews.find((f) => f.id === routeFor) ?? null) : null
  const route = useRouteBuilder(routeView)
  const routeTap = useRef<((code: string) => void) | null>(null)
  const sendSea = useRef<((pick: SeaPick) => void) | null>(null)
  useEffect(() => {
    routeTap.current = sendOpen ? send.tap : routeView ? route.tap : null
    sendSea.current = sendOpen ? (pick) => (pick.kind === 'water' ? send.route.setSea(pick.at) : send.route.say(pick.kind)) : null
  })
  // a Send opens over a clear chart: a place or a ship pressed before it is let go, and a route being built on the bar ends
  const askN = send.ask?.n ?? null
  const [cleared, setCleared] = useState<number | null>(null)
  if (askN !== null && cleared !== askN) {
    setCleared(askN)
    setSelection(null)
    setRouteFor(null)
  }
  // the stop cap is the routes book's served stop_max (the standing-route knob), which the store reads on every beat
  const startRoute = (id: string) => {
    setSelection(null)
    setRouteFor(id)
  }
  const endRoute = () => {
    route.reset()
    setRouteFor(null)
  }
  const finalRoute = async () => {
    const id = routeFor
    if (!(await route.final()) || id === null) return
    endRoute()
    // her track now shows the queue: the fleet is selected, as a tap on her hull does
    selectFleet(id)
    setSelection({ kind: 'fleet', id })
  }
  // REPEAT (B4): the kept stops, as a loop, in THE route editor (live/RouteEditor.tsx) on the one pop-up page, over the
  // chart. Back (or the editor's Cancel) returns to the builder with every stop still kept; a route that started ends
  // route mode and selects her, so her lap is what the chart draws.
  const [repeatStops, setRepeatStops] = useState<readonly string[] | null>(null)
  const closeRepeat = useCallback(() => setRepeatStops(null), [])
  const repeatDone = (started?: boolean) => {
    const id = routeFor
    setRepeatStops(null)
    if (!started || id === null) return
    endRoute()
    selectFleet(id)
    setSelection({ kind: 'fleet', id })
  }
  const routeCourses = useMemo(() => route.legs.map((l) => l.path.map(([lat, lon]) => ({ lat, lon }))), [route.legs])
  const routeD = useMemo(() => (routeCourses.length > 0 ? loopD(routeCourses) : null), [routeCourses])
  const keptCount = route.kept.length
  const routeStops = useMemo<readonly PathStop[]>(() => {
    const out: PathStop[] = []
    const first = route.legs[0]?.path[0]
    if (first) out.push({ at: { lat: first[0], lon: first[1] }, n: 0, days: null, label: tNow('desk.now') })
    route.legs.forEach((leg, i) => {
      const end = leg.path[leg.path.length - 1]
      if (end) out.push({ at: { lat: end[0], lon: end[1] }, n: i + 1, days: null, ...(i >= keptCount ? { label: '?' } : {}) })
    })
    return out
  }, [route.legs, keptCount])

  // THE OPEN MERCHANT'S CARD — read once here, for the sheet AND for her leg on the chart (the
  // card serves her full course; every other merchant is served the current segment only).
  const merchantId = selection?.kind === 'merchant' ? selection.id : null
  // 0310: a cargo ship is tapped like a merchant, and has a card of her own.
  const cargoId = merchantId !== null && trafficRows.find((t) => t.id === merchantId)?.kind === 'CARGO_SHIP' ? merchantId : null
  // 0331: a navy ship too.
  const navyId = merchantId !== null && trafficRows.find((t) => t.id === merchantId)?.kind === 'NAVY' ? merchantId : null
  // 0339: a pirate ship too.
  const pirateId = merchantId !== null && trafficRows.find((t) => t.id === merchantId)?.kind === 'PIRATE' ? merchantId : null
  const { card } = useMerchantCard(cargoId === null && navyId === null && pirateId === null ? merchantId : null)
  const cargoCard = useCargoShipCard(cargoId)
  const navyCard = useNavyShipCard(navyId)
  const pirateCard = usePirateShipCard(pirateId)
  const traffic = useMemo(
    () =>
      mapTrafficOf(
        trafficRows,
        card && card.fleet.id === merchantId
          ? { id: card.fleet.id, voyage: card.fleet.voyage, legs: card.route?.legs ?? null }
          : null,
      ),
    [trafficRows, card, merchantId],
  )
  // THE OPENING VIEW frames WHAT YOU HAVE, taken from a model AT MOUNT, once: it is the frame
  // ⌖ returns to, and a frame that moved with the fleets would re-frame the chart on every read.
  // It reads the ports on the WORLD coast (the backdrop's), never the shore on the glass: the frame
  // decides the view, and the shore on the glass is decided by the view.
  const [openingModel] = useState(() => buildChartModel(fleets, backdrop.ports, [], { nowMs, readAtMs: readAt }, traffic, trafficReadAt))
  const frameBounds = useCallback(
    (aspect: number) => openingBounds(openingModel.focusPoints, openingModel.motionPoints, backdrop.ports, aspect),
    [openingModel, backdrop.ports],
  )
  const chartRef = useRef<HTMLDivElement>(null)
  // THE SURFACE COMES BEFORE THE MODEL (2026-11-14), because the ports the model is built from are
  // set on the shore that is on the glass (useChartShore), and that shore is the view's. The tap is
  // therefore handed over as one stable function that calls the real one (`onTap`, below, which
  // needs the model): the surface never sees it change.
  const tapRef = useRef<((at: Point, unitsPerPx: number, view: ViewBox, presses: number) => void) | null>(null)
  const tap = useCallback((at: Point, unitsPerPx: number, view: ViewBox, presses: number) => tapRef.current?.(at, unitsPerPx, view, presses), [])
  // 0570 (owner row 413): THE MAP IN SQUARES (src/chart/squares.ts): lit, the chart is locked to the open squares and nothing in a
  // closed one (a port, a ship, a sea's name) is on it; dark, null and the chart as it was.
  const { squares, limit } = useMapSquares()
  // THE GLASS THE SEND TRAY LEAVES IN SIGHT (2026-12-28): its middle is where the zoom buttons, Find fleets and the fleet list aim
  // while the tray stands (src/chart/useChartSurface.ts `clear`). Measured off the page at the press, as the tray's own move is.
  const clear = useCallback(() => {
    const element = chartRef.current
    const tray = element?.querySelector('[data-tray-mode="over"]')?.getBoundingClientRect()
    if (!element || !tray) return null
    const glass = element.getBoundingClientRect()
    if (glass.width <= 0 || glass.height <= 0) return null
    // beside the tray when it stands at the side, above it when it lies at the foot (told by its width, as `sendAt` below tells it)
    const beside = tray.width < glass.width - 1
    return beside
      ? { u: Math.max(0.1, (glass.width - tray.width) / 2 / glass.width), v: 0.5 }
      : { u: 0.5, v: Math.max(0.1, (tray.top - glass.top) / 2 / glass.height) }
  }, [])
  const surfaceOptions = useMemo(() => ({ limit, clear }), [limit, clear])
  // 0591: a square for sale says its price on the chart (the server's figure: her next square's), and the square she has just opened
  // lifts its dark once (src/chart/SquaresLayer.tsx)
  const squareSale = useMemo(
    () =>
      squares && squares.price !== null
        ? {
            price: formatDucats(squares.price),
            word: t('map.squareOpen'),
            ports: (n: number) => (n === 1 ? t('map.squarePort1') : t('map.squarePortsN', { n })),
            noPorts: t('map.squareNoPorts'),
          }
        : null,
    [squares, t],
  )
  const [openedSquare, setOpenedSquare] = useState<string | null>(null)
  useEffect(() => {
    if (!openedSquare) return
    const timer = window.setTimeout(() => setOpenedSquare(null), 3000)
    return () => window.clearTimeout(timer)
  }, [openedSquare])
  const surface = useChartSurface(chartRef, frameBounds, tap, surfaceOptions)
  const box = surface.viewBox
  // THE PORTS AS THIS VIEW DRAWS THEM: on the fine shore close in, on the world coast when wide
  // (src/chart/useChartShore.ts). One list, read by the model, the hit test and the picture.
  const shore = useChartShore(backdrop, box ?? NO_VIEW, surface.unitsPerPx)
  const allPorts = shore.ports
  const portsByCode = useMemo(() => new Map(allPorts.map((p) => [p.code, p])), [allPorts])
  // THE BATTLES BEING FOUGHT (0364, owner row 321): each is a red ring round its fleets (src/chart/fightRings.ts),
  // and a press on a ring opens the fight (src/live/FightSheet.tsx). Asked only while this screen is mounted.
  const fightCards = useFights(shown('combat'))
  const fights = useMemo(() => mapFightsOf(fightCards), [fightCards])
  // 0469: THE WORLD EVENTS (a famine, a festival, a blockade): a ring round each harbour, at the harbour's place on this shore.
  const worldEvents = useWorldEvents()
  // 0484: THE COUNTRY RACE (world.nation_race, live/useNationRace.ts). With the map's Race layer on, every contested city someone leads this
  // week is ringed with the world events' rings (hers green, a rival's amber) and its name carries the leader's flag (portFlags below).
  // the race is the rank's: hidden with it by the launch list (app/launchList.ts, owner row 410)
  const raceRead = litRace(useNationRace().view)
  const race = shown('rank') ? raceRead : null
  const raceOn = layer === 'race' && race !== null
  // 0563 (owner row 406, Leg 3): A PINNED GOOD COLOURS THE MAP. With the map's Prices layer on, every city she knows a price of for the
  // pinned good in hand is ringed with the same rings: cheap green, dear amber and doubled, the rest faint; a price a fleet of hers
  // saw (not in her light now) dashed. The prices are `world.good_prices`'s, read once when the layer or the good is chosen; the
  // thirds are priceRows.ts's.
  const mapPin = useMapPin()
  const pricesOn = layer === 'prices' && mapPin !== null
  const pinPrices = useGoodPrices(pricesOn && mapPin ? mapPin.id : null, null)
  const priceRows = pricesOn && pinPrices.view && pinPrices.view.on ? pinPrices.view.rows : null
  const eventMarks = useMemo<MapEventMark[]>(
    () => [
      ...worldEvents.flatMap((e) => {
        const port = portsByCode.get(e.port_code)
        return port ? [{ id: e.id, code: e.code, portCode: e.port_code, live: e.live, lat: port.lat, lon: port.lon }] : []
      }),
      ...(raceOn && race
        ? race.cities.flatMap((c) => {
            const port = portsByCode.get(c.port)
            const code = c.nation === race.mine.nation ? 'RACE_MINE' : 'RACE_RIVAL'
            return port ? [{ id: `race:${c.port}`, code, portCode: c.port, live: true, lat: port.lat, lon: port.lon }] : []
          })
        : []),
      ...(priceRows
        ? ((tiers) =>
            priceRows.flatMap((r) => {
              const port = portsByCode.get(r.port)
              const tier = tiers.get(r.port)
              if (!port || !tier) return []
              const code = tier === 'cheap' ? 'PRICE_CHEAP' : tier === 'dear' ? 'PRICE_DEAR' : 'PRICE_MID'
              return [{ id: `price:${r.port}`, code, portCode: r.port, live: r.live, lat: port.lat, lon: port.lon }]
            }))(priceTiers(priceRows))
        : []),
    ],
    [worldEvents, portsByCode, raceOn, race, priceRows],
  )
  // EVERY FLEET OF A FIGHT STANDS AT THE FIGHT while it is fought (src/chart/fightPins.ts): the raider that struck from her
  // port, the ship the server holds, a ship the wide map would thin out. From the fight's own card; gone with the ring.
  const pins = useMemo(() => fightPinsOf(fightCards), [fightCards])
  const myFleetIds = useMemo(() => new Set(fleetViews.map((f) => f.id)), [fleetViews])
  const fleetsDrawn = useMemo(() => pinFleets(fleets, pins), [fleets, pins])
  const trafficDrawn = useMemo(() => pinTraffic(traffic, pins, myFleetIds), [traffic, pins, myFleetIds])
  const fullModel = useMemo(
    () => buildChartModel(fleetsDrawn, allPorts, [], { nowMs, readAtMs: readAt }, trafficDrawn, trafficReadAt),
    [fleetsDrawn, allPorts, nowMs, readAt, trafficDrawn, trafficReadAt],
  )
  // 0526 — THE FOG (src/chart/fog.ts): lit, the map holds only the cities she has in sight or knows and the merchants in
  // sight; the hit test, the names and the picture all read these two, so what can be pressed is what is drawn. Dark: null,
  // and both are the full lists, as before.
  const fog = useChartFog(fullModel.fleets)
  const knownKey = fog ? knownPortsKey(fog, allPorts) : null
  const ports = useMemo(() => inOpenSquares(knownKey === null ? allPorts : fogPorts(allPorts, knownKey), squares), [allPorts, knownKey, squares])
  const model = useMemo(() => squaresModel(fog ? fogModel(fullModel, fog) : fullModel, squares), [fullModel, fog, squares])
  const seasDrawn = useMemo(() => (squares ? backdrop.seas.filter((s) => pointOpen(squares, s.at)) : backdrop.seas), [backdrop.seas, squares])

  // TICK COMBAT (docs/design/tick-combat.md 8, 9.4): every ship in a battle being fought is drawn on a red ground, and her
  // fleets are weighed for the Join bar at the chart's own place for each. Joining is a choice: nothing here stops a ship.
  const inFight = useMemo(() => fleetsInFight(fightCards), [fightCards])
  const joinFleets = useMemo<JoinFleet[]>(() => {
    const at = new Map(model.fleets.map((f) => [f.fleet.id, f.at]))
    return fleetViews.map((f) => ({ id: f.id, name: f.name, at: at.get(f.id) ?? null, status: f.status, busyUntil: f.busy_until, peaceUntil: f.peace_until ?? null }))
  }, [fleetViews, model.fleets])
  // THE BATTLE SCREEN opens from Watch on the fight's card, and from nothing else: a press on a ring opens the card.
  const [battleId, setBattleId] = useState<string | null>(null)

  // THE ONLY THING A TAP ON THE CHART DOES: a selection. Nearest glyph within reach wins (the
  // reach is src/chart/glyphs.ts's); the same thing again, or deep inland, clears it; open water
  // SELECTS that water, snapped to the nearest sailable cell (0039) — water by construction, and
  // only on the SECOND press (row 172, below).
  const onTap = useCallback(
    (at: Point, unitsPerPx: number, view: ViewBox, presses: number) => {
      // 0570: nothing in a closed square is on the chart, so a press there is the square's own (0591, below). A DOUBLE press there
      // (2026-12-15) says why nothing can be sent: the sea is not open yet (features/map/seaPoint.ts, the one rule of both doors).
      if (squares && !pointOpen(squares, unproject(at))) {
        if (sendSea.current) {
          if (presses >= 2) sendSea.current({ kind: 'shut', at: unproject(at) })
        } else if (presses < 2) {
          // 0591: a closed square answers its own press: what it holds, its price and Open (./SquareTray.tsx); the same square again closes it
          const pressed = squareAt(squares, unproject(at))
          setSelection((current) => (pressed ? toggleSelection(current, { kind: 'square', id: pressed.id }) : null))
        } else setSelection({ kind: 'sea', at: unproject(at), refused: 'shut' })
        return
      }
      // The FULL marks answer at the full reach; the DOTS at half a touch, behind a mark as
      // near (row 104: a dot is the city it stands for — but never at a named harbour's
      // expense, the theft row 94 measured; chartModel.ts `portMarks`, hitTest.ts).
      const minTier = minTierForSpan(view.width)
      const tappable = visiblePorts(ports, model.portRoles, view, minTier)
      const dots = dotPorts(ports, model.portRoles, view, minTier)
      // THE MERCHANTS THE SHEET DREW — the same thinning the picture applied (shipMarks), so a tap
      // can only land on a hull that is actually on the paper.
      const drawn = shipMarks(model.fleets, model.traffic, view, unitsPerPx, inFight)
      const hitAny = hitTest(model, tappable, at, GLYPH.hitRadius * unitsPerPx, dots, GLYPH.dotHitRadius * unitsPerPx, drawn.traffic, placedNames())
      // THE SHIPS STAY DRAWN, THEIR SHEETS ARE HIDDEN (`otherShips`, launch list B1): a press on another ship opens and selects nothing
      const hit = hitAny?.kind === 'merchant' && !shown('otherShips') ? null : hitAny
      // ROUTE MODE: only a harbour answers (no hull, no merchant can steal the tap), and it is the next stop.
      if (routeTap.current) {
        const city = hitTest({ ...model, fleets: [] }, tappable, at, GLYPH.hitRadius * unitsPerPx, dots, GLYPH.dotHitRadius * unitsPerPx, [], placedNames())
        if (city?.kind === 'port') routeTap.current(city.code)
        else if (sendSea.current && presses >= 2) sendSea.current(pickSeaPoint(seaNav, squares, unproject(at)))
        return
      }
      // A MERCHANT IS READ, NEVER COMMANDED: her tap selects her and leaves the command draft alone.
      // A BATTLE'S RING (0364): the whole circle is its press target. A city's NAME under it is still the city (the
      // name is what the thumb was on); a small ring takes every other press inside it, and a wide one leaves a
      // harbour, a merchant or a fleet that is not in the battle its own press (`fightTapWins`).
      const onName = placedNames().some((n) => onPlacedName(n, at))
      const ring = onName ? null : fightAt(fightRings(fights, unitsPerPx), at, unitsPerPx)
      // THE RIM of a wide ring is the fight's too, off the mark's own centre (fightRimWins): where the mark under the press stands
      const under: LatLon | null =
        hit?.kind === 'port'
          ? ([...tappable, ...dots].find((p) => p.code === hit.code) ?? null)
          : hit?.kind === 'fleet'
            ? (model.fleets.find((f) => f.fleet.id === hit.id)?.at ?? null)
            : hit?.kind === 'merchant'
              ? (drawn.traffic.find((f) => f.fleet.id === hit.id)?.at ?? null)
              : null
      const tapWins = ring !== null && fightTapWins(ring, hit === null ? null : hit.kind === 'port' ? { kind: 'port' } : hit.kind === 'fleet' || hit.kind === 'merchant' ? { kind: hit.kind, id: hit.id } : null)
      if (ring && (tapWins || fightRimWins(ring, at, under, unitsPerPx))) {
        // the ring opens the fight's CARD; the battle screen opens only from Watch on it (owner 2026-11-15)
        setSelection((current) => toggleSelection(current, { kind: 'fight', id: ring.id }))
        return
      }
      if (hit?.kind === 'fleet') selectFleet(hit.id)
      if (hit) {
        setSelection((current) => toggleSelection(current, hit))
        return
      }
      // A POINT OF OPEN WATER ANSWERS TO A DOUBLE PRESS (owner row 172, 2026-10-20: *"When I press
      // a map, it shows the coordinate. But this is uncomfortable feature since I want to just move
      // around. Show coordinate when pressed twice."*). A single press on the water therefore does
      // what the owner asked the map to do when he touches it — nothing but what the hand did, a
      // pan — except that it still CLEARS whatever was open, which is the dismiss gesture every
      // map has and the one thing a player cannot do any other way on a phone. The count is the
      // surface's (useChartSurface's `presses`), so the rule is written once and the chart's other
      // targets are untouched: a harbour, a hull and a merchant all still answer the first press.
      if (presses < 2) {
        // THE SEAS FILTER ON: a press on the water opens the sea it lies in (the server's zone raster), and the same
        // sea again closes it.
        const zone = zoneTap.current?.(at) ?? null
        setSelection((current) => (zone ? toggleSelection(current, { kind: 'zone', code: zone }) : null))
        return
      }
      // THE ONE PICK of a point of open sea (features/map/seaPoint.ts), the Send tray's typed Sea point asks it too: water opens the
      // one Send on that point; land or a closed square says why on the strip, with nothing to send (owner 2026-12-15).
      const pick = pickSeaPoint(seaNav, squares, unproject(at))
      if (pick.kind === 'water') openSend({ at: pick.at })
      else setSelection({ kind: 'sea', at: pick.at, refused: pick.kind })
    },
    [model, ports, selectFleet, seaNav, fights, inFight, squares],
  )

  useEffect(() => {
    tapRef.current = onTap
  }, [onTap])

  // THE SEAS FILTER (owner, 2026-11-15: "have option to see seas"): each zone's border and its name. The sea limits are off
  // (owner, 2026-11-23), so a name carries no ask and no zone is marked closed. The borders and the names' places come from the
  // server's raster, worked out once per raster (src/chart/seaZones.ts).
  const zoneCode = seasOn && selection?.kind === 'zone' ? selection.code : null
  // 0514: while the seas bite, a sea closed to the fleet in hand says under its name what it asks that she does not hold (no fill: 2026-11-14)
  const shutSeas = useShutSeas()
  const handFleet = useCommandDraft((s) => s.fleetId)
  const shutHere = shutSeas.of(handFleet ?? fleetViews[0]?.id)
  const zones = useMemo<ZonesOnChart | null>(() => {
    if (!seasOn || !seaCells) return null
    const shape = zoneShapes(seaCells)
    const labels = seas.rows.flatMap((r) => {
      const at = shape.anchors.get(r.zone.code)
      if (!at || at.length === 0) return []
      const wall = shutHere[r.zone.code]
      return [{ code: r.zone.code, name: seaName(locale, { zoneName: r.zone.name }), at, selected: r.zone.code === zoneCode, ...(wall ? { note: seaWallAsks(locale, wall) } : {}) }]
    })
    return { outline: shape.outline, labels }
  }, [seasOn, seaCells, seas.rows, locale, zoneCode, shutHere])
  useEffect(() => {
    zoneTap.current = seasOn && seaCells ? (at: Point) => {
      const ll = unproject(at)
      return zoneAt(seaCells, ll.lat, ll.lon)
    } : null
  }, [seasOn, seaCells])
  // 0591: the closed square pressed, as her chart reads it now (once she opens it, it is still shown: the tray says it is open)
  const squarePressed = selection?.kind === 'square' && squares ? (squares.squares.find((q) => q.id === selection.id) ?? null) : null
  const zoneRow = zoneCode !== null ? (seas.rows.find((r) => r.zone.code === zoneCode) ?? null) : null

  // THE REGIONS FILTER (row 93): off is the map as it was; on hands the tints to the picture.
  const regionsOn = layer === 'regions' && shown('mapTools')
  // 0143 (D14) asked for the flags with Regions on only. The owner, 2026-10-18: "beside the name show
  // flag that are influenced by" — every harbour's name carries the bundled flag of the nation that
  // holds it, at every zoom; measured legible and clean at 1440×900 and 390×844 (PR screenshots).
  const heldFlags = usePortFlags(true)
  // 0484: with the Race layer on, a contested city someone leads this week carries its LEADER's flag (the rest keep their holder's)
  const portFlags = useMemo(
    () => (raceOn && race ? new Map([...(heldFlags ?? []), ...race.cities.map((c) => [c.port, c.nation] as const)]) : heldFlags),
    [raceOn, race, heldFlags],
  )
  const allegiance = useWorld((s) => s.allegiance)
  const loadAllegiance = useWorld((s) => s.loadAllegiance)
  const openPort = selection?.kind === 'port' ? selection.code : null
  // A city panel that opens reads the flags again (they change once a day; the beat asks hourly).
  useEffect(() => {
    if (openPort !== null) void loadAllegiance()
  }, [openPort, loadAllegiance])

  // THE MINIMAP ONLY WHEN THE PLAYER HAS LEFT THE OPENING FRAME (./frame.ts says why), UNLESS THE PLAYER HAS
  // RESIZED, FOLDED OR UNFOLDED IT ON PURPOSE (owner, 2026-11-14): then it obeys them at every zoom.
  const minimapPrefs = useMinimapPrefs()
  const aspect = surface.width > 0 && surface.height > 0 ? surface.width / surface.height : null
  const zoomed =
    aspect !== null &&
    surface.view !== null &&
    viewLeftFrame(surface.view, clampView(fitView(frameBounds(aspect), aspect), aspect, limit))

  // WHAT THE TRAY IS ABOUT. A stable object per selection, so the send flow's effects key on it.
  const selectedFleet =
    selection?.kind === 'fleet' ? (model.fleets.find((f) => f.fleet.id === selection.id) ?? null) : null
  const place = useMemo(() => {
    if (selection?.kind === 'port') {
      const port = portsByCode.get(selection.code)
      return port ? { dest: { kind: 'port' as const, code: port.code, name: port.name }, port, refused: null } : null
    }
    if (selection?.kind === 'sea') return { dest: { kind: 'sea' as const, at: selection.at }, port: null, refused: selection.refused ?? null }
    return null
  }, [selection, portsByCode])
  const placeGrey = fog !== null && place?.port != null && portFogState(fog, place.port) !== 'sight'
  // THE SEA THE PLACE IS IN (while the Seas filter is on): named on the tray's line. A harbour is placed at its roads.
  const placeSea = useMemo(() => {
    if (!place || !seaCells) return null
    const at = place.port ? place.port.roadstead : place.dest.kind === 'sea' ? place.dest.at : null
    const code = at ? zoneAt(seaCells, at.lat, at.lon) : null
    const row = code === null ? null : (seas.rows.find((r) => r.zone.code === code) ?? null)
    return row ? { name: row.zone.name } : null
  }, [place, seaCells, seas.rows])
  const placePortCode = place?.port?.code ?? null
  const placePortId = placePortCode ? (snapshotPorts.find((p) => p.code === placePortCode)?.id ?? null) : null
  // A MERCHANT OPENED FROM THE CITY'S LIST (2026-10-13) is remembered WITH the harbour she was
  // opened from: once she is the selection the city is not, and her row — the sheet's peek line,
  // and the only place a RESTING merchant is served at all (the sea window drops her) — would be
  // gone with it. So the harbour's read stays asked for while her sheet is open.
  const [viaHarbour, setViaHarbour] = useState<{ id: string; code: string; fleet: string } | null>(null)
  const harbourId = placePortId ?? (merchantId !== null && viaHarbour?.fleet === merchantId ? viaHarbour.id : null)
  const harbourCode = placePortCode ?? (merchantId !== null && viaHarbour?.fleet === merchantId ? viaHarbour.code : null)
  const merchantsHere = useMerchantsHere(shown('otherShips') ? harbourId : null)
  // EVERY merchant the harbour concerns goes to the tray, unfiltered (owner, 2026-10-14: *"i press
  // a city and i see no ship info"* — a filter to the ones lying here left almost every city blank
  // once 0116 cut a rest to two minutes). The tray groups them (src/live/merchantGroups.ts).
  const harbourRows = merchantsHere.view?.enabled && merchantsHere.view.port === harbourCode ? merchantsHere.view.merchants : NO_MERCHANTS
  // Her row: the sea window's when she is on the water, else the harbour's own (a resting
  // merchant is served by the harbour and by nothing else — chartModel.ts, 2026-10-13).
  const selectedMerchant = merchantId
    ? (trafficRows.find((t) => t.id === merchantId) ?? harbourRows.find((t) => t.id === merchantId) ?? null)
    : null
  // the battle whose ring was pressed: its served card, kept as last served once the ring has left the map, so a
  // reader of the result is not shut out when the server stops serving it
  const fightId = selection?.kind === 'fight' ? selection.id : null
  const servedFight = fightId !== null ? (fightCards.find((c) => c.id === fightId) ?? null) : null
  const [keptFight, setKeptFight] = useState(servedFight)
  if (servedFight !== null && servedFight !== keptFight) setKeptFight(servedFight)
  const openFight = fightId !== null ? (servedFight ?? (keptFight?.id === fightId ? keptFight : null)) : null
  const panelOpen = selectedFleet !== null || selectedMerchant !== null || openFight !== null || zoneRow !== null

  // ── GO TO (src/chart/goTo.ts) — this screen is the one taker ──────────────────────────────────
  // A request is resolved to a coordinate through THIS chart's model — `goToPoint`'s rule, handed
  // the model and the served rows: a harbour by its code; a fleet or a merchant by the mark the
  // chart drew for her, else by her own row (a merchant resting in a harbour is not drawn, and
  // neither is one outside the capped sea window). Then the zoom glide carries the view there and
  // the marker rings it. Nothing is selected or closed: the panel the link was in stays as it was —
  // unless the side panels leave too little clear glass (a phone), when they FOLD, still mounted,
  // until the tab at the edge or the next tap on the chart brings them back.
  const [mark, setMark] = useState<{ at: LatLon; seq: number } | null>(null)
  const [foldedFor, setFoldedFor] = useState<{ selection: MapSelection } | null>(null)
  const folded = panelOpen && foldedFor !== null && foldedFor.selection === selection
  const take = useRef<(request: { target: GoToTarget; seq: number }) => void>(() => {})
  useEffect(() => {
    const portAt = (code: string): LatLon | null => {
      const p = portsByCode.get(code)
      return p ? { lat: p.lat, lon: p.lon } : null
    }
    // THE RESOLUTION IS `goToPoint`'s (src/chart/goTo.ts), not this screen's: this hands it the
    // three questions it may ask of the live chart and nothing else.
    const resolve = (t: GoToTarget): LatLon | null =>
      goToPoint(t, {
        portAt,
        drawnAt: (id) =>
          (model.fleets.find((f) => f.fleet.id === id) ?? model.traffic.find((f) => f.fleet.id === id))?.at ?? null,
        rowOf: (id) => harbourRows.find((r) => r.id === id) ?? trafficRows.find((r) => r.id === id) ?? null,
      })
    take.current = (request) => {
      const at = resolve(request.target)
      const element = chartRef.current
      if (!at || !element) return
      // How much glass the side panels leave clear, measured off the page (they fold and slide).
      const rect = element.getBoundingClientRect()
      let clear = rect.width
      for (const node of element.querySelectorAll('[data-tray-mode="side"], [data-tray-mode="side-next"]')) {
        clear = Math.min(clear, node.getBoundingClientRect().left - rect.left)
      }
      let u = 0.5
      let clearShare = 1
      if (clear < rect.width - 1) {
        if (clear >= GOTO_MIN_CLEAR_PX) {
          u = clear / 2 / rect.width
          clearShare = clear / rect.width
        } else setFoldedFor({ selection })
      }
      // How close it lands is chartView.ts `goToSpan`'s, the one rule (a readable band).
      surface.glideTo(at, (current) => goToSpan(current, clearShare), u)
      setMark({ at, seq: request.seq })
      // a go-to that asks for the harbour's tray (the goal card's press to the yard's city) selects it, so its Sail press is up
      if (request.target.kind === 'port' && request.target.open) setSelection({ kind: 'port', code: request.target.code })
      // a go-to to a closed square (the quest line's next-square goal) brings its tray up, as her own press on the square would
      if (request.target.kind === 'square') setSelection({ kind: 'square', id: request.target.id })
    }
  })
  const measured = surface.view !== null
  // THE SEND TRAY'S ONE MOVE OF THE MAP, as it opens: her first stop, or she herself, is brought onto the glass the tray leaves clear, unless
  // it is there already. No tap after that moves the map.
  const [cameWith] = useState(askN)
  const sendAt = useRef<() => void>(() => {})
  useEffect(() => {
    sendAt.current = () => {
      const element = chartRef.current
      if (!element || !surface.view || !box || !send.fleet) return
      const first = send.route.kept[0]
      const id = send.fleet.id
      const at = (first ? portsByCode.get(first) : null) ?? send.route.sea ?? model.fleets.find((f) => f.fleet.id === id)?.at
      if (!at) return
      const glass = element.getBoundingClientRect()
      const tray = element.querySelector('[data-tray-mode="over"]')?.getBoundingClientRect()
      // beside the tray when it stands at the side, above it when it lies at the foot: told by its width, for it may still be sliding in
      const beside = tray !== undefined && tray.width < glass.width - 1
      const w = beside ? glass.width - tray.width : glass.width
      const h = tray && !beside ? tray.top - glass.top : glass.height
      const p = project(at)
      const x = ((p.x - box.x) / box.width) * glass.width
      const y = ((p.y - box.y) / box.height) * glass.height
      const edge = 48
      const seen = x > edge && x < w - edge && y > edge && y < h - edge
      const share = w / glass.width
      // sent from this Map, the zoom is hers and stays; come from HQ or Fleets, it is brought close enough to read (goToSpan)
      const spanFor = (current: number) => (askN === cameWith ? goToSpan(current, share) : current)
      if (seen && Math.abs(spanFor(surface.view.spanX) - surface.view.spanX) < 1e-6) return
      surface.glideTo({ lat: at.lat, lon: at.lon }, spanFor, w / 2 / glass.width, h / 2 / glass.height)
    }
  })
  const sendReady = measured && askN !== null && send.fleet !== null
  useEffect(() => {
    if (!sendReady) return
    const frame = requestAnimationFrame(() => sendAt.current())
    return () => cancelAnimationFrame(frame)
    // another fleet picked in the tray is brought onto the glass the same way (2026-12-28: the map stayed on the first one)
  }, [sendReady, askN, sendFleetId])
  useEffect(() => {
    if (!measured) return
    useGoTo.setState((s) => ({ charts: s.charts + 1 }))
    const run = () => {
      const request = useGoTo.getState().take()
      if (request) take.current(request)
    }
    // A request held while the tab was down is taken on the first frame the view is committed.
    const frame = requestAnimationFrame(run)
    const unsubscribe = useGoTo.subscribe((s) => {
      if (s.request) run()
    })
    return () => {
      cancelAnimationFrame(frame)
      unsubscribe()
      useGoTo.setState((s) => ({ charts: s.charts - 1 }))
    }
  }, [measured])
  useEffect(() => {
    if (!mark) return
    const id = window.setTimeout(() => setMark(null), GOTO_MARK_MS)
    return () => window.clearTimeout(id)
  }, [mark])

  return (
    <>
    <div
      ref={chartRef}
      {...surface.handlers}
      data-panels-folded={folded || undefined}
      // `touchClass` is the hook's (posture and `touch-action` are ONE fact); `bv-sea` paints the
      // frames before `box` is measured, so nothing flashes where the sea will be.
      className={`bv-sea relative h-full w-full ${surface.touchClass} select-none overflow-hidden`}
      data-testid="map-chart"
    >
      {box && (
        <ChartCanvas
          model={model}
          ports={ports}
          box={box}
          unitsPerPx={surface.unitsPerPx}
          coast={shore.coast}
          seas={seasDrawn}
          regions={regionsOn ? backdrop.regions : null}
          zones={zones}
          portFlags={portFlags}
          islets={shore.islets}
          fights={fights}
          events={eventMarks}
          inFight={inFight}
          fog={fog}
          squares={squares}
          closedWord={t('map.squareClosed')}
          squareSale={squareSale}
          squareOpened={openedSquare}
          selection={selection}
          plannedD={sendOpen ? send.plannedD : routeView ? routeD : pathD}
          pathStops={sendOpen ? send.stops : routeView ? routeStops : shipPath.stops}
          // Every `CHART_CHROME` box, so no harbour's name prints under the pill, the zoom column,
          // the minimap or the tray.
          keepOut={surface.chromeBoxes}
          ariaLabel={t('map.chartLabel')}
          className="absolute inset-0 h-full w-full"
        />
      )}

      {mark && box && <GoToMarker key={mark.seq} at={mark.at} box={box} width={surface.width} height={surface.height} />}

      {/* THE CHROME LAYER — corners only; pointer-transparent itself so it can never swallow a
          pan, and each child that is meant to be pressed turns pointer events back on.
          ITS RIGHT EDGE GIVES WAY TO AN OPEN SIDE TRAY from `lg` (screenLayout.ts
          `chromeAsideSideTrayClass`), so the zoom column and Regions are never left underneath the
          panel; below `lg` the panel covers the glass and the chrome keeps its full width under it. */}
      <div
        className={`pointer-events-none absolute inset-0 z-10 ${
          (panelOpen && !folded) || sendOpen ? chromeAsideSideTrayClass() : ''
        }`}
      >
        {surface.width > 0 && (
          <FleetsCorner
            model={model}
            portsByCode={portsByCode}
            selectedId={selection?.kind === 'fleet' ? selection.id : null}
            nowMs={nowMs}
            // Selecting from the LIST also brings the chart to her — a view change and nothing else.
            onSelect={(id) => {
              // in route mode, and while the Send tray stands, the list only brings the chart to her
              if (routeFor === null && !sendOpen) {
                selectFleet(id)
                setSelection((current) => toggleSelection(current, { kind: 'fleet', id }))
              }
              const target = model.fleets.find((f) => f.fleet.id === id)
              if (target) surface.centreOn(target.at)
            }}
          />
        )}

        <ViewControls
          surface={surface}
          findAriaLabel={t('map.findFleets')}
          findTestId="map-find"
          testId="map-view-controls"
          seas={shown('codex')}
          race={race !== null}
          prices={mapPin !== null}
          filterMenu={shown('mapTools')}
        />

        {/* THE CORNER: where the mouse is (./PointerCoords.tsx), a missing coast, and the minimap. */}
        {(
          <div className="pointer-events-auto absolute bottom-3 left-3 flex flex-col items-start gap-1">
            {pricesOn && mapPin && <PricesKey good={mapPin} known={priceRows ? priceRows.length : null} />}
            {shown('mapTools') && <PointerCoords chart={chartRef} box={box} />}
            {backdrop.error && <p className="text-t-caption text-ink-faint">{t('map.noCoast')}</p>}
            {/* 0526: no overview under the fog: it would draw the whole world's coast */}
            {shown('mapTools') && !fog && (zoomed || minimapChosen(minimapPrefs)) && surface.width > 0 && (
              <Minimap
                model={model}
                ports={ports}
                coast={backdrop.coast}
                viewport={box}
                squares={squares}
                limit={limit}
                onJump={surface.centreOn}
                ariaLabel={t('map.overview')}
                glass={{ width: surface.width, height: surface.height }}
                words={{ fold: t('map.miniFold'), open: t('map.miniOpen'), size: t('map.miniSize') }}
              />
            )}
          </div>
        )}
      </div>

      {/* THE FOLDED PANELS' TAB (a go-to on a narrow glass): one press brings them back. */}
      {folded && (
        <button
          type="button"
          {...CHART_CHROME}
          onClick={() => setFoldedFor(null)}
          aria-label={t('map.showPanel')}
          data-testid="map-unfold"
          className="absolute right-0 top-1/2 z-20 flex h-14 w-8 -translate-y-1/2 items-center justify-center rounded-l-control bg-surface text-ink-muted shadow-sheet"
        >
          <Icon name="chevron" size={18} className="rotate-180" />
        </button>
      )}

      {/* THE TRAY — one at a time, keyed by what was tapped so the next tap starts it at peek. */}
      {routeView && (
        <RouteBar
          fleetName={routeView.name}
          route={route}
          name={(code) => portsByCode.get(code)?.name ?? code}
          onCancel={endRoute}
          onFinal={() => void finalRoute()}
          onRepeat={setRepeatStops}
        />
      )}
      {selectedFleet && !routeView && (
        <VoyageTray
          key={selectedFleet.fleet.id}
          fleet={selectedFleet}
          portsByCode={portsByCode}
          nowMs={nowMs}
          onClose={() => setSelection(null)}
          onSetRoute={() => startRoute(selectedFleet.fleet.id)}
        />
      )}
      {selectedMerchant && cargoId !== null && (
        <CargoSheet
          key={selectedMerchant.id}
          mode="side"
          card={cargoCard && cargoCard.fleet.id === selectedMerchant.id ? cargoCard : null}
          line={<PlaceLine parts={merchantParts(selectedMerchant, (c) => portsByCode.get(c)?.name ?? c, nowMs)} />}
          onClose={() => setSelection(null)}
        />
      )}
      {selectedMerchant && navyId !== null && (
        <NavySheet
          key={selectedMerchant.id}
          mode="side"
          card={navyCard && navyCard.fleet.id === selectedMerchant.id ? navyCard : null}
          line={<PlaceLine parts={merchantParts(selectedMerchant, (c) => portsByCode.get(c)?.name ?? c, nowMs)} />}
          onClose={() => setSelection(null)}
        />
      )}
      {selectedMerchant && pirateId !== null && (
        <PirateSheet
          key={selectedMerchant.id}
          mode="side"
          card={pirateCard && pirateCard.fleet.id === selectedMerchant.id ? pirateCard : null}
          line={<PlaceLine parts={merchantParts(selectedMerchant, (c) => portsByCode.get(c)?.name ?? c, nowMs)} />}
          onClose={() => setSelection(null)}
        />
      )}
      {selectedMerchant && cargoId === null && navyId === null && pirateId === null && (
        <MerchantSheet
          key={selectedMerchant.id}
          mode="side"
          card={card && card.fleet.id === selectedMerchant.id ? card : null}
          line={<PlaceLine parts={merchantParts(selectedMerchant, (c) => portsByCode.get(c)?.name ?? c, nowMs)} />}
          onClose={() => setSelection(null)}
        />
      )}
      {squarePressed && !routeView && (
        <SquareTray key={squarePressed.id} square={squarePressed} onClose={() => setSelection(null)} onOpened={setOpenedSquare} />
      )}
      {zoneRow && !routeView && (
        <ZoneTray key={zoneRow.zone.code} row={zoneRow} onClose={() => setSelection(null)} />
      )}
      {openFight && !routeView && (
        <FightSheet
          key={openFight.id}
          mode="side"
          card={openFight}
          onClose={() => setSelection(null)}
          actions={
            <>
              {openFight.ticks && (
                <Button variant="primary" onClick={() => setBattleId(openFight.id)} data-testid="fight-sheet-watch">
                  {t('join.watch')}
                </Button>
              )}
              <JoinBar card={openFight} fleets={joinFleets} nowMs={nowMs} allCards={fightCards} />
            </>
          }
        />
      )}
      <RouteSheet send={send} />
      {place && (
        <SendFleet
          key={place.dest.kind === 'port' ? place.dest.code : pointToken(place.dest.at)}
          dest={place.dest}
          sea={placeSea}
          unseen={placeGrey}
          // 0526: a city she knows but does not have in sight can be sailed to, and nothing about it is shown
          line={
            place.port
              ? placeGrey
                ? t('map.fogKnown')
                : portLine(model, place.port, harbourRows, portNationOf(allegiance, place.port.code))
              : place.refused === 'land'
                ? t('map.seaLand')
                : place.refused === 'shut'
                  ? t('map.seaShut')
                  : t('map.openSea')
          }
          sendable={place.refused === null}
          harbour={
            place.port && !placeGrey && shown('otherShips') && (
              <CityHarbour
                portCode={place.port.code}
                merchants={harbourRows}
                landed={!shown('otherShips') || (merchantsHere.view !== null && (!merchantsHere.view.enabled || merchantsHere.view.port === harbourCode))}
                here={fleetsAtPort(model, place.port.code)}
                bound={fleetsBoundFor(model, place.port.code)}
                portsByCode={portsByCode}
                nowMs={nowMs}
                // A MERCHANT IS READ, NEVER COMMANDED — from the list exactly as from her hull.
                onOpenMerchant={(id) => {
                  if (placePortId && placePortCode) setViaHarbour({ id: placePortId, code: placePortCode, fleet: id })
                  setSelection({ kind: 'merchant', id })
                }}
                // YOURS opens her own panel, as a tap on her hull does.
                onOpenFleet={(id) => {
                  selectFleet(id)
                  setSelection({ kind: 'fleet', id })
                }}
              />
            )
          }
          onClose={() => setSelection(null)}
        />
      )}
    </div>
    {/* THE BATTLE SCREEN stands BESIDE the chart's surface too (owner 2026-11-15: "i can't close it"): drawn inside it, the
        surface took the press on Close for a gesture of its own (it captures the pointer) and the button never heard its click. */}
    {battleId !== null && (
      <BattleScreen
        key={battleId}
        battleId={battleId}
        onClose={() => setBattleId(null)}
        actions={(() => {
          const card = fightCards.find((c) => c.id === battleId) ?? (openFight?.id === battleId ? openFight : null)
          return card ? <JoinBar card={card} fleets={joinFleets} nowMs={nowMs} allCards={fightCards} /> : null
        })()}
      />
    )}
    {/* REPEAT'S PAGE stands BESIDE the chart's surface, not in it: a press or a wheel on the page is the page's, never
        a pan, a zoom or a tap on the sea under it. */}
    {routeView && repeatStops && (
      <DetailPage title={t('map.routeTitle')} onClose={closeRepeat} data-testid="route-repeat-page">
        <RouteEditor fleet={routeView} route={null} seed={repeatStops} onDone={repeatDone} />
      </DetailPage>
    )}
    </>
  )
}
