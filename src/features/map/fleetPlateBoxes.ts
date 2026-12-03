import { CHART_WIDTH, project, type ViewBox } from '../../lib/geo'
import type { ChromeBox, FleetOnChart, MapPort } from '../../chart'

// WHERE HER FLEETS' PLATES STAND ON THE GLASS (./FleetPlates.tsx draws them), and the boxes they take, which the name plan keeps
// every harbour's name out of.
//
// A PLATE STANDS BESIDE HER POINT ON THE SIDE THAT HIDES THE FEWEST HARBOURS: above her, else to the left, the right or under
// her. Always above, Gaivota's plate at Lisbon stood over Porto, and Porto could be neither seen nor pressed. Fleets lying at
// one harbour share one side and stack, so none covers another.

/** How far from her point the plate stands, and the room one plate takes (CSS px). */
export const LIFT = 26
export const PLATE_H = 50
const GAP = 4
const plateWidth = (name: string) => Math.max(104, Math.round(name.length * 8.2 + 58))

export type PlateSide = 'above' | 'left' | 'right' | 'below'
const SIDES: readonly PlateSide[] = ['above', 'left', 'right', 'below']

/** Where one plate stands: the side of her point, and its place in the stack there (0 nearest her). */
export interface PlatePlace {
  readonly side: PlateSide
  readonly n: number
}

/** Her place on the glass, in CSS px, on whichever copy of the sheet is in view. */
export function glassAt(at: { lat: number; lon: number }, box: ViewBox, unitsPerPx: number) {
  const p = project(at)
  const mid = box.x + box.width / 2
  const k = Math.round((mid - p.x) / CHART_WIDTH)
  return { x: (p.x + k * CHART_WIDTH - box.x) / unitsPerPx, y: (p.y - box.y) / unitsPerPx }
}

/** The CSS transform that stands a plate on `side` of the point `g` (its own size from the browser, by percent). */
export function plateTransform(g: { x: number; y: number }, place: PlatePlace): string {
  const step = place.n * (PLATE_H + GAP)
  switch (place.side) {
    case 'above':
      return `translate(${g.x}px, ${g.y - LIFT - step}px) translate(-50%, -100%)`
    case 'below':
      return `translate(${g.x}px, ${g.y + LIFT + step}px) translate(-50%, 0)`
    case 'left':
      return `translate(${g.x - LIFT}px, ${g.y + step}px) translate(-100%, -50%)`
    case 'right':
      return `translate(${g.x + LIFT}px, ${g.y + step}px) translate(0, -50%)`
  }
}

/** The box a plate of width `w` takes on `side` of `g` (the same geometry as `plateTransform`). */
function boxOf(g: { x: number; y: number }, w: number, place: PlatePlace): ChromeBox {
  const step = place.n * (PLATE_H + GAP)
  switch (place.side) {
    case 'above':
      return { x: g.x - w / 2, y: g.y - LIFT - step - PLATE_H, width: w, height: PLATE_H }
    case 'below':
      return { x: g.x - w / 2, y: g.y + LIFT + step, width: w, height: PLATE_H }
    case 'left':
      return { x: g.x - LIFT - w, y: g.y + step - PLATE_H / 2, width: w, height: PLATE_H }
    case 'right':
      return { x: g.x + LIFT, y: g.y + step - PLATE_H / 2, width: w, height: PLATE_H }
  }
}

const inside = (b: ChromeBox, x: number, y: number, pad: number) => x >= b.x - pad && x <= b.x + b.width + pad && y >= b.y - pad && y <= b.y + b.height + pad
const overlap = (a: ChromeBox, b: ChromeBox) => Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y))

export interface PlatePlan {
  readonly places: ReadonlyMap<string, PlatePlace>
  /** The boxes the plates stand in, for the name plan (`ChartCanvas`'s `keepOut`): no harbour's name is set under a plate. */
  readonly boxes: readonly ChromeBox[]
}

/**
 * EVERY PLATE'S PLACE. For each group (her fleets lying at one harbour, or one fleet), the first side, in the order above, left,
 * right, below, whose boxes hide the least: a harbour's mark under it (a bigger harbour weighs more), a plate already placed,
 * and the part of it off the glass.
 */
export function planPlates(fleets: readonly FleetOnChart[], ports: readonly MapPort[], box: ViewBox | null, unitsPerPx: number): PlatePlan {
  if (!box || !(unitsPerPx > 0)) return { places: new Map(), boxes: [] }
  const W = box.width / unitsPerPx
  const H = box.height / unitsPerPx
  const groups = new Map<string, FleetOnChart[]>()
  for (const f of fleets) {
    const key = f.fleet.kind === 'docked' ? `port:${f.fleet.portCode}` : f.fleet.id
    const g = groups.get(key)
    if (g) g.push(f)
    else groups.set(key, [f])
  }
  const marks = ports.flatMap((p) => {
    const g = glassAt(p, box, unitsPerPx)
    return g.x >= -40 && g.x <= W + 40 && g.y >= -40 && g.y <= H + 40 ? [{ ...g, weight: 1 + p.sizeTier }] : []
  })
  const places = new Map<string, PlatePlace>()
  const boxes: ChromeBox[] = []
  for (const group of groups.values()) {
    const g = glassAt(group[0].at, box, unitsPerPx)
    let best: { side: PlateSide; cost: number; boxes: ChromeBox[] } | null = null
    for (const side of SIDES) {
      const these = group.map((f, n) => boxOf(g, plateWidth(f.fleet.name), { side, n }))
      let cost = 0
      for (const b of these) {
        for (const m of marks) if (inside(b, m.x, m.y, 6)) cost += m.weight
        for (const o of boxes) cost += overlap(b, o) / 100
        const on = Math.max(0, Math.min(b.x + b.width, W) - Math.max(b.x, 0)) * Math.max(0, Math.min(b.y + b.height, H) - Math.max(b.y, 0))
        cost += (b.width * b.height - on) / 200
      }
      if (best === null || cost < best.cost - 0.01) best = { side, cost, boxes: these }
    }
    group.forEach((f, n) => places.set(f.fleet.id, { side: best!.side, n }))
    boxes.push(...best!.boxes)
  }
  return { places, boxes }
}
