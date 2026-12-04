import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FleetView } from '../../lib/rpc'
import { loopD, type PathStop } from '../../chart'
import { t as tNow } from '../../lib/i18n'
import { useRouteBuilder } from './useRouteBuilder'
import { useRouteSeed } from './routeSeed'

// ROUTE MODE (owner row 209, docs/ROUTE_BUILDER.md): the ONE exception to "the map never takes an order" beside the send order.
// Started from a fleet's panel (Set route); while it lasts a city tap adds a stop (nothing else answers a tap), and the chart draws
// the route being built: numbered stops, the start said "Now", the stop not yet kept "?". Cancel or Final ends it.
// useRouteBuilder.ts decides; this hook holds whose route it is, the trip handed in from elsewhere (routeSeed.ts), and Repeat.

export function useRouteMode(
  fleetViews: readonly FleetView[],
  /** Route mode began, or a seed was taken: nothing else is selected while it lasts. */
  onBegin: () => void,
  /** A route was sent for her: she is selected, so the chart draws her new course. */
  onSent: (id: string) => void,
) {
  const [routeFor, setRouteFor] = useState<string | null>(null)
  const routeView = routeFor !== null ? (fleetViews.find((f) => f.id === routeFor) ?? null) : null
  const route = useRouteBuilder(routeView)

  /** A city's press while route mode lasts: the next stop. Null outside route mode (the chart's tap reads it). */
  const tap = useRef<((code: string) => void) | null>(null)
  useEffect(() => {
    tap.current = routeView ? route.tap : null
  })

  const start = (id: string) => {
    onBegin()
    setRouteFor(id)
  }
  const end = () => {
    route.reset()
    setRouteFor(null)
  }

  // A TRIP HANDED IN (routeSeed.ts; the build yard's "Plan trip"): route mode opens for that fleet with the stops kept, on the first
  // frame the map is up and whenever one is handed while it is up.
  const takeSeed = useRef<() => void>(() => {})
  useEffect(() => {
    takeSeed.current = () => {
      const waiting = useRouteSeed.getState().request
      if (!waiting || !fleetViews.some((f) => f.id === waiting.fleetId)) return
      useRouteSeed.getState().take()
      onBegin()
      setRouteFor(waiting.fleetId)
      route.seed(waiting.fleetId, waiting.stops)
    }
  })
  const fleetsRead = fleetViews.length > 0
  useEffect(() => {
    if (!fleetsRead) return
    const frame = requestAnimationFrame(() => takeSeed.current())
    const unsubscribe = useRouteSeed.subscribe((s) => {
      if (s.request) takeSeed.current()
    })
    return () => {
      cancelAnimationFrame(frame)
      unsubscribe()
    }
  }, [fleetsRead])

  const final = async () => {
    const id = routeFor
    if (!(await route.final()) || id === null) return
    end()
    onSent(id)
  }

  // REPEAT (B4): the kept stops, as a loop, in THE route editor (live/RouteEditor.tsx) on the one pop-up page. Back returns to the
  // builder with every stop still kept; a route that started ends route mode and selects her.
  const [repeatStops, setRepeatStops] = useState<readonly string[] | null>(null)
  const closeRepeat = useCallback(() => setRepeatStops(null), [])
  const repeatDone = (started?: boolean) => {
    const id = routeFor
    setRepeatStops(null)
    if (!started || id === null) return
    end()
    onSent(id)
  }

  const courses = useMemo(() => route.legs.map((l) => l.path.map(([lat, lon]) => ({ lat, lon }))), [route.legs])
  const d = useMemo(() => (courses.length > 0 ? loopD(courses) : null), [courses])
  const keptCount = route.kept.length
  const stops = useMemo<readonly PathStop[]>(() => {
    const out: PathStop[] = []
    const first = route.legs[0]?.path[0]
    if (first) out.push({ at: { lat: first[0], lon: first[1] }, n: 0, days: null, label: tNow('desk.now') })
    route.legs.forEach((leg, i) => {
      const last = leg.path[leg.path.length - 1]
      if (last) out.push({ at: { lat: last[0], lon: last[1] }, n: i + 1, days: null, ...(i >= keptCount ? { label: '?' } : {}) })
    })
    return out
  }, [route.legs, keptCount])

  return { routeFor, routeView, route, tap, start, end, final, repeatStops, setRepeatStops, closeRepeat, repeatDone, d, stops }
}

export type RouteMode = ReturnType<typeof useRouteMode>
