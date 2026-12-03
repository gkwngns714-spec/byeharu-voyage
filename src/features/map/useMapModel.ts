import { useCallback, useMemo, useRef, useState, type RefObject } from 'react'
import type { Point, ViewBox } from '../../lib/geo'
import type { FleetView, SnapshotPort } from '../../lib/rpc'
import {
  buildChartModel,
  fightPinsOf,
  fogModel,
  fogPorts,
  knownPortsKey,
  mapFightsOf,
  mapFleetsOf,
  openingBounds,
  pinFleets,
  pinTraffic,
  useBackdrop,
  useChartShore,
  useChartSurface,
  type MapEventMark,
  type MapSelection,
  type MapTraffic,
} from '../../chart'
import { useCommandDraft } from '../../domain/order'
import { useArmadas } from '../../live/armadas'
import { fleetsInFight, type JoinFleet } from '../../live/battle/joinOffers'
import { useChartFog } from '../../live/useChartFog'
import { useFights } from '../../live/useFights'
import { useHqPorts } from '../../live/useHqPorts'
import { useReachablePorts } from '../../live/useReachablePorts'
import { useWorldEvents } from '../../live/useWorldEvents'
import type { litRace } from '../../live/useNationRace'
import { useWorld } from '../../live/worldStore'
import { armadaMarks } from './armadaMarks'

// THE CHART'S DATA — everything the picture, the hit test and the panels read, built from the served rows in one place.
//
// THE SURFACE COMES BEFORE THE MODEL (2026-11-14): the ports the model is built from are set on the shore that is on the glass
// (useChartShore), and that shore is the view's. So the surface is made here too, handed the tap as one stable function that
// calls the real one (`tap`, the caller's ref, which needs the model): the surface never sees it change.

/** The view before the glass is measured: nothing, which is no fine coast. */
const NO_VIEW: ViewBox = { x: 0, y: 0, width: 0, height: 0 }

export type ChartTap = (at: Point, unitsPerPx: number, view: ViewBox, presses: number) => void

export function useMapModel({
  snapshotPorts,
  fleetViews,
  traffic,
  readAt,
  trafficReadAt,
  nowMs,
  selection,
  routeFor,
  race,
  raceOn,
  chartRef,
  tap,
}: {
  snapshotPorts: readonly SnapshotPort[]
  fleetViews: readonly FleetView[]
  traffic: readonly MapTraffic[]
  readAt: number | null
  trafficReadAt: number | null
  nowMs: number
  selection: MapSelection
  routeFor: string | null
  race: ReturnType<typeof litRace>
  raceOn: boolean
  chartRef: RefObject<HTMLDivElement | null>
  tap: RefObject<ChartTap | null>
}) {
  // THE COUNTRIES' CAPITALS (2026-11-15): their marks and names stay furthest out.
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

  // THE CITIES THE FLEET IN HAND CAN SAIL TO (owner 2026-12-01), ringed: the fleet pressed on the chart, else the one in hand
  // app-wide, else the first in port. The server's verdict (src/live/useReachablePorts.ts: world.route_legs), never a reach worked
  // out here: only cities within her direct reach are ringed.
  const draftFleetId = useCommandDraft((s) => s.fleetId)
  const reachFleet = useMemo(() => {
    const id = routeFor ?? (selection?.kind === 'fleet' ? selection.id : null) ?? draftFleetId
    return (id ? fleetViews.find((f) => f.id === id) : undefined) ?? fleetViews.find((f) => f.status === 'DOCKED') ?? null
  }, [routeFor, selection, draftFleetId, fleetViews])
  const reachPorts = useReachablePorts(reachFleet, snapshotPorts)
  const backdrop = useBackdrop(snapshotPorts, capitals, hqPorts, reachPorts)

  // THE OPENING VIEW frames WHAT YOU HAVE, from a model AT MOUNT, once: it is the frame ⌖ returns to. It reads the ports on the
  // WORLD coast (the backdrop's), never the shore on the glass: the frame decides the view, the view decides the shore.
  const [openingModel] = useState(() => buildChartModel(fleets, backdrop.ports, [], { nowMs, readAtMs: readAt }, traffic, trafficReadAt))
  const frameBounds = useCallback(
    (aspect: number) => openingBounds(openingModel.focusPoints, openingModel.motionPoints, backdrop.ports, aspect),
    [openingModel, backdrop.ports],
  )
  const stableTap = useCallback<ChartTap>((at, unitsPerPx, view, presses) => tap.current?.(at, unitsPerPx, view, presses), [tap])
  const surface = useChartSurface(chartRef, frameBounds, stableTap)
  const box = surface.viewBox
  const shore = useChartShore(backdrop, box ?? NO_VIEW, surface.unitsPerPx)
  const allPorts = shore.ports
  const portsByCode = useMemo(() => new Map(allPorts.map((p) => [p.code, p])), [allPorts])

  // THE BATTLES BEING FOUGHT (0364): each a red ring round its fleets. Asked only while this screen is mounted.
  const fightCards = useFights()
  const fights = useMemo(() => mapFightsOf(fightCards), [fightCards])
  // 0469: THE WORLD EVENTS (a famine, a festival, a blockade), and 0484's race rings while the Race layer is on.
  const worldEvents = useWorldEvents()
  const events = useMemo<MapEventMark[]>(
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
    ],
    [worldEvents, portsByCode, raceOn, race],
  )
  // EVERY FLEET OF A FIGHT STANDS AT THE FIGHT while it is fought (src/chart/fightPins.ts).
  const pins = useMemo(() => fightPinsOf(fightCards), [fightCards])
  const myFleetIds = useMemo(() => new Set(fleetViews.map((f) => f.id)), [fleetViews])
  const fleetsDrawn = useMemo(() => pinFleets(fleets, pins), [fleets, pins])
  const trafficDrawn = useMemo(() => pinTraffic(traffic, pins, myFleetIds), [traffic, pins, myFleetIds])
  const fullModel = useMemo(
    () => buildChartModel(fleetsDrawn, allPorts, [], { nowMs, readAtMs: readAt }, trafficDrawn, trafficReadAt),
    [fleetsDrawn, allPorts, nowMs, readAt, trafficDrawn, trafficReadAt],
  )
  // 0526 — THE FOG (src/chart/fog.ts): lit, the map holds only the cities she has in sight or knows and the merchants in sight;
  // the hit test, the names and the picture all read these two, so what can be pressed is what is drawn. Dark: the full lists.
  const fog = useChartFog(fullModel.fleets)
  const knownKey = fog ? knownPortsKey(fog, allPorts) : null
  const ports = useMemo(() => (knownKey === null ? allPorts : fogPorts(allPorts, knownKey)), [allPorts, knownKey])
  const model = useMemo(() => (fog ? fogModel(fullModel, fog) : fullModel), [fullModel, fog])

  // TICK COMBAT (docs/design/tick-combat.md 8, 9.4): every ship in a battle being fought is drawn on a red ground, and her fleets
  // are weighed for the Join bar at the chart's own place for each.
  const inFight = useMemo(() => fleetsInFight(fightCards), [fightCards])
  const joinFleets = useMemo<JoinFleet[]>(() => {
    const at = new Map(model.fleets.map((f) => [f.fleet.id, f.at]))
    return fleetViews.map((f) => ({ id: f.id, name: f.name, at: at.get(f.id) ?? null, status: f.status, busyUntil: f.busy_until, peaceUntil: f.peace_until ?? null }))
  }, [fleetViews, model.fleets])

  return { backdrop, frameBounds, surface, shore, allPorts, portsByCode, ports, model, fog, fightCards, fights, events, inFight, joinFleets }
}

export type MapModel = ReturnType<typeof useMapModel>

/** A ref the caller fills with the real tap, once the model it needs exists. */
export function useTapRef() {
  return useRef<ChartTap | null>(null)
}
