import type { ViewBox } from '../../lib/geo'

// HOW FAR A STRETCH OF THE PAPER IS (./ScaleBar.tsx draws it). A degree of longitude is 60 miles at the equator and shrinks with the
// cosine of the latitude the glass is centred on (the chart is equirectangular: ./chart/chartView.ts). A round figure is chosen so
// the bar is 56-140 px.

const ROUND = [5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000]
const MIN_PX = 56
const MAX_PX = 140

export function scaleOf(box: ViewBox, unitsPerPx: number): { miles: number; px: number } | null {
  if (!(unitsPerPx > 0)) return null
  const lat = -(box.y + box.height / 2)
  const milesPerPx = unitsPerPx * 60 * Math.cos((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180)
  if (!(milesPerPx > 0)) return null
  const pick = ROUND.find((m) => m / milesPerPx >= MIN_PX) ?? ROUND[ROUND.length - 1]
  const px = pick / milesPerPx
  return px > MAX_PX * 2 ? null : { miles: pick, px: Math.round(px) }
}

