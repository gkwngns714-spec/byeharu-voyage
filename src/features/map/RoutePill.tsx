import { useLayoutEffect, useRef, useState } from 'react'
import type { ViewBox } from '../../lib/geo'
import { formatInt, formatRealShort, voyageDaysToRealMs } from '../../lib/format'
import { useT } from '../../lib/i18n'
import { onGlass } from './fleetPlateBoxes'
import { pointOnGlass, type OrderCourse } from './orderCourse'

// THE ROUTE'S PILL (2026-12-04, the mock's paper chart): the distance and the time of the course in hand, in a red pill ON the
// line, so the chart says what the order strip says without a look away. Both figures are the server's (./orderFigures.ts);
// nothing is drawn until both are known. It stands where the line's half way is, and slides along the line to the first place
// that hides none of her fleets' marks. It takes no press and moves nothing.

const PLACES = [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.18, 0.82]

export function RoutePill({ course, box, unitsPerPx }: { course: OrderCourse; box: ViewBox; unitsPerPx: number }) {
  const t = useT()
  const el = useRef<HTMLDivElement | null>(null)
  const [at, setAt] = useState(PLACES[0])
  const shown = course.nm !== null && course.days !== null
  useLayoutEffect(() => {
    const node = el.current
    const parent = node?.offsetParent
    if (!node || !parent) return
    const frame = parent.getBoundingClientRect()
    const marks = [...parent.querySelectorAll('[data-fleet-plate]')].map((m) => m.getBoundingClientRect())
    const w = node.offsetWidth
    const h = node.offsetHeight
    const free = (p: { x: number; y: number }) => {
      const l = frame.left + p.x - w / 2
      const top = frame.top + p.y - h / 2
      return !marks.some((m) => l < m.right && l + w > m.left && top < m.bottom && top + h > m.top)
    }
    const pick = PLACES.find((f) => {
      const p = pointOnGlass(course.legs, box, unitsPerPx, f)
      return p !== null && onGlass(p, box.width / unitsPerPx, box.height / unitsPerPx) && free(p)
    })
    if (pick !== undefined && pick !== at) setAt(pick)
  })
  if (!shown) return null
  const p = pointOnGlass(course.legs, box, unitsPerPx, at)
  if (p === null || !onGlass(p, box.width / unitsPerPx, box.height / unitsPerPx)) return null
  return (
    <div
      ref={el}
      className="pointer-events-none absolute top-0 left-0 whitespace-nowrap rounded-full bg-paper-chart-route px-3 py-1 text-t-label font-bold text-[#fff6e4] tabular-nums shadow-[0_2px_4px_rgba(43,32,21,0.45)]"
      style={{ transform: `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px) translate(-50%, -50%)` }}
      data-testid="map-route-pill"
    >
      {t('map.milesShort', { n: formatInt(Math.round(course.nm as number)) })} · {formatRealShort(voyageDaysToRealMs(course.days as number))}
    </div>
  )
}
