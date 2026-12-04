import { CHART_WIDTH, project, type ViewBox } from '../../lib/geo'
import type { ChromeBox, FleetOnChart, MapPort } from '../../chart'

// WHERE HER FLEETS' PLATES STAND ON THE GLASS (./FleetPlates.tsx draws them), and the boxes they take, which the name plan keeps
// every harbour's name out of.
//
// A PLATE STANDS BESIDE HER POINT ON THE SIDE THAT HIDES THE FEWEST HARBOURS: above her, else to the left, the right or under
// her. Always above, Gaivota's plate at Lisbon stood over Porto, and Porto could be neither seen nor pressed. Fleets lying at
// one harbour share one side and stack, so none covers another (in a second column where one would run past the glass). Every
// plate stands inside the glass (`plateCorner`), at its measured size.

/** How far from her point the plate stands, and the room one plate takes until the browser has measured it (CSS px). */
export const LIFT = 12
export const PLATE_H = 78
const GAP = 4
/** No plate stands closer than this to the glass's edge. */
const EDGE = 16
const plateWidth = (name: string) => Math.max(96, Math.round(name.length * 7 + 70))

export type PlateSide = 'above' | 'left' | 'right' | 'below' | 'nw' | 'ne' | 'sw' | 'se'
/** Each place a block may stand: the side of her point, and how far off (a multiple of LIFT): near first, then farther out for a crowded harbour. */
const SIDES: readonly (readonly [PlateSide, number])[] = [
  ['above', 1],
  ['left', 1],
  ['right', 1],
  ['below', 1],
  ['nw', 1],
  ['ne', 1],
  ['sw', 1],
  ['se', 1],
  ['left', 4],
  ['nw', 4],
  ['sw', 4],
  ['above', 4],
  ['below', 4],
  ['right', 4],
]

/** A plate's measured size (CSS px), from the browser (./FleetPlates.tsx reports it). */
export interface PlateSize {
  readonly w: number
  readonly h: number
}

/** Where one plate stands: the side of her point, and its top-left corner as an offset from her point (CSS px). */
export interface PlatePlace {
  readonly side: PlateSide
  readonly dx: number
  readonly dy: number
}

/** Her place on the glass, in CSS px, on whichever copy of the sheet is in view. */
export function glassAt(at: { lat: number; lon: number }, box: ViewBox, unitsPerPx: number) {
  const p = project(at)
  const mid = box.x + box.width / 2
  const k = Math.round((mid - p.x) / CHART_WIDTH)
  return { x: (p.x + k * CHART_WIDTH - box.x) / unitsPerPx, y: (p.y - box.y) / unitsPerPx }
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

/**
 * A PLATE NEVER STANDS PAST THE GLASS (2026-12-04, tests/names.whole.spec.ts: a plate at Lisbon stood 46 px off a phone's left edge,
 * its name cut by the chart's frame). Its top-left corner, `place` from her point `g`, held inside the glass `W` x `H` for its size.
 * Run on every frame of her glide too, so a plate that sails to the edge slides along it.
 */
export function plateCorner(g: { x: number; y: number }, place: PlatePlace, size: PlateSize, W: number, H: number) {
  return {
    x: clamp(g.x + place.dx, EDGE, Math.max(EDGE, W - EDGE - size.w)),
    y: clamp(g.y + place.dy, EDGE, Math.max(EDGE, H - EDGE - size.h)),
  }
}

/** Is her point on the glass? A plate stands only beside a fleet that is in view: held at the edge for a fleet panned out of
 *  sight, it stood over the chart's edge pointing at nothing (and lifted the whole chrome into a layer of its own, map.noblink). */
export function onGlass(g: { x: number; y: number }, W: number, H: number): boolean {
  return g.x >= 0 && g.x <= W && g.y >= 0 && g.y <= H
}

/**
 * The CSS transform that stands a plate at its corner. ITS FAR EDGE IS HELD, NOT ITS NEAR ONE: a plate in the right half of the
 * glass is stood by its right edge and one in the lower half by its foot (`- 100%`, its own size), so when its name grows (a
 * longer name, a second line) it grows toward the middle of the glass and never out past the edge before the next measure.
 */
export function plateTransform(g: { x: number; y: number }, place: PlatePlace, size: PlateSize, W: number, H: number): string {
  const c = plateCorner(g, place, size, W, H)
  const x = c.x + size.w / 2 > W / 2 ? `calc(${c.x + size.w}px - 100%)` : `${c.x}px`
  const y = c.y + size.h / 2 > H / 2 ? `calc(${c.y + size.h}px - 100%)` : `${c.y}px`
  return `translate(${x}, ${y})`
}

/**
 * A GROUP'S PLATES ON ONE SIDE (her fleets lying at one harbour): stacked in a column, and where the column would run past the
 * glass's height, in a second column further from her point; the block beside her on `side`, then moved whole inside the glass.
 * Returns each plate's place (offset from her point) and the boxes they take.
 */
function layOut(g: { x: number; y: number }, sizes: readonly PlateSize[], side: PlateSide, W: number, H: number, reach = 1) {
  const LIFT_ = LIFT * reach
  const room = Math.max(PLATE_H, H - 2 * EDGE)
  const cols: { items: { i: number; y: number }[]; w: number; h: number }[] = []
  sizes.forEach((sz, i) => {
    let col = cols[cols.length - 1]
    if (!col || (col.items.length > 0 && col.h + GAP + sz.h > room)) cols.push((col = { items: [], w: 0, h: 0 }))
    const y = col.items.length === 0 ? 0 : col.h + GAP
    col.items.push({ i, y })
    col.h = y + sz.h
    col.w = Math.max(col.w, sz.w)
  })
  const blockW = cols.reduce((sum, c) => sum + c.w, 0) + GAP * (cols.length - 1)
  const blockH = Math.max(...cols.map((c) => c.h))
  // the block's top-left, beside her point
  let bx: number
  let by: number
  switch (side) {
    case 'above':
      bx = g.x - blockW / 2
      by = g.y - LIFT_ - blockH
      break
    case 'below':
      bx = g.x - blockW / 2
      by = g.y + LIFT_
      break
    case 'left':
      bx = g.x - LIFT_ - blockW
      by = g.y - (sizes[0]?.h ?? PLATE_H) / 2
      break
    case 'right':
      bx = g.x + LIFT_
      by = g.y - (sizes[0]?.h ?? PLATE_H) / 2
      break
    // the corners round her point: the block stands clear of it on both axes
    case 'nw':
      bx = g.x - LIFT_ * 0.6 - blockW
      by = g.y - LIFT_ * 0.6 - blockH
      break
    case 'ne':
      bx = g.x + LIFT_ * 0.6
      by = g.y - LIFT_ * 0.6 - blockH
      break
    case 'sw':
      bx = g.x - LIFT_ * 0.6 - blockW
      by = g.y + LIFT_ * 0.6
      break
    case 'se':
      bx = g.x + LIFT_ * 0.6
      by = g.y + LIFT_ * 0.6
      break
  }
  // and the block whole inside the glass
  bx = clamp(bx, EDGE, Math.max(EDGE, W - EDGE - blockW))
  by = clamp(by, EDGE, Math.max(EDGE, H - EDGE - blockH))
  const places: PlatePlace[] = new Array(sizes.length)
  const boxes: ChromeBox[] = new Array(sizes.length)
  // a column further from her point on the left stands further left
  const leftward = side === 'left' || side === 'nw' || side === 'sw'
  let x = leftward ? bx + blockW : bx
  for (const col of cols) {
    const left = leftward ? x - col.w : x
    for (const it of col.items) {
      const sz = sizes[it.i]
      const px = leftward ? left + col.w - sz.w : side === 'right' || side === 'ne' || side === 'se' ? left : left + (col.w - sz.w) / 2
      places[it.i] = { side, dx: px - g.x, dy: by + it.y - g.y }
      boxes[it.i] = { x: px, y: by + it.y, width: sz.w, height: sz.h }
    }
    x = leftward ? left - GAP : left + col.w + GAP
  }
  return { places, boxes }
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
export function planPlates(
  fleets: readonly FleetOnChart[],
  ports: readonly MapPort[],
  box: ViewBox | null,
  unitsPerPx: number,
  /** Each plate's measured size by fleet id (./FleetPlates.tsx); until measured, an estimate from her name. */
  sizes: ReadonlyMap<string, PlateSize> = new Map(),
  /** The course in hand, as points on the glass (./orderCourse.ts `routeOnGlass`): a tag never stands on the route's start. */
  route: readonly { x: number; y: number }[] = [],
  /** Is this point of the glass on the drawn land? A fleet's ships stand on water: a place whose hulls would stand on land weighs against it. */
  landAt?: (g: { x: number; y: number }) => boolean,
): PlatePlan {
  if (!box || !(unitsPerPx > 0)) return { places: new Map(), boxes: [] }
  const W = box.width / unitsPerPx
  const H = box.height / unitsPerPx
  // EACH FLEET stands by her own point; fleets lying at one harbour fan out around its dot (a plate already placed weighs against a side)
  const groups = fleets.map((f) => [f])
  const marks = ports.flatMap((p) => {
    const g = glassAt(p, box, unitsPerPx)
    return g.x >= -40 && g.x <= W + 40 && g.y >= -40 && g.y <= H + 40 ? [{ ...g, weight: 1 + p.sizeTier }] : []
  })
  const places = new Map<string, PlatePlace>()
  const boxes: ChromeBox[] = []
  for (const group of groups) {
    const g = glassAt(group[0].at, box, unitsPerPx)
    if (!onGlass(g, W, H)) continue
    const groupSizes = group.map((f) => sizes.get(f.fleet.id) ?? { w: plateWidth(f.fleet.name), h: PLATE_H })
    let best: { cost: number; places: PlatePlace[]; boxes: ChromeBox[] } | null = null
    for (const [side, reach] of SIDES) {
      const laid = layOut(g, groupSizes, side, W, H, reach)
      const these = laid.boxes
      // a place far from her point is the last resort: she is named by standing by her harbour
      let cost = (reach - 1) * 15
      for (const b of these) {
        for (const m of marks) if (inside(b, m.x, m.y, 6)) cost += m.weight
        // held inside the glass, a plate may be pushed over her own point: that hides her, the worst place it can stand
        if (inside(b, g.x, g.y, 6)) cost += 100
        for (const o of boxes) cost += overlap(b, o) / 10
        for (const r of route) if (inside(b, r.x, r.y, 4)) cost += 4
        // her hulls (the block's upper part, over her tag) on dry land: the sea side of the dot is the place
        if (landAt) {
          const hullsH = Math.max(0, b.height - 28)
          for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) if (landAt({ x: b.x + ((i + 0.5) / 4) * b.width, y: b.y + ((j + 0.5) / 3) * hullsH })) cost += 150
        }
        const on = Math.max(0, Math.min(b.x + b.width, W) - Math.max(b.x, 0)) * Math.max(0, Math.min(b.y + b.height, H) - Math.max(b.y, 0))
        cost += (b.width * b.height - on) / 200
      }
      if (best === null || cost < best.cost - 0.01) best = { cost, places: laid.places, boxes: these }
    }
    group.forEach((f, n) => places.set(f.fleet.id, best!.places[n]))
    boxes.push(...best!.boxes)
  }
  return { places, boxes }
}
