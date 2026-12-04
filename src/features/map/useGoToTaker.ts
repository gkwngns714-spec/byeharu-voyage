import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import type { LatLon } from '../../lib/geo'
import type { PortMerchant, TrafficFleet } from '../../lib/rpc'
import { goToPoint, goToSpan, GOTO_MARK_MS, useGoTo, type GoToTarget, type MapSelection } from '../../chart'
import type { MapModel } from './useMapModel'

// GO TO (src/chart/goTo.ts) — this screen is the one taker. A request is resolved to a coordinate through THIS chart's model
// (`goToPoint`'s rule, handed the model and the served rows), the zoom glide carries the view there and the marker rings it.
// Nothing is selected or closed, unless the request asks for a harbour's order (the goal card's press to the yard's city).
// Nothing covers the chart any more (the order stands beside or under it), so the view always lands in the middle of the glass.

export function useGoToTaker({
  chart,
  harbourRows,
  trafficRows,
  setSelection,
}: {
  chart: Pick<MapModel, 'model' | 'portsByCode' | 'surface'>
  harbourRows: readonly PortMerchant[]
  trafficRows: readonly TrafficFleet[]
  setSelection: Dispatch<SetStateAction<MapSelection>>
}) {
  const { model, portsByCode, surface } = chart
  const [mark, setMark] = useState<{ at: LatLon; seq: number } | null>(null)
  const take = useRef<(request: { target: GoToTarget; seq: number }) => void>(() => {})
  useEffect(() => {
    const portAt = (code: string): LatLon | null => {
      const p = portsByCode.get(code)
      return p ? { lat: p.lat, lon: p.lon } : null
    }
    take.current = (request) => {
      const at = goToPoint(request.target, {
        portAt,
        drawnAt: (id) => (model.fleets.find((f) => f.fleet.id === id) ?? model.traffic.find((f) => f.fleet.id === id))?.at ?? null,
        rowOf: (id) => harbourRows.find((r) => r.id === id) ?? trafficRows.find((r) => r.id === id) ?? null,
      })
      if (!at) return
      // How close it lands is chartView.ts `goToSpan`'s, the one rule (a readable band).
      surface.glideTo(at, (current) => goToSpan(current, 1), 0.5)
      setMark({ at, seq: request.seq })
      if (request.target.kind === 'port' && request.target.open) setSelection({ kind: 'port', code: request.target.code })
    }
  })
  const measured = surface.view !== null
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
  return mark
}
