import { useEffect, type ReactNode } from 'react'
import {
  KEEP_WORDS_CLASS,
  Crate,
  Empty,
  FactsLine,
  Figure,
  FigurePair,
  Hint,
  Note,
  PaperFold,
  RankBars,
  Row,
  SignedBars,
  Skeleton,
  Sparkline,
  StatCell,
  StockGauge,
  categoryLabel,
  deltaTone,
} from '../../components/ui'
import { formatDucats, formatDucatsDelta, formatInt, formatPctChange, formatPriceFigure } from '../../lib/format'
import { useT } from '../../lib/i18n'
import { worldStatsCity, worldStatsCityPeople, type StatsCity, type StatsCityPeople, type StatsCityRow } from '../../lib/rpc'
import { STEP_TONE, stepWords } from '../../domain/population'
import { useWorld } from '../../live/worldStore'
import { CARD_CHART_H, STATS_BARS, flowRanks, goodName, movePct, portName, toSeries, wholeRows } from './statsFaces'
import { BonusCard } from './BonusCard'
import { useLiveRead } from '../../live/liveRead'
import { StatsChart } from './StatsChart'
import { useChartSpan } from '../../store/chartSpan'
import { HistoryChart } from '../../live/HistoryChart'
import { cityLines } from '../../live/historyLines'
import { firstAtMs, useChartNews } from '../../live/useChartNews'
import { PaperPart } from './StatsPage'

// ONE CITY, OPEN TO EVERYONE — the paper a row of the Cities face unfolds into (0214; 0223 removed the investment gate, the owner's
// row 197: *"on cities, i want to see all the info without investment"*). Nothing here decides what you may see: `overview` and
// `detail` are both served once the job has written the city's first rollup row, and are absent only before that (drawn as nothing).
//
// HER PAPER (renewal 2026-12-03: one paper, unfolded in place under her row, in place of the full page that covered the tab bar): her
// flag and her name at its head and her purse at its right; then her figures (in, out, taxes), her people, her purse as a line and
// her net as bars from a zero line, what she buys and sells most as thick bars, her bonus money and her money by kind; then every good
// she holds, each with its crate and its own sparkline, the shape the Markets face uses, so a good does not look different here.
//
// EVERY SECOND (0232, owner row 213): the purse and each good's price and stock are live, every day-figure is the last 24 h up to
// this second, the purse line and each spark end at now(); asked every second while open.

/** Two blocks across from 768. */
const PAIR = 'grid grid-cols-1 gap-4 md:grid-cols-2'

export function CityPaper({ city, flag, kind, onClose }: { city: StatsCityRow; flag: ReactNode; kind: string | null; onClose: () => void }) {
  const t = useT()
  return (
    <PaperFold
      lead={flag}
      name={portName(city.name)}
      onClose={onClose}
      data-testid="stats-city-page"
    >
      {kind !== null && (
        <span className="text-t-label text-ink-muted" data-testid="stats-city-page-kind">
          {kind}
        </span>
      )}
      {/* the purse stands in the paper, not beside the name: beside it a long name was squeezed and broke inside a word */}
      <FigurePair label={t('town.i_purse')} value={formatDucats(city.purse ?? 0)} size="figure" />
      <CityDetail portId={city.id} />
    </PaperFold>
  )
}

function CityDetail({ portId }: { portId: string }) {
  const t = useT()
  const { span } = useChartSpan()   // 0246: one span for every chart
  const read = useLiveRead<StatsCity>(`stats:city:${portId}`, () => worldStatsCity(portId, span), span)
  const v = read.view
  const peopleRead = useLiveRead<StatsCityPeople>(`stats:city-people:${portId}`, () => worldStatsCityPeople(portId), span)
  const people = peopleRead.view
  // 0263 (CLOSED_ECONOMY §4b, "Stats → Cities: a city's wants"): what this city wants now, from the market read the
  // quay already uses (world.market `wants`, the store's one copy). Read once when the city opens: wants re-draw
  // twice a game-day, not every second. Absent while city wants are dark, so nothing is drawn.
  const wants = useWorld((s) => s.markets[portId]?.wants)
  const loadMarket = useWorld((s) => s.loadMarket)
  useEffect(() => {
    void loadMarket(portId)
  }, [portId, loadMarket])
  // 0347 (owner row 216): this city's news and the world's headlines on its purse, a dot each; a press opens the card
  const cityNews = useChartNews('city', portId, null, firstAtMs(v?.overview ? toSeries(v.overview.series, (p) => p.purse) : []))
  // THE PAGE WAITS FOR BOTH READS (2026-11-12; nothing re-flows under the player): the people block stands in the middle of the
  // page and its read is a second one, so drawn the moment the first landed it arrived late and pushed the cards under it down.
  // `loading` ends when the ask answers, either way: a failed people read is a page without the block, never a page that waits.
  if ((read.loading && !v) || peopleRead.loading) return <Skeleton className="h-40 w-full" />
  if (!v) return <Note tone="danger">{t('stats.cityFailed')}</Note>
  const o = v.overview
  const name = portName(v.city.name)

  return (
    <div className="flex min-w-0 flex-col gap-4" data-testid="stats-city">
      {wants && wants.length > 0 && (
        <span className="text-t-label text-ink" data-testid="stats-city-wants">
          {t('ui.wanted', { mult: String(Number(wants[0].mult)) })}: {wants.map((w) => goodName(w)).join(' · ')}
        </span>
      )}
      {o && (
        <div className="flex min-w-0 flex-col gap-4" data-testid="stats-city-overview">
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
            <FigurePair label={t('town.i_in')} value={formatDucatsDelta(o.income_1d)} size="figure" tone="success" />
            <FigurePair label={t('town.i_out')} value={formatDucatsDelta(-o.spending_1d)} size="figure" tone="danger" />
            <FigurePair label={t('town.i_taxes')} value={formatDucats(o.taxes_1d)} size="figure" />
          </div>
          {people && people.population !== undefined && people.baseline !== undefined && (
            <PaperPart title={t('stats.people')} data-testid="stats-city-people">
              <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2 xl:grid-cols-4">
                <StatCell
                  look="stacked"
                  label={t('city.population')}
                  value={people.population}
                  format={formatInt}
                  delta={people.kind ? { text: stepWords(t, { kind: people.kind, reason: people.reason ?? null }), tone: STEP_TONE[people.kind] } : undefined}
                  data-testid="stats-city-population"
                  data-population={people.population}
                  data-kind={people.kind ?? 'none'}
                  data-reason={people.reason ?? 'none'}
                />
                {/* THE DIFFERENCE FROM THE REAL POPULATION (the owner's word, row 273: "vs real life"), signed, with the real figure and its
                    year under it: a share never prints without its whole (the drive audit, 2026-11-08, O4). */}
                <StatCell
                  look="stacked"
                  label={t('stats.peopleOfBase')}
                  value={(people.population / people.baseline - 1) * 100}
                  format={formatPctChange}
                  tone={deltaTone(people.population - people.baseline)}
                  delta={{
                    text: people.year !== undefined ? t('stats.peopleReal', { n: formatInt(people.baseline), year: String(people.year) }) : formatInt(people.baseline),
                    tone: 'muted',
                  }}
                  data-testid="stats-city-people-base"
                  data-baseline={people.baseline}
                />
                <StatCell look="stacked" label={t('stats.peopleTax')} value={people.per_day ?? 0} format={formatDucats} data-testid="stats-city-people-tax" data-per-day={people.per_day ?? 0} />
                {people.rank !== undefined && people.of !== undefined && (
                  <StatCell
                    look="stacked"
                    label={t('stats.peopleRank')}
                    text={t('stats.peopleRankOf', { rank: formatInt(people.rank), of: formatInt(people.of) })}
                    data-testid="stats-city-people-rank"
                    data-rank={people.rank}
                  />
                )}
              </div>
              <StatsChart
                title={t('stats.people')}
                points={toSeries(people.series ?? [], (p) => p.population)}
                format={formatInt}
                label={t('stats.peopleChart', { city: name })}
                tone="accent"
                look="chart"
                height={CARD_CHART_H}
                empty={<Hint>{t('stats.peopleSoon')}</Hint>}
              />
            </PaperPart>
          )}
          <div className={PAIR}>
            <PaperPart title={t('town.i_purse')}>
              <StatsChart
                title={name}
                points={toSeries(o.series, (p) => p.purse)}
                format={formatDucats}
                label={t('stats.citySeries', { city: name })}
                news={cityNews.news}
                tone="accent"
                look="chart"
                height={CARD_CHART_H}
                empty={<Hint>{t('stats.lineSoon')}</Hint>}
              />
            </PaperPart>
            <PaperPart title={t('stats.netShort')}>
              <SignedBars
                bars={wholeRows(v, o.series).slice(-STATS_BARS).map((p) => ({ id: p.at, value: p.income - p.spending }))}
                label={t('stats.cityNet', { city: name })}
                height="h-28"
              />
              <span className="text-t-label text-ink-muted">
                {t('stats.works', { list: o.works.map((w) => `${w.kind} ${w.level}`).join(' · ') || t('stats.noWorks') })}
              </span>
            </PaperPart>
          </div>
          {cityNews.card}
          <HistoryChart what="city" subject={v.city.code} title={t('stats.cityHistory')} lines={cityLines(t)} data-testid="history-city" />
          <div className={PAIR}>
            <PaperPart title={t('stats.soldCityMost')}>
              <RankBars
                rules={false}
                rows={o.top_sold.map((r) => ({ id: r.code, label: goodName(r), value: r.units, text: t('format.units', { n: formatInt(r.units), count: r.units }), note: formatDucats(r.ducats) }))}
                format={formatInt}
              />
            </PaperPart>
            <PaperPart title={t('stats.boughtCityMost')}>
              <RankBars
                rules={false}
                rows={o.top_bought.map((r) => ({ id: r.code, label: goodName(r), value: r.units, text: t('format.units', { n: formatInt(r.units), count: r.units }), note: formatDucats(r.ducats) }))}
                format={formatInt}
              />
            </PaperPart>
          </div>
          {o.bonus && <BonusCard flows={o.flows_1d} bonus={o.bonus} />}
          {o.flows_1d.length > 0 && (
            <PaperPart title={t('stats.cityMoney')}>
              <RankBars rows={flowRanks(o.flows_1d)} format={formatDucatsDelta} rules={false} />
            </PaperPart>
          )}
        </div>
      )}
      {v.detail && (
        <PaperPart title={t('stats.goodsHere', { n: formatInt(v.detail.goods.length) })} data-testid="stats-city-detail">
          {v.detail.goods.length === 0 ? (
            <Empty>{t('stats.nothingHere')}</Empty>
          ) : (
            <div className="grid grid-cols-1 gap-x-6 @container md:grid-cols-2">
              {v.detail.goods.map((g) => (
                <CityGood key={g.code} g={g} city={name} />
              ))}
            </div>
          )}
        </PaperPart>
      )}
    </div>
  )
}

type CityGoodRow = NonNullable<StatsCity['detail']>['goods'][number]

/** One good the city holds: her crate and whole name, her line, price and move, what sold and bought here, the stock. */
function CityGood({ g, city }: { g: CityGoodRow; city: string }) {
  const t = useT()
  const move = movePct(g.mid, g.mid_1d)
  return (
    <Row
        // A GOOD'S NAME IS NEVER TURNED INSIDE A WORD (2026-11-13): on a narrow glass the kind goes under the name and the figures
        // under both (Row, `wholeName`).
        wholeName
        mark={<Crate code={g.code} category={g.category} size="sm" />}
        label={
          <span className="flex min-w-0 flex-wrap items-center gap-x-2">
            <span className={`${KEEP_WORDS_CLASS} text-ink`} data-testid="stats-city-good-name">
              {goodName(g)}
            </span>
            <span className="shrink-0 text-t-caption text-ink-muted">{categoryLabel(g.category)}</span>
          </span>
        }
        value={
          <span className="flex items-center gap-3 max-[374px]:gap-2">
            <Sparkline values={g.spark} tone={move === null || move === 0 ? 'even' : move > 0 ? 'dear' : 'cheap'} width={48} height={18} label={t('stats.atCity', { name: goodName(g), city, n: g.spark.length })} />
            <span className="flex w-24 flex-col items-end max-[374px]:w-[4.5rem]">
              <Figure value={g.mid === null ? '—' : formatPriceFigure(g.mid)} />
              <Figure value={move === null ? '—' : formatPctChange(move)} tone={move === null ? 'muted' : deltaTone(move)} />
            </span>
          </span>
        }
        data-testid="stats-city-good"
      >
        <FactsLine>
          <span>{t('stats.sold', { n: formatInt(g.sold_1d) })}</span>
          <span>{t('stats.bought', { n: formatInt(g.bought_1d) })}</span>
          {g.stock !== null && g.stock_target !== null && g.stock_target > 0 && (
            <StockGauge stock={g.stock} target={g.stock_target} label={t('stats.stockAt', { name: goodName(g), city })} className="shrink-0" />
          )}
          {g.stock === null && <span>{t('stats.notSoldHere')}</span>}
        </FactsLine>
      </Row>
  )
}
