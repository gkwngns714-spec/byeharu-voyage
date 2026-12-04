import { Fragment, useMemo, useState, type ReactNode } from 'react'
import { ALL, Button, CardRow, Desk, DeskRows, Empty, FactsLine, FilterBar, Figure, Flag, FlagSlot, Note, RankBars, Row, Skeleton, StatCell, deltaTone, oneOf, useFilterChoice, type RankRow } from '../../components/ui'
import { formatDucats, formatDucatsDelta, formatInt } from '../../lib/format'
import { useT } from '../../lib/i18n'
import { worldStatsCities, type StatsCities, type StatsCityRow } from '../../lib/rpc'
import { nationNameOf, useWorld } from '../../live/worldStore'
import { KIND_FILTERS, kindFilterWord, matchesKind, type KindFilter } from '../../domain/port'
import { useCityKinds } from '../../live/useCityKind'
import { CityPaper } from './CityDetail'
import { FacePage } from './StatsPage'
import { usePaper } from './statsFrame'
import { SeriesCard } from './WorldSeries'
import { useWorldSeries } from './useWorldSeries'
import { portName, wholeRows } from './statsFaces'
import { useLiveRead } from '../../live/liveRead'
import { CITY_SORTS, STATS_AREAS, areaWord, countriesOf, filterCities, sortCities, type CitySort } from './statsFilters'

// CITIES — every harbour, open to everyone (0223, owner row 197), ALL ON THE FACE (owner, 2026-11-01, row 260), on the desk with no
// box (renewal 2026-12-03). MAIN: two chart blocks (the cities' money and the trade with them, over the shared span; row 2026-11-05,
// *"make the cities tab like merchants"*) over ONE list of the page, the cities with their filters (area · kind · country · sort ·
// mine) under its heading, in as many columns as the desk holds. SIDE (first on a phone, under the picture): the cities' day (in ·
// out · taxes · traded: plain sums of the rows the list holds) and where the money sits (those purses summed by area).
// A press on a city UNFOLDS HER PAPER under her row (CityDetail.tsx): her purse over time, her people, what she buys and sells,
// every good she holds. Back, Escape or the row pressed again folds it; nothing above it moves.

const FIRST = 60

export function CitiesFace() {
  const t = useT()
  const read = useLiveRead<StatsCities>('stats:cities', () => worldStatsCities(), '', true)
  const v = read.view
  const world = useWorldSeries()
  const [all, setAll] = useState(false)
  const nationByCode = useWorld((s) => s.nationByCode)
  const [choice, choose] = useFilterChoice('stats.cities', { area: ALL, country: ALL, kind: ALL, mine: '0', sort: 'richest' })
  const kindOf = useCityKinds()
  const sortOptions = useMemo(
    () =>
      CITY_SORTS.map((id) => ({
        id,
        label: t(id === 'richest' ? 'stats.richest' : id === 'traded' ? 'stats.mostTraded' : id === 'invested' ? 'stats.mostInvested' : id === 'stock' ? 'stats.biggestStock' : 'stats.name'),
      })),
    [t],
  )

  if (read.loading && !v) return <FacePage main={<Skeleton className="h-64 w-full" data-testid="stats-waiting" />} />
  if (!v) return <FacePage main={<Note tone="danger">{t('stats.citiesFailed')}</Note>} />

  const flag = (c: StatsCityRow) =>
    c.nation === null ? <FlagSlot /> : <Flag code={c.nation} name={nationNameOf(nationByCode, c.nation)} size="body" />
  const sort = oneOf(choice.sort, CITY_SORTS, 'richest')
  const area = oneOf(choice.area, [ALL, ...STATS_AREAS], ALL)
  const countries = countriesOf(v.cities.map((c) => c.nation))
    .map((code) => ({ id: code, label: nationNameOf(nationByCode, code) }))
    .sort((a, b) => a.label.localeCompare(b.label))
  const country = oneOf(choice.country, [ALL, ...countries.map((c) => c.id)], ALL)
  const kind = oneOf(choice.kind, [ALL, ...KIND_FILTERS], ALL)
  const rows = sortCities(
    filterCities(v.cities, { area, country, mine: choice.mine === '1' }).filter((c) => {
      const k = kindOf(c.code)
      return kind === ALL || (k !== null && matchesKind(k, kind as KindFilter))
    }),
    sort,
    (c) => portName(c.name),
  )
  const shown = all ? rows : rows.slice(0, FIRST)

  const sum = (pick: (c: StatsCityRow) => number) => v.cities.reduce((n, c) => n + pick(c), 0)
  const income = sum((c) => c.income_1d ?? 0)
  const spending = sum((c) => c.spending_1d ?? 0)
  const byArea: RankRow[] = STATS_AREAS.map((a) => ({
    id: a,
    label: t(areaWord(a)),
    value: v.cities.filter((c) => c.area === a).reduce((n, c) => n + (c.purse ?? 0), 0),
  }))
    .filter((r) => r.value > 0)
    .sort((x, y) => y.value - x.value)
  // the trade block is a SUM: it stops at the last whole period; the cities' money is a level and runs to now (owner, 2026-11-07: no right edge that goes down)
  const flows = world ? wholeRows(world, world.series) : []

  return (
      <FacePage
        data-testid="stats-cities-page"
        sideFirst
        main={
          <>
          <CardRow>
            <SeriesCard
              title={t('stats.citiesHolder')}
              value={world?.holders?.cities ?? 0}
              format={formatDucats}
              series={world?.series ?? []}
              pick={(p) => p.cities}
              tone="accent"
              icon="coin"
              pending={world === null}
              data-testid="stats-chart-city-purses"
            />
            <SeriesCard
              title={t('stats.cityTrade')}
              value={(world?.day?.sold ?? 0) + (world?.day?.bought ?? 0)}
              format={formatDucats}
              series={flows}
              pick={(p) => p.sold + p.bought}
              tone="info"
              icon="scales"
              pending={world === null}
              data-testid="stats-chart-city-trade"
            />
          </CardRow>

          <DeskRows
            icon="people"
            title={t('stats.citiesCount')}
            count={formatInt(rows.length)}
            trailing={
              <FilterBar
                compact
                data-testid="stats-cities-sort"
                sort={{ id: 'sort', label: t('stats.sortLabel'), options: sortOptions, value: sort, onChange: (id) => choose({ sort: id as CitySort }) }}
              />
            }
            controls={
              <FilterBar
                compact
                data-testid="stats-cities-filters"
                picks={[
                  {
                    id: 'area',
                    label: t('stats.area'),
                    options: [{ id: ALL, label: t('stats.area') }, ...STATS_AREAS.map((a) => ({ id: a, label: t(areaWord(a)) }))],
                    value: area,
                    onChange: (id) => choose({ area: id }),
                  },
                  {
                    id: 'kind',
                    label: t('port.kindLabel'),
                    options: [{ id: ALL, label: t('port.kindAll') }, ...KIND_FILTERS.map((k) => ({ id: k, label: t(kindFilterWord(k)) }))],
                    value: kind,
                    onChange: (id) => choose({ kind: id }),
                  },
                  {
                    id: 'country',
                    label: t('stats.country'),
                    options: [{ id: ALL, label: t('stats.allCountries') }, ...countries],
                    value: country,
                    onChange: (id) => choose({ country: id }),
                  },
                ]}
                toggles={[{ id: 'mine', label: t('stats.myCities'), on: choice.mine === '1', onChange: (on) => choose({ mine: on ? '1' : '0' }) }]}
              />
            }
            footer={
              !all && rows.length > FIRST ? (
                <Button variant="secondary" onClick={() => setAll(true)} data-testid="stats-cities-show-all">
                  {t('stats.showAll')}
                </Button>
              ) : undefined
            }
            data-testid="stats-cities"
          >
            {rows.length === 0 && (
              <Empty className="my-1 md:col-span-full" data-testid="stats-no-match">
                {t('stats.noMatch')}
              </Empty>
            )}
            {shown.map((c) => (
              <CityRow key={c.id} c={c} flag={flag(c)} kind={kindOf(c.code) ? t(kindOf(c.code)!.label) : null} sort={sort} />
            ))}
          </DeskRows>
          </>
        }
      side={
        <>
          <Desk icon="coin" title={t('stats.citiesDay')} data-testid="stats-cities-day">
            <StatCell look="stacked" label={t('stats.dayIn')} value={income} format={formatDucatsDelta} tone={deltaTone(income)} />
            <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
              <StatCell look="stacked" label={t('stats.dayOut')} value={-spending} format={formatDucatsDelta} />
              <StatCell look="stacked" label={t('stats.dayTaxes')} value={sum((c) => c.taxes_1d ?? 0)} format={formatDucats} />
              <StatCell look="stacked" label={t('stats.dayTraded')} value={sum((c) => (c.sold_1d ?? 0) + (c.bought_1d ?? 0))} format={formatInt} />
            </div>
          </Desk>
          <Desk icon="regions" title={t('stats.moneySits')} data-testid="stats-cities-fold">
            <RankBars rules={false} rows={byArea} format={formatDucats} empty={t('stats.noFigures')} />
          </Desk>
        </>
      }
      />
  )
}

/** A CITY'S ROW: her flag, her whole name, her purse, her day; pressed, her paper unfolds under it (CityDetail.tsx). */
function CityRow({ c, flag, kind, sort }: { c: StatsCityRow; flag: ReactNode; kind: string | null; sort: CitySort }) {
  const t = useT()
  const paper = usePaper(`city:${c.id}`)
  return (
    <Fragment>
      <Row
        mark={flag}
        label={
          <span data-testid="stats-city-name" data-area={c.area ?? ''} data-purse={c.purse ?? 0}>
            {portName(c.name)}
          </span>
        }
        value={<Figure value={formatDucats(c.purse ?? 0)} />}
        chevron
        folds={paper.open}
        wholeName
        onClick={paper.toggle}
        data-testid="stats-city-open"
      >
        <FactsLine>
          {kind !== null && <span data-testid="stats-city-kind">{kind}</span>}
          <span>{t('stats.inFigure', { amount: formatDucatsDelta(c.income_1d ?? 0) })}</span>
          <span>{t('stats.outFigure', { amount: formatDucatsDelta(-(c.spending_1d ?? 0)) })}</span>
          <span>{t('stats.taxesFigure', { amount: formatDucats(c.taxes_1d ?? 0) })}</span>
          {sort === 'traded' && <span>{t('stats.tradedFigure', { n: formatInt((c.sold_1d ?? 0) + (c.bought_1d ?? 0)) })}</span>}
          {sort === 'invested' && <span>{t('stats.investedFigure', { amount: formatDucats(c.invested ?? 0) })}</span>}
          {sort === 'stock' && c.stock != null && <span>{t('stats.stockFigure', { n: formatInt(c.stock) })}</span>}
        </FactsLine>
      </Row>
      {paper.open && <CityPaper city={c} flag={flag} kind={kind} onClose={paper.close} />}
    </Fragment>
  )
}
