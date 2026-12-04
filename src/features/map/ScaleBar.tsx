import type { ViewBox } from '../../lib/geo'
import { formatInt } from '../../lib/format'
import { useT } from '../../lib/i18n'
import { scaleOf } from './scaleOf'

// THE SCALE BAR (2026-12-04, the mock's paper chart: "200 mi" over a ruled bar in the corner): how far a stretch of the paper is.
// Read off the view, never stored: a degree of longitude is 60 miles at the equator and shrinks with the cosine of the latitude
// the glass is centred on (the chart is equirectangular: ./chart/chartView.ts). A round figure is chosen so the bar is 56-140 px.

export function ScaleBar({ box, unitsPerPx }: { box: ViewBox | null; unitsPerPx: number }) {
  const t = useT()
  const scale = box ? scaleOf(box, unitsPerPx) : null
  if (scale === null) return null
  const half = Math.round(scale.px / 2)
  return (
    <div className="pointer-events-none flex flex-col items-start gap-0.5 font-name text-t-caption text-[#5c4b35] italic" data-testid="map-scale" data-miles={scale.miles}>
      <span>{t('map.milesShort', { n: formatInt(scale.miles) })}</span>
      <span className="flex h-1.5 border border-[#3b2a1c] bg-[#f6ecd2]" style={{ width: scale.px }} aria-hidden="true">
        <span className="h-full bg-[#3b2a1c]" style={{ width: half }} />
      </span>
    </div>
  )
}
