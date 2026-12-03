import { useMemo } from 'react'
import { CHART_INK, PaperChartFrame } from '../components/ui'
import { boundsOf, fitToViewBox, project, type LatLon } from '../lib/geo'
import { sheetPieces } from './route'
import { toPolylineD } from './svgPath'
import { useBackdrop } from './useBackdrop'

// THE SMALL PAPER CHART (2026-12-03, docs/design/renewal-2026-12-03/b-port.md: "a route is shown on a small map where it is chosen").
//
// A course drawn on a small sheet of paper: FROM here, TO there, along the water she will sail. It stands on the `Paper` beside
// the decision it belongs to (sell at Seville: here is the way), and in a fold under a route in HQ.
//
// THE REAL COAST, THE ONE PROJECTION. The land is the game's own `CoastlineData` (the body `d`, the coast line `coastD`), read
// through `useBackdrop` like every other chart, and placed with `project` / `fitToViewBox` (src/lib/geo): this file adds no
// projection and no second copy of the coast. It frames the course (or, with no course, the two harbours) with a margin, in the
// sheet's own shape, and never distorts.
// NEVER A STRAIGHT LINE BETWEEN TWO HARBOURS (SmallChart's law, kept): the line is the served COURSE, cut at the antimeridian by
// `sheetPieces`. With no course the two harbours are marked and no line is drawn, because a line across the land is a lie.
// A PICTURE, NOT A CONTROL: no zoom, no drag, no press. The big chart is the Map tab's.
//   kind  `plan` a course being considered (red, dashed) · `sail` a voyage under way (blue, dotted)
// The names stand in HTML over the sheet, in the name face, at 13 px: the chart has no SVG text to shrink under the floor.

const NO_PORTS = [] as const

export interface ChartPlace extends LatLon {
  /** the harbour's name, already in the player's language (lib/i18n `properName`) */
  name: string
}

export function SmallPaperChart({
  from,
  to,
  course,
  kind = 'plan',
  w = 320,
  h = 180,
  label,
  className = '',
  ...rest
}: {
  from: ChartPlace
  to: ChartPlace
  /** the served course, harbour to harbour; unset, no line is drawn */
  course?: readonly LatLon[]
  kind?: 'plan' | 'sail'
  /** the sheet's shape, in its own units (it scales to the width it is given) */
  w?: number
  h?: number
  /** the chart's accessible name: "Course, Lisbon to Seville" */
  label: string
  className?: string
} & { 'data-testid'?: string }) {
  const { coast } = useBackdrop(NO_PORTS)
  const view = useMemo(() => {
    const pts: LatLon[] = course !== undefined && course.length >= 2 ? [...course, from, to] : [from, to]
    const b = boundsOf(pts)
    // two harbours a few miles apart would fill the sheet with one bay: never frame less than 3 degrees
    const span = b === null ? null : { ...b, minLat: Math.min(b.minLat, (b.minLat + b.maxLat) / 2 - 1.5), maxLat: Math.max(b.maxLat, (b.minLat + b.maxLat) / 2 + 1.5) }
    return span === null ? null : fitToViewBox(span, w / h, 0.22)
  }, [course, from, to, w, h])
  if (view === null) return null
  const k = w / view.width
  const at = (p: LatLon) => {
    const q = project(p)
    return { x: (q.x - view.x) * k, y: (q.y - view.y) * k }
  }
  const a = at(from)
  const b = at(to)
  const d = course !== undefined && course.length >= 2 ? sheetPieces(course).map(toPolylineD).join('') : null
  const sheet = `translate(${-view.x * k} ${-view.y * k}) scale(${k})`
  // the rose stands in the corner farthest from both harbours
  const corners = [
    { x: w * 0.16, y: h * 0.26 },
    { x: w * 0.84, y: h * 0.26 },
    { x: w * 0.16, y: h * 0.74 },
    { x: w * 0.84, y: h * 0.74 },
  ]
  const far = (c: { x: number; y: number }) => Math.min(Math.hypot(c.x - a.x, c.y - a.y), Math.hypot(c.x - b.x, c.y - b.y))
  const rose = corners.reduce((best, c) => (far(c) > far(best) ? c : best))
  const name = (p: { x: number; y: number }, text: string, other: { x: number; y: number }) => {
    // the name stands on the side away from the other harbour, unless that side has no room for it: then the other side (never off
    // the sheet); a long name turns at its spaces
    const pct = (p.x / w) * 100
    const away = p.x > other.x
    const right = away ? pct <= 60 : pct < 40
    const room = right ? 100 - pct : pct
    const below = p.y > h * 0.5 ? false : true
    return (
      <span
        className="absolute w-max font-name text-t-caption leading-4 font-bold text-paper-ink [text-shadow:0_0_3px_var(--color-paper-chart-sea),0_0_3px_var(--color-paper-chart-sea)]"
        style={{
          maxWidth: `${Math.min(46, Math.max(30, room - 4))}%`,
          ...(right ? { left: `${Math.min(96, (p.x / w) * 100 + 2.5)}%` } : { right: `${Math.min(96, 100 - (p.x / w) * 100 + 2.5)}%` }),
          ...(below ? { top: `${(p.y / h) * 100 + 3}%` } : { bottom: `${100 - (p.y / h) * 100 + 3}%` }),
        }}
      >
        {text}
      </span>
    )
  }
  return (
    <PaperChartFrame
      w={w}
      h={h}
      mini
      rose={{ ...rose, r: Math.min(w, h) * 0.11 }}
      label={label}
      className={className}
      over={
        <>
          {name(a, from.name, b)}
          {name(b, to.name, a)}
        </>
      }
      {...rest}
    >
      {coast !== null && (
        <g transform={sheet} data-paper-coast="">
          {/* a pale sea wash along the coast, the land, then the ink line: the mock's three passes, on the real coast */}
          <path d={coast.coastD} fill="none" stroke={CHART_INK.wash} strokeWidth={7} strokeLinejoin="round" opacity={0.5} vectorEffect="non-scaling-stroke" />
          <path d={coast.coastD} fill="none" stroke={CHART_INK.washDeep} strokeWidth={3} strokeLinejoin="round" opacity={0.5} vectorEffect="non-scaling-stroke" />
          <path d={coast.d} fill={CHART_INK.land} fillRule="evenodd" />
          <path d={coast.coastD} fill="none" stroke={CHART_INK.coast} strokeWidth={0.9} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </g>
      )}
      {d !== null && (
        <g transform={sheet} fill="none" strokeLinecap="round" strokeLinejoin="round" data-paper-course={kind}>
          <path d={d} stroke={CHART_INK.vellum} strokeWidth={kind === 'plan' ? 4.5 : 5} opacity={0.9} vectorEffect="non-scaling-stroke" />
          <path d={d} stroke={kind === 'plan' ? CHART_INK.plan : CHART_INK.sail} strokeWidth={2} strokeDasharray={kind === 'plan' ? '5 3.5' : '2 5'} vectorEffect="non-scaling-stroke" />
        </g>
      )}
      {/* the two harbours: where she is (a ring) and where she is bound (a filled mark) */}
      <circle cx={a.x} cy={a.y} r={4} fill={CHART_INK.vellum} stroke={CHART_INK.coast} strokeWidth={1.6} />
      <circle cx={b.x} cy={b.y} r={4.5} fill={CHART_INK.plan} stroke={CHART_INK.coast} strokeWidth={1.2} />
    </PaperChartFrame>
  )
}
