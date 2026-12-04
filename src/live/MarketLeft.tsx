import { useLayoutEffect, useRef, useState } from 'react'
import { compactPlaneHeight, FigurePair, Hairline, Note, PriceChart, Skeleton, SpanPicker, StockGauge } from '../components/ui'
import { useShellState } from '../app/shellState'
import { formatOfTotal, formatPriceFigure } from '../lib/format'
import type { MarketGood, SnapshotPort } from '../lib/rpc'
import { useT } from '../lib/i18n'
import { usePickedGood } from './marketPick'
import { usePortMarket } from './usePortMarket'
import { usePriceSeries } from './usePriceSeries'
import { firstAtMs, useChartNews } from './useChartNews'

// THE MARKET'S LEFT REGION — the chart, instead of the city picture (owner, 2026-10-31: *"when
// pressing a market, instead of city, i would like to have a graph shown, that is changed when
// pressed a trade good"*). It paints the SAME served series every chart in the game paints
// (usePriceSeries over world.price_series) and decides nothing: the good in hand is the pick store's
// answer (marketPick.ts), the points are the read's, the words are the dictionaries'.
//
// THE CHART IS ALWAYS DRAWN, never folded (the owner's "enough with folding things"). Over it the good's name and its two prices,
// under it its range and its stock, all as figures on the desk (renewal slice 2) in the same ui.* words PriceRows prints. The span
// control is the one SpanPicker over the one chart-span store.
/** The compact chart's legend line under its plane (PriceChart's `mt-1` and one caption line). */
const LEGEND_H = 22

export function MarketLeft({ port, good: given = null }: { port: SnapshotPort; good?: MarketGood | null }) {
  const t = useT()
  const { nowMs } = useShellState()
  // One market read for the port; the panel reads the same cached answer (usePortMarket).
  const quay = usePortMarket(port.kind === 'HARBOUR' ? port.id : null)
  const goods = quay.market?.goods ?? []
  const picked = usePickedGood(port.id, goods)
  const good = given ?? picked
  const trend = usePriceSeries(port.id, good?.good_id ?? null)
  // A SPAN PRESSED KEEPS THE CHART (2026-12-03, docs/design/ui-review-2026-12-03.md #6: "1 week" or "All" took the chart away while its
  // read was asked, and the rows under it jumped up): the last series of THIS good stands until the new span's answers
  // and the room it stood in is held: a span with too few points draws no line, and the rows under it must not jump up.
  // THE ROOM IS THE DRAWN CHART'S FROM THE FIRST FRAME (2026-12-04, hq.inplace at 390 on CI): it held only the tallest it had drawn, so
  // a good whose series had not answered yet stood as a 100-px skeleton, and a Buy pressed under it put a new good in hand whose
  // chart then drew 75 px taller ABOVE the press: HQ's page moved under her finger, and its close came back elsewhere. Now the room
  // is at least the plane PriceChart draws at this width (compactPlaneHeight, its own rule) and its legend's line.
  const room = useRef<HTMLDivElement>(null)
  const [roomH, setRoomH] = useState(0)
  useLayoutEffect(() => {
    const el = room.current
    if (!el) return
    const seen = new ResizeObserver(() => setRoomH((h) => Math.max(h, el.offsetHeight, compactPlaneHeight(el.offsetWidth) + LEGEND_H)))
    seen.observe(el)
    return () => seen.disconnect()
  }, [good?.good_id])
  const [held, setHeld] = useState<{ good: string; series: NonNullable<typeof trend.series> } | null>(null)
  if (trend.series !== undefined && good && (held?.series !== trend.series || held.good !== good.good_id)) setHeld({ good: good.good_id, series: trend.series })
  // 0347 (owner row 216): this city's news of this good and the world's headlines, a dot each on the time axis; a press opens the card
  const news = useChartNews('price', port.id, good?.good_id ?? null, firstAtMs((trend.series?.points ?? []).map((p) => ({ atMs: Date.parse(p.at) }))))

  if (!good) {
    return (
      <div className="flex h-full min-h-0 flex-col" data-testid="city-market-chart">
        {quay.market === undefined ? (
          <Skeleton className="h-24 w-full" />
        ) : (
          <Note tone="neutral">{t('city.noMarket')}</Note>
        )}
      </div>
    )
  }
  const series = trend.series ?? (held && held.good === good.good_id ? held.series : undefined)
  return (
    // A QUERY CONTAINER (index.css, `narrow:`): the chart card is half the glass on a phone — 163 px of room at 390, 128 at 320 — and its
    // span picker and its two rows ask THIS width how to stand. THE CARD SCROLLS WHOLE when the glass is too short for all of it (320×640:
    // the chart, a three-line legend, the span picker and the two rows are 450 px of a 395-px card) — nothing is clipped out of reach; at
    // 390×844 and 1280×800 it all stands at once and nothing scrolls.
    <div className="@container flex min-h-0 flex-col px-0 py-1" data-testid="city-market-chart">
      {/* THE GOOD IN HAND: its name whole, in the name face (it wraps, never cut: 2026-11-11), and its two prices here as figures */}
      <div className="flex shrink-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="min-w-0 break-words font-name text-t-heading text-ink" data-name="" data-testid="city-market-chart-good">
          {good.name}
        </span>
        <span className="flex shrink-0 gap-x-4">
          <FigurePair label={t('trade.buy')} value={formatPriceFigure(good.buy)} />
          <FigurePair label={t('trade.sell')} value={formatPriceFigure(good.sell)} />
        </span>
      </div>
      <div className="shrink-0">
        {/* the chart's room is held whatever the span holds (its tallest drawing so far) */}
        <div ref={room} style={{ minHeight: roomH || undefined }} data-testid="city-market-chart-room">
        {series !== undefined ? (
          <PriceChart
            points={series.points}
            slotSeconds={series.step_seconds}
            nowMs={nowMs}
            compact
            label={good.name}
            news={news.news}
          />
        ) : (
          <Skeleton className="mt-1 h-24 w-full" />
        )}
        </div>
        <SpanPicker value={trend.span} onChange={trend.setSpan} className="mt-1" />
        {news.card}
      </div>
      {/* the good's two facts as figures on the desk (renewal slice 2): its range and what this quay holds, the stock's gauge under it */}
      <div className="mt-2 flex shrink-0 flex-wrap items-stretch gap-x-5 gap-y-2">
        <FigurePair label={t('ui.range')} value={`${formatPriceFigure(good.range_lo)}–${formatPriceFigure(good.range_hi)}`} />
        <Hairline upright />
        <span className="flex min-w-0 flex-1 flex-col gap-1" data-testid="city-market-stock">
          <FigurePair label={t('ui.inStock')} value={formatOfTotal(good.stock, good.stock_target)} unit={t('ui.unitUnits')} />
          <StockGauge stock={good.stock} target={good.stock_target} label={good.name} showFigure={false} />
        </span>
      </div>
    </div>
  )
}
