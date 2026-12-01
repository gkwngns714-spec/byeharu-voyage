import { unwrapLongitudes, type GeoBounds, type LatLon } from '../lib/geo'
import { openingBounds } from './chartView'

// THE FRAME OF A SET OF COURSES (owner row 191, the plan's mini route map; 2026-12-01, HQ's Best moves map): the chart's own opening
// rule (`openingBounds`) asked for the points the picture must hold, the courses' water AND their harbours' own marks, with the sheet's
// seam unwrapped first. One arithmetic for every small route map: the Trade desk's plan map and HQ's Best moves map both frame with
// this, never with a second fit.

/** The frame holding every point, for a glass of `aspect` (width over height). */
export function legsFrame(points: readonly LatLon[], aspect: number): GeoBounds {
  const round = unwrapLongitudes(points)
  return openingBounds(round, round, round, aspect)
}
