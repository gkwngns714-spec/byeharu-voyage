import { Fragment, useState, type ReactNode } from 'react'
import {
  Button,
  Clip,
  CardRow,
  Counter,
  Desk,
  DeskRows,
  Empty,
  FactsLine,
  FilterBar,
  Figure,
  Flag,
  FlagSlot,
  Hint,
  Note,
  PaperFold,
  RankBars,
  Row,
  Segmented,
  Skeleton,
  StatCell,
  ALL,
  deltaTone,
  oneOf,
  useFilterChoice,
  type RankRow,
} from '../../components/ui'
import { formatDucats, formatDucatsDelta, formatInt, formatKoreaTime, formatPct, instantMs } from '../../lib/format'
import { useT } from '../../lib/i18n'
import { worldStatsMerchants, type StatsMerchantHouse, type StatsMerchants } from '../../lib/rpc'
import { nationNameOf, useWorld } from '../../live/worldStore'
import { CARD_CHART_H, toSeries } from './statsFaces'
import { useLiveRead } from '../../live/liveRead'
import { StatsChart } from './StatsChart'
import { HistoryChart } from '../../live/HistoryChart'
import { companyLines } from '../../live/historyLines'
import { firstAtMs, useChartNews } from '../../live/useChartNews'
import { useChartSpan } from '../../store/chartSpan'
import { MERCHANT_SORTS, countriesOf, sortMerchants } from './statsFilters'
import { FleetStates } from './FleetStatesBar'
import { FacePage } from './StatsPage'
import { usePaper } from './statsFrame'

// MERCHANTS — the companies the world keeps, ALL ON THE FACE (owner, 2026-11-01, row 260), on the desk with no box (renewal
// 2026-12-03). MAIN | SIDE (StatsPage.tsx): the SIDE, under the picture, holds the companies' day (what they earned, with its chart,
// the loss share, the laps closed) and where the fleets are (the stacked bar and its five states); MAIN holds two charts side by side
// (their money, the fleets at sea) over ONE list of the page with three views of the same companies: every company (with its country
// and its sort), the five best days and the five worst. A press on the strip changes what the list holds; a press on a company
// unfolds her paper (her record) under her row. On a phone the side comes first.

const FIRST = 60
type View = 'companies' | 'best' | 'worst'

export function MerchantsFace() {
  const t = useT()
  const { span } = useChartSpan()
  const read = useLiveRead<StatsMerchants>('stats:merchants', () => worldStatsMerchants(span), span, true)
  const v = read.view
  const nationByCode = useWorld((s) => s.nationByCode)
  const [choice, choose] = useFilterChoice('stats.merchants', { country: ALL, sort: 'richest' })
  const [all, setAll] = useState(false)
  const [view, setView] = useState<View>('companies')
  // 0347 (owner row 216): the world's headlines and the companies' news on the merchants' charts, a dot each; a press opens the card
  const merchantNews = useChartNews('merchants', null, null, firstAtMs(v ? toSeries(v.series, (p) => p.purse) : []))

  if (read.loading && !v) return <FacePage main={<Skeleton className="h-64 w-full" data-testid="stats-waiting" />} />
  if (!v) return <FacePage main={<Note tone="danger">{t('stats.merchantsFailed')}</Note>} />
  if (v.houses === undefined) return <FacePage main={<Empty data-testid="stats-empty">{t('stats.noFigures')}</Empty>} />

  const houses = (list: readonly StatsMerchantHouse[]): RankRow[] =>
    list.map((h) => ({
      id: h.name,
      label: (
        <span className="flex min-w-0 items-center gap-2">
          {h.nation !== null && <Flag code={h.nation} name={nationNameOf(nationByCode, h.nation)} size="body" />}
          <Clip>{h.name}</Clip>
        </span>
      ),
      value: h.day,
      tone: h.day >= 0 ? ('success' as const) : ('danger' as const),
      note: t('stats.laps', { n: formatInt(h.laps), count: h.laps }),
    }))

  const countedMs = instantMs(v.counted_at)
  const list = v.list ?? []
  const countries = countriesOf(list.map((h) => h[1]))
    .map((code) => ({ id: code, label: nationNameOf(nationByCode, code) }))
    .sort((a, b) => a.label.localeCompare(b.label))
  const country = oneOf(choice.country, [ALL, ...countries.map((c) => c.id)], ALL)
  const sort = oneOf(choice.sort, MERCHANT_SORTS, 'richest')
  const rows = sortMerchants(country === ALL ? list : list.filter((h) => h[1] === country), sort)
  const shown = all ? rows : rows.slice(0, FIRST)

  return (
    <FacePage
      data-testid="stats-merchants"
      sideFirst
      main={
        <>
          <CardRow>
            <Desk icon="coin" title={t('stats.theirPurses')} data-testid="stats-chart-purses">
              {/* THE HEADING IS THE LABEL: a block called "Their money" does not say it again over its figure */}
              <div className="min-w-0">
                <Counter value={v.purse ?? 0} format={formatDucats} size="figure" />
              </div>
              <StatsChart
                look="chart"
                title={t('stats.theirPurses')}
                points={toSeries(v.series, (p) => p.purse)}
                format={formatDucats}
                label={t('stats.theirPurses')}
                news={merchantNews.news}
                tone="accent"
                height={CARD_CHART_H}
                className="mt-3"
                empty={<Hint className="mt-3">{t('stats.lineSoon')}</Hint>}
              />
            </Desk>
            <Desk icon="sailing" title={t('stats.fleetsAtSea')} data-testid="stats-chart-sea">
              <div className="min-w-0">
                <Counter value={v.sea ?? 0} format={formatInt} size="figure" />
              </div>
              <StatsChart
                look="chart"
                title={t('stats.fleetsAtSea')}
                points={toSeries(v.series, (p) => p.sailing)}
                format={formatInt}
                label={t('stats.atSeaLabel')}
                tone="info"
                height={CARD_CHART_H}
                className="mt-3"
                empty={<Hint className="mt-3">{t('stats.lineSoon')}</Hint>}
              />
            </Desk>
          </CardRow>

          <DeskRows
            // the strip under the heading names the three views: a heading over it would say "Companies" twice
            controls={
              <>
                <Segmented
                  segments={[
                    { id: 'companies', label: t('stats.companies') },
                    { id: 'best', label: t('stats.bestDay') },
                    { id: 'worst', label: t('stats.worstDay') },
                  ]}
                  value={view}
                  onChange={setView}
                  label={t('stats.everyCompany')}
                  columns={3}
                  // "Worst day" / "최악의 하루" on ONE line at 320 px: the cell gives its word 4 px a side, not 8
                  className="shrink-0 [&>button]:px-1"
                />
                {view === 'companies' && (
                  <>
                    <FilterBar
                      compact
                      data-testid="stats-merchants-filters"
                      picks={[
                        {
                          id: 'country',
                          label: t('stats.country'),
                          options: [{ id: ALL, label: t('stats.allCountries') }, ...countries],
                          value: country,
                          onChange: (id) => choose({ country: id }),
                        },
                      ]}
                    />
                    <FilterBar
                      compact
                      data-testid="stats-merchants-sort"
                      sort={{
                        id: 'sort',
                        label: t('stats.sortLabel'),
                        options: MERCHANT_SORTS.map((id) => ({
                          id,
                          label: t(id === 'richest' ? 'stats.richest' : id === 'earned' ? 'stats.bestEarned' : id === 'laps' ? 'stats.mostLaps' : id === 'fleet' ? 'stats.biggestFleet' : 'stats.name'),
                        })),
                        value: sort,
                        onChange: (id) => choose({ sort: id }),
                      }}
                    />
                  </>
                )}
              </>
            }
            footer={
              view === 'companies' && !all && rows.length > FIRST ? (
                <Button variant="secondary" onClick={() => setAll(true)} data-testid="stats-merchants-show-all">
                  {t('stats.showAll')}
                </Button>
              ) : undefined
            }
            data-testid={view === 'companies' ? 'stats-merchants-all' : view === 'best' ? 'stats-merchants-top' : 'stats-merchants-bottom'}
          >
            {view === 'best' && <RankBars rows={houses(v.top ?? [])} format={formatDucatsDelta} empty={t('stats.noLaps')} className="contents" />}
            {view === 'worst' && <RankBars rows={houses(v.bottom ?? [])} format={formatDucatsDelta} empty={t('stats.noLaps')} className="contents" />}
            {view === 'companies' && (
              <>
                {rows.length === 0 && (
                  <Empty className="my-1 md:col-span-full" data-testid="stats-no-match">
                    {t('stats.noMatch')}
                  </Empty>
                )}
                {shown.map(([name, nation, purse, fleets, day, laps]) => (
                  <Company
                    key={name}
                    name={name}
                    flag={nation === null ? <FlagSlot /> : <Flag code={nation} name={nationNameOf(nationByCode, nation)} size="body" />}
                    purse={purse}
                    fleets={fleets}
                    day={day}
                    laps={laps}
                  />
                ))}
              </>
            )}
          </DeskRows>
          {merchantNews.card}
        </>
      }
      side={
        <>
          <Desk icon="merchant" title={t('stats.companiesFleets', { houses: formatInt(v.houses), fleets: formatInt(v.fleets ?? 0) })} data-testid="stats-merchant-figures">
            <StatCell look="stacked" label={t('stats.earned24')} value={v.profit_day ?? 0} format={formatDucatsDelta} tone={deltaTone(v.profit_day ?? 0)} />
            <StatsChart
              look="chart"
              title={t('stats.earnedDay')}
              points={toSeries(v.series, (p) => p.profit_day)}
              format={formatDucats}
              label={t('stats.earnedLabel')}
              news={merchantNews.news}
              tone="info"
              height={CARD_CHART_H}
              className="mt-3"
              empty={<Hint className="mt-3">{t('stats.lineSoon')}</Hint>}
            />
            <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
              <StatCell look="stacked" label={t('stats.lapsLost')} value={(v.losing_pct ?? 0) / 100} format={(x) => formatPct(x, 1)} tone={(v.losing_pct ?? 0) > 50 ? 'danger' : 'ink'} />
              <StatCell look="stacked" label={t('stats.lapsClosed')} value={v.laps_day ?? 0} format={formatInt} />
            </div>
          </Desk>

          <Desk icon="anchor" title={t('stats.whereFleets')} data-testid="stats-merchant-fold">
            {/* 0448: the COUNT's tally, the same figures, words and order as the merchants' card on the Ships face (FleetStatesBar.tsx). It was a
                live read by another rule, and its five figures did not add up to the fleets. */}
            <FleetStates tally={v} label={t('stats.whereFleets')} data-testid="stats-merchant-states" />
            {countedMs !== null && (
              <Hint className="mt-3" data-testid="stats-merchant-counted">
                {t('stats.countedAt', { time: formatKoreaTime(countedMs) })}
              </Hint>
            )}
          </Desk>
        </>
      }
    />
  )
}

/** A COMPANY'S ROW: her flag, her whole name, her purse, her fleets, her day and her laps; pressed, her paper unfolds under it with her
 *  record (`HistoryChart`, the same record Me draws for you). */
function Company({ name, flag, purse, fleets, day, laps }: { name: string; flag: ReactNode; purse: number; fleets: number; day: number; laps: number }) {
  const t = useT()
  const paper = usePaper(`company:${name}`)
  return (
    <Fragment>
      <Row mark={flag} label={<Clip>{name}</Clip>} wholeName value={<Figure value={formatDucats(purse)} />} chevron folds={paper.open} onClick={paper.toggle} data-testid="stats-merchant">
        <FactsLine>
          <span>{t('stats.fleetsN', { n: formatInt(fleets), count: fleets })}</span>
          <span>{t('stats.earnedFigure', { amount: formatDucatsDelta(day) })}</span>
          <span>{t('stats.laps', { n: formatInt(laps), count: laps })}</span>
        </FactsLine>
      </Row>
      {paper.open && (
        // the purse stands in the paper, not beside the name: beside it a long name was squeezed and broke inside a word
        <PaperFold lead={flag} name={name} onClose={paper.close} data-testid="stats-company-tray">
          <Figure value={formatDucats(purse)} size="figure" />
          <HistoryChart what="company" subject={name} title={t('stats.yourHistory')} lines={companyLines(t)} data-testid="history-company" />
        </PaperFold>
      )}
    </Fragment>
  )
}
