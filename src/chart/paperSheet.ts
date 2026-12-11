// THE SMALL PAPER CHART'S FRAME (./SmallPaperChart.tsx), apart so it can be read without a component (tests/map.squares.spec.ts).
import { boundsOf, fitToViewBox, type LatLon, type ViewBox } from '../lib/geo'
import { squaresLimit, type MapSquares } from './squares'

/** THE SHEET'S FRAME: the course (or, with no course, the two harbours) with a margin, in the sheet's shape, never under 3 degrees of
 *  latitude; lit (`squares` served), moved inside the open squares' box where it fits. Null when there is nothing to frame. */
export function paperSheetView(from: LatLon, to: LatLon, course: readonly LatLon[] | undefined, aspect: number, squares: MapSquares | null = null): ViewBox | null {
  const pts: LatLon[] = course !== undefined && course.length >= 2 ? [...course, from, to] : [from, to]
  const b = boundsOf(pts)
  // two harbours a few miles apart would fill the sheet with one bay: never frame less than 3 degrees
  const span = b === null ? null : { ...b, minLat: Math.min(b.minLat, (b.minLat + b.maxLat) / 2 - 1.5), maxLat: Math.max(b.maxLat, (b.minLat + b.maxLat) / 2 + 1.5) }
  if (span === null) return null
  const fit = fitToViewBox(span, aspect, 0.22)
  const limit = squaresLimit(squares)
  if (limit === null) return fit
  // A PICTURE, NOT A CONTROL: the frame is never shrunk (a harbour cut off the sheet is a lie). It is moved inside the open squares' box on
  // each axis it fits in, and centred on the box on an axis it does not (the closed squares past the edge are drawn dark with their lock).
  const place = (at: number, size: number, lo: number, hi: number) => (size >= hi - lo ? (lo + hi) / 2 - size / 2 : Math.min(hi - size, Math.max(lo, at)))
  return { ...fit, x: place(fit.x, fit.width, limit.minLon, limit.maxLon), y: place(fit.y, fit.height, -limit.maxLat, -limit.minLat) }
}
