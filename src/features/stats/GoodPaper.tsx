import { useMemo, useState } from 'react'
import { Crate, FigurePair, GoodKind, Hairline, PaperFold, Segmented, SeriesChart, SpanPicker, StockGauge, categoryLabel, deltaTone } from '../../components/ui'
import { formatInt, formatPctChange, formatPriceFigure } from '../../lib/format'
import { useT } from '../../lib/i18n'
import type { StatsGood } from '../../lib/rpc'
import { usePriceSeries } from '../../live/usePriceSeries'
import { useWorld } from '../../live/worldStore'
import { useChartSpan } from '../../store/chartSpan'
import { goodName, portName, toSeries } from './statsFaces'
import { GoodPrices, HistoryChart } from '../../live/HistoryChart'
import { goodLines } from '../../live/historyLines'

// A GOOD'S PAPER (owner, 2026-11-02: *"on stats, market - trade goods. nothing opened… when i click i want to see the charts and
// info"*). Pressing a good on Stats → Markets unfolds ITS PAPER under its row (renewal 2026-12-03: one paper, in place; Back or the row
// pressed again folds it). Her crate and name head it; under them her figures (price, move, sold and bought, stock) and her charts.
// THE WORLD CHART IS ALWAYS THERE: the server already serves every good's newest 24 recorded mids across all markets
// (`StatsGood.spark`), so it needs no extra read. A city's own chart (the SAME `SpanPicker` over the SAME `SeriesChart`, read through
// the SAME `usePriceSeries`) stands as a choice for every city whose book is ALREADY in the store (`markets`): the paper asks for no
// city's book itself. A good with fewer than two recorded mids has no chart and says so; never a dash where a chart is owed.

const WORLD = 'world'

export function GoodPaper({ g, move, goodClass, onClose }: { g: StatsGood; move: number | null; goodClass: number | undefined; onClose: () => void }) {
  const t = useT()
  const ports = useWorld((s) => s.snapshot?.ports)
  const markets = useWorld((s) => s.markets)
  const cities = useMemo(
    () =>
      (ports ?? [])
        .map((p) => ({ port: p, row: markets[p.id]?.goods.find((m) => m.code === g.code) }))
        .filter((c) => c.row !== undefined)
        .map((c) => ({ id: c.port.id, name: portName(c.port.name), goodId: c.row!.good_id })),
    [ports, markets, g.code],
  )
  const [picked, setPicked] = useState<string>(WORLD)
  const city = cities.find((c) => c.id === picked) ?? null
  const trend = usePriceSeries(city?.id ?? null, city?.goodId ?? null)
  const { span, setSpan } = useChartSpan()
  const points = city === null ? g.spark.map((value, i) => ({ atMs: i, value })) : toSeries(trend.series?.points ?? [], (p) => p.ask ?? p.bid)
  return (
    <PaperFold
      lead={<Crate code={g.code} category={g.category} size="lg" />}
      name={goodName(g)}
      trailing={g.mid === null ? undefined : <FigurePair label={t('stats.priceNow')} value={formatPriceFigure(g.mid)} size="figure" align="end" />}
      onClose={onClose}
      data-testid="stats-good-tray"
      data-good={g.code}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-t-label text-ink-muted">
        <span>{categoryLabel(g.category)}</span>
        <GoodKind goodClass={goodClass} />
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
        {move !== null && <FigurePair label={t('stats.moveLabel')} value={formatPctChange(move)} size="figure" tone={deltaTone(move)} />}
        <FigurePair label={t('stats.soldWord')} value={formatInt(g.sold_1d)} size="figure" />
        <FigurePair label={t('stats.boughtWord')} value={formatInt(g.bought_1d)} size="figure" />
      </div>
      {g.markets > 0 ? (
        <StockGauge stock={g.stock} target={g.stock_target} label={t('stats.everyMarket', { name: goodName(g) })} />
      ) : (
        <span className="text-t-label text-ink">{t('stats.noCitySells')}</span>
      )}
      <Hairline />
      <div className="flex min-w-0 flex-col gap-3" data-testid="stats-good-chart" data-city={city?.id ?? WORLD} data-points={points.length}>
        {cities.length > 0 && (
          <Segmented segments={[{ id: WORLD, label: t('stats.goodWorld') }, ...cities.map((c) => ({ id: c.id, label: c.name }))]} value={city?.id ?? WORLD} onChange={setPicked} label={t('stats.goodCities')} />
        )}
        {city !== null && <SpanPicker value={span} onChange={setSpan} />}
        {points.length >= 2 ? (
          <SeriesChart
            points={points}
            format={formatPriceFigure}
            label={city === null ? t('stats.goodWorldSeries', { name: goodName(g) }) : t('stats.goodSeries', { name: goodName(g), city: city.name })}
            size={{ width: 640, height: 280 }}
          />
        ) : (
          <span className="block text-t-label text-ink-muted">{t('ui.noData')}</span>
        )}
      </div>
      <HistoryChart what="good" subject={g.code} title={t('stats.marketHistory')} lines={goodLines(t)} under={GoodPrices} data-testid="history-good" />
    </PaperFold>
  )
}
