import type { ViewBox } from '../../lib/geo'
import { formatInt, formatRealShort, voyageDaysToRealMs } from '../../lib/format'
import { useT } from '../../lib/i18n'
import { onGlass } from './fleetPlateBoxes'
import { halfwayOnGlass, type OrderCourse } from './orderCourse'

// THE ROUTE'S PILL (2026-12-04, the mock's paper chart): the distance and the time of the course in hand, in a red pill ON the
// line at its half way, so the chart says what the order strip says without a look away. Both figures are the server's
// (./orderFigures.ts); nothing is drawn until both are known. It takes no press and moves nothing.

export function RoutePill({ course, box, unitsPerPx }: { course: OrderCourse; box: ViewBox; unitsPerPx: number }) {
  const t = useT()
  if (course.nm === null || course.days === null) return null
  const at = halfwayOnGlass(course.legs, box, unitsPerPx)
  if (at === null || !onGlass(at, box.width / unitsPerPx, box.height / unitsPerPx)) return null
  return (
    <div
      className="pointer-events-none absolute top-0 left-0 whitespace-nowrap rounded-full bg-paper-chart-route px-3 py-1 text-t-label font-bold text-[#fff6e4] tabular-nums shadow-[0_2px_4px_rgba(43,32,21,0.45)]"
      style={{ transform: `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px) translate(-50%, -50%)` }}
      data-testid="map-route-pill"
    >
      {t('map.milesShort', { n: formatInt(Math.round(course.nm)) })} · {formatRealShort(voyageDaysToRealMs(course.days))}
    </div>
  )
}
