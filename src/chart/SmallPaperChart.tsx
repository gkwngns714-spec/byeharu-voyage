import { useLayoutEffect, useMemo, useRef } from 'react'
import { CHART_INK, PaperChartFrame } from '../components/ui'
import { project, type LatLon } from '../lib/geo'
import { sheetPieces } from './route'
import { toPolylineD } from './svgPath'
import { useBackdrop } from './useBackdrop'
import type { MapSquares } from './squares'
import { paperSheetView } from './paperSheet'
import { SquaresLayer } from './SquaresLayer'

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
// THE MAP IN SQUARES (owner row 413, 0570/0573): lit, the sheet is moved inside the open squares' box (./squares.ts `squaresLimit`, the one
// reading of it) but never shrunk, and a closed square on the sheet is drawn dark with its lock (./SquaresLayer.tsx). Dark (`squares` null),
// the sheet as it was.

const NO_PORTS = [] as const

interface NameSpec {
  text: string
  /** the mark's place on the sheet, 0 to 1 */
  at: { x: number; y: number }
  /** the name stands to the right of its mark (else to the left) */
  right: boolean
  /** the name stands under its mark (else over it) */
  below: boolean
}

/** THE TWO HARBOURS' NAMES on the sheet, whole (tests/names.whole.spec.ts: a name is never cut, at whatever text is put in, measured at
 *  once). A name turns onto a second line at a space, and a one-word name wider than the room keeps its word's width (min-content).
 *  Its SIDEWAYS place is CSS alone: a row across the sheet whose spacer (as wide as the mark's distance from the edge) gives way when
 *  the name needs the room, so the name slides inward until it lies inside the sheet, at any text. Only the UP-AND-DOWN place is
 *  measured (in layout, and again when the sheet or a name changes size): if the two names would cover each other, the second goes to
 *  the other side of its mark (the first, if that is not enough). */
/** How far inside the sheet's inner rule a name keeps (px): the rule stands about 4 px in, and a name stands a few clear of it (the Map's rule). */
const EDGE = 8

function ChartNames({ a, b }: { a: NameSpec; b: NameSpec }) {
  const rows = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)]
  const specs = [a, b]
  useLayoutEffect(() => {
    const boxes = rows.map((r) => r.current)
    const sheet = boxes[0]?.parentElement
    if (!sheet || boxes.some((e) => e === null)) return
    const labels = boxes.map((e) => e!.querySelector('[data-name]') as HTMLElement)
    const place = () => {
      const high = sheet.clientHeight
      const put = (i: number, below: boolean) => {
        const row = boxes[i]!
        const { at } = specs[i]
        row.style.top = below ? `${at.y * high + 3}px` : 'auto'
        row.style.bottom = below ? 'auto' : `${(1 - at.y) * high + 3}px`
        return labels[i].getBoundingClientRect()
      }
      const apart = (x: DOMRect, y: DOMRect) => x.right <= y.left || y.right <= x.left || x.bottom <= y.top || y.bottom <= x.top
      const top = sheet.getBoundingClientRect().top
      const inside = (r: DOMRect) => r.top >= top + EDGE - 0.5 && r.bottom <= top + high - EDGE + 0.5
      // the wanted sides first, then the second one flipped, then the first, then both
      for (const [fa, fb] of [[false, false], [false, true], [true, false], [true, true]]) {
        const ra = put(0, fa ? !a.below : a.below)
        const rb = put(1, fb ? !b.below : b.below)
        if (apart(ra, rb) && inside(ra) && inside(rb)) return
      }
      put(0, a.below)
      put(1, b.below)
    }
    place()
    const seen = new ResizeObserver(place)
    seen.observe(sheet)
    for (const l of labels) seen.observe(l)
    return () => seen.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a.text, b.text, a.at.x, a.at.y, b.at.x, b.at.y, a.right, b.right, a.below, b.below])
  const GAP = 3
  return (
    <>
      {specs.map((n, i) => (
        <div
          key={i}
          ref={rows[i]}
          className={`pointer-events-none absolute inset-x-2 flex ${n.right ? '' : 'flex-row-reverse text-right'}`}
          style={n.below ? { top: `calc(${n.at.y * 100}% + 3px)` } : { bottom: `calc(${(1 - n.at.y) * 100}% + 3px)` }}
        >
          <span aria-hidden className="min-w-0 shrink" style={{ flexBasis: `calc(${(n.right ? n.at.x : 1 - n.at.x) * 100}% + ${2 * EDGE * (n.right ? n.at.x : 1 - n.at.x) - EDGE + GAP}px)` }} />
          <span
            data-name=""
            className="w-max max-w-[62%] min-w-min shrink-0 font-name text-t-caption leading-4 font-bold break-keep text-paper-ink [text-shadow:0_0_3px_var(--color-paper-chart-sea),0_0_3px_var(--color-paper-chart-sea)]"
          >
            {n.text}
          </span>
        </div>
      ))}
    </>
  )
}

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
  squares = null,
  closedWord = '',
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
  /** 0570 (owner row 413): the map in squares (the caller hands `useMapSquares().squares`); null, the sheet as it was */
  squares?: MapSquares | null
  /** the screen's word for a closed square (`map.squareClosed`) */
  closedWord?: string
  className?: string
} & { 'data-testid'?: string }) {
  const { coast } = useBackdrop(NO_PORTS)
  const view = useMemo(() => paperSheetView(from, to, course, w / h, squares), [course, from, to, w, h, squares])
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
  // each name stands on the side away from the other harbour
  const spec = (p: { x: number; y: number }, text: string, other: { x: number; y: number }): NameSpec => ({ text, at: { x: p.x / w, y: p.y / h }, right: p.x > other.x, below: p.y <= h * 0.5 })
  return (
    <PaperChartFrame
      w={w}
      h={h}
      mini
      rose={{ ...rose, r: Math.min(w, h) * 0.11 }}
      label={label}
      className={className}
      over={
        <ChartNames a={spec(a, from.name, b)} b={spec(b, to.name, a)} />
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
      {squares !== null && (
        <g transform={sheet}>
          <SquaresLayer squares={squares} box={view} unitsPerPx={1 / k} closedWord={closedWord} />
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
