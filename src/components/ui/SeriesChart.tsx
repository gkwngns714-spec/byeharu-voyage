import { useEffect, useMemo, useState, type PointerEvent, type ReactNode } from 'react'
import { AreaWash } from './AreaWash'
import { NewsDots } from './NewsDots'
import type { ChartNews } from './newsMarksModel'
import { nearestDot, seriesChartModel, type SeriesPoint } from './seriesChartModel'

// ONE FIGURE OVER TIME — the small-multiple line the Stats tab is made of (seriesChartModel.ts says why
// one series, one axis). Thin line (1.5), a faint wash to the floor, three y figures in the caption
// voice, the x axis in "how long ago", and a HOVER LAYER: a rule at the nearest point with its value,
// because a chart on a screen is an instrument, not a picture. The caller formats the value (lib/format
// owns the formatting; this owns the shape) and names the tone: accent for yours, success / danger for
// gain / loss, info for a neutral quantity that moves, muted for a context line.

export type SeriesTone = 'accent' | 'success' | 'danger' | 'info' | 'muted'

const STROKE: Record<SeriesTone, string> = {
  accent: 'stroke-accent',
  success: 'stroke-success',
  danger: 'stroke-danger',
  info: 'stroke-info',
  muted: 'stroke-ink-muted',
}
const FILL: Record<SeriesTone, string> = {
  accent: 'fill-accent-soft',
  success: 'fill-success-soft',
  danger: 'fill-danger-soft',
  info: 'fill-info-soft',
  muted: 'fill-surface-2',
}

/** The reading line above a chart of a stated height (Tailwind h-5), part of its box. */
const READING_H = 20

export function SeriesChart({
  points,
  format,
  label,
  tone = 'accent',
  size,
  height,
  empty = null,
  pending = false,
  news,
  className = '',
}: {
  /** Served instants and values; any order. Fewer than two and `empty` is drawn in its place. */
  points: readonly SeriesPoint[]
  /** How a value reads (formatDucats, formatInt…). */
  format: (v: number) => string
  /** Announced to assistive tech, which cannot see a line. */
  label: string
  tone?: SeriesTone
  size?: { width: number; height: number }
  /** A CHART OF A STATED HEIGHT, DRAWN 1 : 1 (2026-11-02, owner row 267 — *"charts get room"*). `size` is a sheet the browser then scales to
   *  the box it finds, so a chart's height was whatever its width made it (a 340 × 120 sheet in a 216-px plot is 76 px tall, and its
   *  captions shrink with it). With `height` (px) the chart is exactly that tall: it measures its own width and draws on a sheet of
   *  that width, so a pixel of the model is a pixel of the glass, the captions stay 12 px, and the plot is never squeezed. Absent,
   *  nothing changes (the price chart and the large view keep `size`). */
  height?: number
  /** WHAT STANDS WHERE THE LINE WOULD BE while the record is too short to draw one (2026-10-20,
   *  owner request 188). A chart that renders NOTHING is read as a missing feature — the tab's
   *  first hour has one row per figure, and the owner's words that day were "no charts". A caller
   *  that can say why ("the line starts with the next count") passes that line here; a caller that
   *  cannot leaves it null, which is the old behaviour exactly. */
  empty?: ReactNode
  /** THE ANSWER HAS NOT LANDED YET (a chart of a stated `height` only): the chart's whole height is held, so the answer landing late
   *  moves nothing under it. Answered with fewer than two points, the note takes only its own height: an empty state reserves nothing
   *  (the review of #917, 2026-12-04). */
  pending?: boolean
  /** THE NEWS this chart is about (0347, owner row 216): a dot on the time axis at each item's instant; a press is the caller's. */
  news?: ChartNews
  className?: string
}) {
  // THE BOX'S OWN WIDTH, for a chart of a stated `height`: measured on the svg (a flex child, so its width is what the card leaves).
  const [node, setNode] = useState<SVGSVGElement | null>(null)
  const [boxW, setBoxW] = useState(0)
  useEffect(() => {
    if (node === null || height === undefined) return
    const read = () => setBoxW(Math.max(120, Math.round(node.getBoundingClientRect().width)))
    read()
    if (typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(read)
    watch.observe(node)
    return () => watch.disconnect()
  }, [node, height])
  const sheet = useMemo(() => (height !== undefined && boxW > 0 ? { width: boxW, height } : size), [height, boxW, size])
  const model = useMemo(() => seriesChartModel(points, sheet), [points, sheet])
  const [hover, setHover] = useState<number | null>(null)
  // A CHART OF A STATED HEIGHT HOLDS IT WHILE ITS ANSWER IS AWAITED (`pending`): what stands where the line would be is as tall as the
  // chart that replaces it (reading line + `height`), so the answer landing late moves nothing under it. Found 2026-11-06: the Cities
  // and Markets cards held a 44 px note until `world.stats_overview` answered, then grew 152 px and pushed the list down. Once the
  // answer is in and holds no line, the note stands at its own height: no empty band is kept for a chart that is not there.
  if (!model) return height !== undefined && pending ? <div className={`flow-root w-full ${className}`} style={{ minHeight: READING_H + height }}>{empty}</div> : <>{empty}</>
  const { plot } = model
  const floor = plot.y + plot.h
  const dot = hover === null ? null : nearestDot(model, hover)

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    setHover(((e.clientX - box.left) / box.width) * model.width)
  }

  // THE FIGURES HAVE THEIR OWN SPACE (2026-10-25, owner row 199: "the gold overlaps with the chart
  // line"). The high and low figures used to be laid OVER the plot's right edge and the hovered
  // reading over its top-left corner, so wherever the line ran high or late it ran through the
  // digits. Now the plot owns its rectangle alone: the reading stands in a header line above it
  // (always one line tall — the newest reading until a finger or pointer picks another, so a hover
  // moves nothing), and the high and low figures stand in a value column to its right. Every chart
  // this one component draws gets it; tests/align.spec.ts holds no text box over `[data-plot]`.
  const reading = dot ?? model.dots[model.dots.length - 1]
  // THE FIGURES BESIDE THE PLOT: the high at its top and the low at its floor — or, for a flat line, the ONE figure the model gives,
  // at the line itself (seriesChartModel.ts: a flat series invents no band; the drive audit's D5, 2026-11-08).
  const single = model.yTicks.length === 1 ? model.yTicks[0] : null
  const high = model.yTicks[model.yTicks.length - 1]
  const low = model.yTicks[0]
  return (
    <div className={`w-full ${className}`} data-testid="series-chart" data-chart>
      <div className="flex items-center justify-end text-t-caption tabular-nums" style={{ height: READING_H }}>
        <span className={dot ? 'text-ink' : 'text-ink-faint'} data-testid="series-chart-reading">
          {format(reading.value)} · {new Date(reading.atMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </span>
      </div>
      <div className="flex items-stretch gap-2">
        {/* the plot and its news dots share one box: the dots are a layer over the svg, out of the flow (0347) */}
        <div className="relative flex min-w-0 flex-1">
        <svg
          ref={setNode}
          viewBox={`0 0 ${model.width} ${model.height}`}
          style={height === undefined ? undefined : { height }}
          className="block h-auto min-w-0 flex-1 touch-pan-y"
          role="img"
          aria-label={label}
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
        >
          <rect x={plot.x} y={plot.y} width={plot.w} height={plot.h} fill="none" stroke="none" data-plot />
          {model.yTicks.map((t, i) => (
            <line key={i} x1={plot.x} x2={plot.x + plot.w} y1={t.y} y2={t.y} className="stroke-edge" strokeWidth={1} />
          ))}
          <AreaWash d={model.area} fade={model.areaFade} className={FILL[tone]} />
          <path d={model.line} fill="none" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className={STROKE[tone]} />
          {model.xTicks.map((t, i) => (
            <text
              key={t.label + i}
              x={t.x}
              y={model.height - 4}
              textAnchor={i === 0 ? 'start' : i === model.xTicks.length - 1 ? 'end' : 'middle'}
              className="fill-ink-faint text-t-caption tabular-nums"
            >
              {t.label}
            </text>
          ))}
          {dot && (
            <g data-testid="series-chart-hover">
              <line x1={dot.x} x2={dot.x} y1={plot.y} y2={floor} className="stroke-ink-faint" strokeWidth={1} />
              <circle cx={dot.x} cy={dot.y} r={3.5} className={`${FILL[tone]} ${STROKE[tone]}`} strokeWidth={1.5} />
            </g>
          )}
        </svg>
        {news && <NewsDots news={news} plot={plot} axis={model.axis} width={model.width} height={model.height} />}
        </div>
        {/* the high and low figures, in a column of their own beside the plot, at its top and floor — or a flat line's one figure, at the line */}
        <div className="relative shrink-0">
          {/* in flow but unseen: it gives the column the width of its wider figure */}
          <span className="invisible flex h-0 flex-col overflow-hidden text-t-caption tabular-nums" aria-hidden>
            <span>{format(high.value)}</span>
            {single === null && <span>{format(low.value)}</span>}
          </span>
          {single !== null ? (
            <span
              className="absolute inset-x-0 block -translate-y-1/2 text-right text-t-caption tabular-nums text-ink-faint"
              style={{ top: `${(single.y / model.height) * 100}%` }}
            >
              {format(single.value)}
            </span>
          ) : (
            <div
              className="absolute inset-x-0 flex flex-col justify-between text-right"
              style={{ top: `${(plot.y / model.height) * 100}%`, height: `${(plot.h / model.height) * 100}%` }}
            >
              <span className="-translate-y-1/2 text-t-caption tabular-nums text-ink-faint">{format(high.value)}</span>
              <span className="translate-y-1/2 text-t-caption tabular-nums text-ink-faint">{format(low.value)}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export type { SeriesPoint }
