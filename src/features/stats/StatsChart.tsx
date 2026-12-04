import type { ComponentProps } from 'react'
import { PaperFold, SeriesChart, SpanPicker, Sparkline } from '../../components/ui'
import { useT } from '../../lib/i18n'
import { useChartSpan } from '../../store/chartSpan'
import { usePaper } from './statsFrame'

// A STATS CHART THAT OPENS LARGE (owner row 232, 2026-10-26: "i want to see in large graph, like sell and buy, for stats chart to when
// tapped. it needs data that saves for months too").
//
// The chart is a press target. Pressing it UNFOLDS ITS PAPER under itself (renewal 2026-12-03: a press opens the thing's one paper in
// place, never a docked sheet): the SAME `SpanPicker` (1d · 1w · 1m · 1y · All, the one `useChartSpan` for every chart) over the SAME
// `SeriesChart`, drawn large. Back, Escape or the chart pressed again folds it away; nothing above it moves. The span reaches the server
// through the face's read (0246: world.stats_* take a span), so the small line and the large one are always the same series.
//
// `mini` is the SHAPE alone (a `Sparkline`, 24 px, in a 44-px press target) with its caption over it; `line` the line alone, for a place
// that already says what it is; `chart` the whole chart, where there is room. Below two points there is no line: a word says why.

const BIG = { width: 640, height: 280 }

export function StatsChart({
  title,
  caption,
  look = 'mini',
  ...chart
}: {
  /** The paper's name: what the large chart is. */
  title: string
  /** What the mini says it is (default: the title). */
  caption?: string
  look?: 'mini' | 'line' | 'chart'
} & ComponentProps<typeof SeriesChart>) {
  const t = useT()
  const paper = usePaper()
  const { span, setSpan } = useChartSpan()
  const { className = '', ...big } = chart
  const drawn = chart.points.length >= 2
  return (
    <>
      <button
        type="button"
        onClick={paper.toggle}
        aria-label={title}
        aria-expanded={paper.open}
        data-fold-trigger=""
        className={`block min-h-11 min-w-0 rounded-tile text-left ${look === 'line' ? 'flex-1' : 'w-full'} ${className}`}
        data-testid="stats-chart-tap"
      >
        {look === 'chart' ? (
          <SeriesChart {...chart} className="" />
        ) : (
          <>
            {look === 'mini' && <span className="block break-words text-t-caption text-ink-faint">{caption ?? title}</span>}
            {drawn ? (
              <Sparkline values={sortedValues(chart.points)} tone="even" width={120} height={24} className="mt-1 block h-6 w-full lg:h-9" label={chart.label} />
            ) : (
              <span className="mt-1 block text-t-caption text-ink-faint">{t('stats.lineSoon')}</span>
            )}
          </>
        )}
      </button>
      {paper.open && (
        <PaperFold name={title} onClose={paper.close} data-testid="stats-big-chart">
          <SpanPicker value={span} onChange={setSpan} />
          <SeriesChart {...big} size={BIG} />
        </PaperFold>
      )}
    </>
  )
}

/** The readings oldest first — a sparkline has no time axis, so it is told the order. */
function sortedValues(points: ComponentProps<typeof SeriesChart>['points']): number[] {
  return [...points].sort((a, b) => a.atMs - b.atMs).map((p) => p.value)
}
