import { useRef, type PointerEvent } from 'react'
import type { ViewBox } from '../../lib/geo'
import type { FleetView } from '../../lib/rpc'
import { FleetPicture, type BerthState, type FleetPictureShip } from '../../components/ui'
import { legOf, useUnderway, type FleetOnChart } from '../../chart'
import { glassAt, LIFT, PLATE_H, stackOf } from './fleetPlateBoxes'
import { whereabouts } from '../../domain/fleet'

// HER FLEETS ON THE CHART, NAMED (2026-12-03, the paper chart; the owner: "a fleet is never drawn as one ship"): each of her fleets
// is its `FleetPicture` map mark, the one way a fleet is drawn: a dark, brass-edged plate with her flagship and the ships astern,
// her state, her count and her name, the brightest thing on the paper. It stands over her pin (src/chart/FleetsLayer.tsx) and
// sails with her (./underway's glide, the same frame as her hulls). A press on it selects her, as a press on her hull does.

/** Her state as the picture draws it: at sea, loading (busy at her quay), or idle. Where she is is `domain/fleet`'s one rule. */
function stateOf(view: FleetView | undefined, f: FleetOnChart, nowMs: number): BerthState {
  if (f.fleet.kind === 'sailing' || (view && whereabouts(view).kind === 'sailing')) return 'sea'
  return view?.busy_until && Date.parse(view.busy_until) > nowMs ? 'loading' : 'idle'
}

export function FleetPlates({
  fleets,
  views,
  box,
  unitsPerPx,
  selectedId,
  nowMs,
  onPress,
}: {
  fleets: readonly FleetOnChart[]
  views: readonly FleetView[]
  box: ViewBox
  unitsPerPx: number
  selectedId: string | null
  nowMs: number
  onPress: (id: string) => void
}) {
  const stack = stackOf(fleets)
  return (
    <div className="pointer-events-none absolute inset-0 z-[5] overflow-hidden" data-testid="map-fleet-plates">
      {fleets.map((f) => (
        <Plate
          key={f.fleet.id}
          fleet={f}
          view={views.find((v) => v.id === f.fleet.id)}
          box={box}
          unitsPerPx={unitsPerPx}
          lift={LIFT + (stack.get(f.fleet.id) ?? 0) * (PLATE_H + 4)}
          on={selectedId === f.fleet.id}
          nowMs={nowMs}
          onPress={onPress}
        />
      ))}
    </div>
  )
}

function Plate({
  fleet: f,
  view,
  box,
  unitsPerPx,
  lift,
  on,
  nowMs,
  onPress,
}: {
  fleet: FleetOnChart
  view: FleetView | undefined
  box: ViewBox
  unitsPerPx: number
  lift: number
  on: boolean
  nowMs: number
  onPress: (id: string) => void
}) {
  const el = useRef<HTMLDivElement | null>(null)
  const place = (at: { lat: number; lon: number }) => {
    const g = glassAt(at, box, unitsPerPx)
    return `translate(${g.x}px, ${g.y - lift}px) translate(-50%, -100%)`
  }
  useUnderway(f.voyage ? f.fleet.id : null, legOf(f), (at) => {
    if (el.current) el.current.style.transform = place(at ?? f.at)
  })
  // Her ships as served; an armada's mark (armadaMarks.ts) and a fleet not yet read carry her hulls as the chart holds them.
  const ships: readonly FleetPictureShip[] =
    view && view.id === f.fleet.id && (f.fleet.hulls?.length ?? 0) <= view.ships.length
      ? view.ships
      : (f.fleet.hulls ?? []).map((code, i) => ({ id: `${f.fleet.id}:${i}`, class_code: code, is_flagship: i === 0 }))
  // A press on her plate is hers, never a pan: the surface under it does not see it begin.
  const stop = (e: PointerEvent) => e.stopPropagation()
  return (
    <div
      ref={el}
      className="pointer-events-auto absolute top-0 left-0 max-w-[14rem]"
      style={{ transform: place(f.at) }}
      onPointerDown={stop}
      data-fleet-plate={f.fleet.id}
    >
      <FleetPicture place="map" name={f.fleet.name} ships={ships} state={stateOf(view, f, nowMs)} on={on} onClick={() => onPress(f.fleet.id)} data-testid="map-fleet-mark" />
    </div>
  )
}
