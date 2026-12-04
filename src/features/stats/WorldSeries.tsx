import type { ReactNode } from 'react'
import { Counter, Desk, Hint, type IconName } from '../../components/ui'
import type { StatsWorldPoint } from '../../lib/rpc'
import { StatsChart } from './StatsChart'
import { CARD_CHART_H, toSeries } from './statsFaces'
import { useT } from '../../lib/i18n'

// THE GENERAL GRAPH (its read is useWorldSeries.ts) of a list face (owner, 2026-11-05: *"in stats, make the cities tab like merchants"*, *"same for markets, a
// general graph would be nice"*). stats_cities and stats_markets serve no series of their own, but the world read already serves
// one across every city and every good — `world.stats_overview`'s `series`, per count, over the shared span (`useChartSpan`).
// Cities and Markets read THAT, under the Overview's own subject (liveRead: one ask per subject, so the same RPC with the same
// arguments), and draw it the way Merchants draws its two chart blocks. Nothing is computed here but what `pick` returns. A block of
// a SUM (sold, bought, trade) is handed the read's WHOLE rows (`wholeRows`), a block of a level (the cities' money) the series as
// served, its live point included: the block draws what it is given.

/** One chart block of a list face, on the desk: its heading is its label, the current figure above a 176 px line (Merchants' pattern). */
export function SeriesCard({
  title,
  value,
  format,
  series,
  pick,
  tone,
  icon,
  pending,
  ...rest
}: {
  title: string
  value: number
  format: (v: number) => string
  series: readonly StatsWorldPoint[]
  pick: (p: StatsWorldPoint) => number
  tone: 'accent' | 'info'
  icon: IconName
  /** the world's read has not answered yet: the chart's height is held (SeriesChart `pending`) */
  pending: boolean
} & { 'data-testid'?: string }): ReactNode {
  const t = useT()
  return (
    <Desk icon={icon} title={title} {...rest}>
      <div className="min-w-0">
        <Counter value={value} format={format} size="figure" />
      </div>
      <StatsChart
        look="chart"
        title={title}
        points={toSeries(series, pick)}
        format={format}
        label={title}
        tone={tone}
        height={CARD_CHART_H}
        pending={pending}
        className="mt-3"
        empty={<Hint className="mt-3">{t('stats.lineSoon')}</Hint>}
      />
    </Desk>
  )
}
