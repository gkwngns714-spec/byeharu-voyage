import { useEffect, useMemo, useRef, useState } from 'react'
import { loopD, type PathStop } from '../../chart'
import { useCommandDraft } from '../../domain/order'
import { properName, t as tNow } from '../../lib/i18n'
import type { FleetView } from '../../lib/rpc'
import { useRouteBuilder, type RouteBuilder } from '../../live/route/useRouteBuilder'
import { useWorld } from '../../live/worldStore'
import { useRouteSheet, type SendAsk } from './routeSeed'

// THE SEND ON THE MAP (UX plan B3): which fleet the open tray is about, the route builder behind it, and that route as the chart draws
// it. The chart (MapScreen.tsx) hands its taps to `route`; the tray (app/RouteSheet.tsx) draws the same `route`. One draft, two faces.

export interface SendRoute {
  /** What was asked; null: no tray. */
  readonly ask: SendAsk | null
  readonly fleet: FleetView | null
  readonly route: RouteBuilder
  /** The same stops for another fleet of hers. */
  readonly pick: (id: string) => void
  /** A place tapped on the chart: the next stop. */
  readonly tap: (code: string) => void
  readonly close: () => void
  readonly plannedD: string | null
  readonly stops: readonly PathStop[]
}

/** The fleet a send opens on: the one named, the one in hand, the first lying in port, the first of all; never one already at the city. */
function firstFleet(fleets: readonly FleetView[], ask: SendAsk, hand: string | null): FleetView | null {
  const named = fleets.find((f) => f.id === ask.fleetId)
  if (named) return named
  const away = fleets.filter((f) => ask.stops.length !== 1 || f.port !== ask.stops[0])
  return away.find((f) => f.id === hand) ?? away.find((f) => f.status === 'DOCKED') ?? away[0] ?? fleets[0] ?? null
}

export function useSendRoute(): SendRoute {
  const ask = useRouteSheet((s) => s.send)
  const close = useRouteSheet((s) => s.close)
  const fleets = useWorld((s) => s.fleets)
  const hand = useCommandDraft((s) => s.fleetId)
  const selectFleet = useCommandDraft((s) => s.selectFleet)
  const [taken, setTaken] = useState<{ n: number; fleetId: string } | null>(null)
  const fleet = ask && taken?.n === ask.n ? (fleets.find((f) => f.id === taken.fleetId) ?? null) : null
  const route = useRouteBuilder(fleet, { send: true })
  const portByCode = useWorld((s) => s.portByCode)
  // A CAPE OR A STRAIT is a named point of open sea: no leg into it can be judged as a harbour's is, so it is a sea point, the last stop
  const seaPlace = (code: string) => {
    const p = portByCode[code]
    return p?.kind === 'SEA_PLACE' ? { lat: p.roadstead.lat, lon: p.roadstead.lon } : null
  }
  const tap = (code: string) => {
    const at = seaPlace(code)
    if (at) route.setSea(at)
    else route.add(code)
  }

  // A NEW ASKING: its fleet and its stops, taken on the render that first holds both
  if (ask && taken?.n !== ask.n) {
    const first = firstFleet(fleets, ask, hand)
    if (first) {
      setTaken({ n: ask.n, fleetId: first.id })
      const last = ask.stops.length > 0 ? seaPlace(ask.stops[ask.stops.length - 1]) : null
      route.seed(first.id, last ? ask.stops.slice(0, -1) : ask.stops, ask.at ?? last, ask.keep)
    }
  }
  const pick = (id: string) => {
    if (!ask || fleet?.id === id) return
    selectFleet(id)
    setTaken({ n: ask.n, fleetId: id })
    route.hand(id)
  }

  // THE MAP LEFT THE GLASS: the tray goes with it. A development double mount sets `up` again before the clock runs.
  const up = useRef(false)
  useEffect(() => {
    up.current = true
    return () => {
      up.current = false
      const n = useRouteSheet.getState().asked
      window.setTimeout(() => {
        if (!up.current && useRouteSheet.getState().asked === n) useRouteSheet.getState().close()
      }, 0)
    }
  }, [])

  const { legs, seaLeg } = route
  const courses = useMemo(
    () => [...legs.map((l) => l.path), ...(seaLeg ? [seaLeg.path] : [])].map((path) => path.map(([lat, lon]) => ({ lat, lon }))),
    [legs, seaLeg],
  )
  const plannedD = useMemo(() => (courses.length > 0 ? loopD(courses) : null), [courses])
  // HER OWN CITY IS NAMED WHILE SHE LIES THERE (2026-12-28: the word "Now" stands on her city's mark and keeps its name off the chart,
  // so the nearest name on the glass was the next city's, and a tap on it added the wrong stop): the word is "Now" and the city
  const lies = fleet?.status === 'DOCKED' && fleet.port ? (portByCode[fleet.port]?.name ?? null) : null
  const stops = useMemo<readonly PathStop[]>(() => {
    const now = courses[0]?.[0]
    const word = lies ? `${tNow('desk.now')} ${properName('port', lies, lies)}` : tNow('desk.now')
    return [
      ...(now ? [{ at: now, n: 0, days: null, label: word }] : []),
      ...courses.flatMap((c, i) => (c.length > 0 ? [{ at: c[c.length - 1], n: i + 1, days: null }] : [])),
    ]
  }, [courses, lies])

  return { ask, fleet, route, pick, tap, close, plannedD, stops }
}
