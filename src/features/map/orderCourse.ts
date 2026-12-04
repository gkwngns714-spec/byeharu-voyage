import type { ViewBox } from '../../lib/geo'
import { glassAt } from './fleetPlateBoxes'

/** The order's course as the chart draws it: the served legs ([lat, lon]) and the figures the order strip prints. */
export interface OrderCourse {
  readonly legs: readonly (readonly [number, number][])[]
  readonly nm: number | null
  readonly days: number | null
}

/** The point `at` (0-1) of the way along the course, on the glass (CSS px): by length along the drawn legs, nothing invented. */
export function pointOnGlass(legs: OrderCourse['legs'], box: ViewBox, unitsPerPx: number, at: number): { x: number; y: number; nx: number; ny: number } | null {
  const pts = legs.flat().map(([lat, lon]) => glassAt({ lat, lon }, box, unitsPerPx))
  if (pts.length < 2) return null
  let total = 0
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)
  let run = 0
  for (let i = 1; i < pts.length; i++) {
    const seg = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)
    if (seg > 0 && run + seg >= total * at) {
      const k = (total * at - run) / seg
      // `nx, ny`: the unit normal of the leg she stands on, for a mark that stands BESIDE the line
      const dx = (pts[i].x - pts[i - 1].x) / seg
      const dy = (pts[i].y - pts[i - 1].y) / seg
      return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * k, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * k, nx: -dy, ny: dx }
    }
    run += seg
  }
  const last = pts[pts.length - 1]
  return { ...last, nx: 0, ny: -1 }
}

