import { useEffect, useRef, type PointerEvent } from 'react'
import type { ViewBox } from '../../lib/geo'
import type { FleetView } from '../../lib/rpc'
import { FleetPicture, type BerthState, type FleetPictureShip } from '../../components/ui'
import { legOf, useUnderway, type FleetOnChart } from '../../chart'
import { glassAt, onGlass, PLATE_H, plateTransform, type PlatePlace, type PlateSize } from './fleetPlateBoxes'
import { whereabouts } from '../../domain/fleet'
import { formatRealShort } from '../../lib/format'

// HER FLEETS ON THE CHART, NAMED (2026-12-03, the paper chart; the owner: "a fleet is never drawn as one ship"): each of her fleets
// is its `FleetPicture` map mark, the one way a fleet is drawn: a dark, brass-edged plate with her flagship and the ships astern,
// her state, her count and her name, the brightest thing on the paper. It stands beside her pin (src/chart/FleetsLayer.tsx), on
// the side that hides the fewest harbours (./fleetPlateBoxes.ts `planPlates`), and
// sails with her (./underway's glide, the same frame as her hulls). A press on it selects her, as a press on her hull does.

/** Her state as the picture draws it: at sea, loading (busy at her quay), or idle. Where she is is `domain/fleet`'s one rule. */
function stateOf(view: FleetView | undefined, f: FleetOnChart, nowMs: number): BerthState {
  if (f.fleet.kind === 'sailing' || (view && whereabouts(view).kind === 'sailing')) return 'sea'
  return view?.busy_until && Date.parse(view.busy_until) > nowMs ? 'loading' : 'idle'
}

const ABOVE: PlatePlace = { side: 'above', dx: -48, dy: -12 - PLATE_H }

export function FleetPlates({
  fleets,
  places,
  views,
  box,
  unitsPerPx,
  selectedId,
  nowMs,
  onPress,
  sizes,
  onSize,
}: {
  fleets: readonly FleetOnChart[]
  /** Where each plate stands (./fleetPlateBoxes.ts `planPlates`), the plan the names keep out of. */
  places: ReadonlyMap<string, PlatePlace>
  views: readonly FleetView[]
  box: ViewBox
  unitsPerPx: number
  selectedId: string | null
  nowMs: number
  onPress: (id: string) => void
  /** Each plate's size as the browser drew it, and where it is reported: the plan places and holds every plate by it. */
  sizes: ReadonlyMap<string, PlateSize>
  onSize: (id: string, size: PlateSize) => void
}) {
  return (
    <div className="pointer-events-none absolute inset-0 z-[5] overflow-hidden" data-testid="map-fleet-plates">
      {fleets.map((f) => (
        <FleetPlate
          key={f.fleet.id}
          fleet={f}
          view={views.find((v) => v.id === f.fleet.id)}
          box={box}
          unitsPerPx={unitsPerPx}
          place={places.get(f.fleet.id) ?? ABOVE}
          on={selectedId === f.fleet.id}
          nowMs={nowMs}
          onPress={onPress}
          size={sizes.get(f.fleet.id) ?? null}
          onSize={onSize}
        />
      ))}
    </div>
  )
}

function FleetPlate({
  fleet: f,
  view,
  box,
  unitsPerPx,
  place: side,
  on,
  nowMs,
  onPress,
  size,
  onSize,
}: {
  fleet: FleetOnChart
  view: FleetView | undefined
  box: ViewBox
  unitsPerPx: number
  place: PlatePlace
  on: boolean
  nowMs: number
  onPress: (id: string) => void
  size: PlateSize | null
  onSize: (id: string, size: PlateSize) => void
}) {
  const el = useRef<HTMLDivElement | null>(null)
  const id = f.fleet.id
  useEffect(() => {
    const node = el.current
    if (!node) return
    const report = () => onSize(id, { w: node.offsetWidth, h: node.offsetHeight })
    const observer = new ResizeObserver(report)
    observer.observe(node)
    report()
    return () => observer.disconnect()
  }, [id, onSize])
  const glassW = box.width / unitsPerPx
  const glassH = box.height / unitsPerPx
  const place = (at: { lat: number; lon: number }) => plateTransform(glassAt(at, box, unitsPerPx), side, size ?? { w: 0, h: 0 }, glassW, glassH)
  // only beside a fleet in view (./fleetPlateBoxes.ts `onGlass`)
  const shown = (at: { lat: number; lon: number }) => (onGlass(glassAt(at, box, unitsPerPx), glassW, glassH) ? 'visible' : 'hidden')
  useUnderway(f.voyage ? f.fleet.id : null, legOf(f), (at) => {
    if (!el.current) return
    el.current.style.transform = place(at ?? f.at)
    el.current.style.visibility = shown(at ?? f.at)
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
      style={{ transform: place(f.at), visibility: shown(f.at) }}
      onPointerDown={stop}
      data-fleet-plate={f.fleet.id}
    >
      <FleetPicture place="map" tag="line" eta={f.voyage ? formatRealShort(Math.max(0, f.voyage.etaMs - nowMs)) : undefined} name={f.fleet.name} ships={ships} state={stateOf(view, f, nowMs)} on={on} onClick={() => onPress(f.fleet.id)} data-testid="map-fleet-mark" />
    </div>
  )
}
