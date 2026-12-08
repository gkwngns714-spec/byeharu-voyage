import { useMemo, useState } from 'react'
import {
  Button,
  Card,
  CardMark,
  CardRow,
  Empty,
  FactsLine,
  FilterBar,
  SortChips,
  Figure,
  GoodKind,
  Icon,
  ListPanel,
  Note,
  PageSplit,
  RankBars,
  Row,
  Segmented,
  Skeleton,
  Sparkline,
  StatCell,
  StockGauge,
  categoryLabel,
  goodIcon,
  ALL,
  deltaTone,
  goodClassRow,
  oneOf,
  rarityLabel,
  RARITY_TIERS,
  useFilterChoice,
} from '../../components/ui'
import { formatDucats, formatInt, formatPctChange, formatPriceFigure } from '../../lib/format'
import { useLocale, useT } from '../../lib/i18n'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { tabHref, tabWord } from '../../app/navTabs'
import { worldStatsMarkets, type StatsGood, type StatsMarkets } from '../../lib/rpc'
import { useWorld } from '../../live/worldStore'
import { GoodTray } from './GoodTray'
import { SeriesCard } from './WorldSeries'
import { useWorldSeries } from './useWorldSeries'
import { goodName, movePct, wholeRows } from './statsFaces'
import { useLiveRead } from '../../live/liveRead'

// ROW 2026-11-05 (*"same for markets, a general graph would be nice"*): MAIN opens on two chart cards, as Merchants' do — the money
// sold to the cities and bought from them, across every city and every good, over the shared span (WorldSeries.tsx) — over the list.
//
// MARKETS — every good as a stock-market table, ALL ON THE FACE (owner, 2026-11-01, row 260), in cards (2026-11-02, row 267:
// *"it looks so wrong … too packed"*). The face is MAIN | SIDE (screenLayout.ts "THE PAGE"): MAIN is ONE list card — the goods,
// with the filters (kind · rarity · sort) in its own header, in as many columns as the main holds (1 on a phone, 2 from 768 and
// in the 840 px of main at 1,440); the SIDE is the tray's column, the day's figures and the movers — the window that sets them
// (1 h · 1 day · 7 days, a segmented choice and not a drop-down), the day's four figures, then three cards of three goods: up,
// down and most traded. On a phone the side comes first (what the list is read with), as P1 had it. A press on a good opens
// its tray (GoodTray.tsx: its figures and its price chart); the row still carries its price, its move, what sold and bought, its stock.

const SORTS = ['movers', 'rose', 'fell', 'traded', 'price', 'class', 'name'] as const
type Window = '1h' | '1d' | '7d'
const FIRST = 60

interface GoodRank {
  g: StatsGood
  move: number | null
  traded: number
}

export function MarketsFace() {
  const t = useT()
  const read = useLiveRead<StatsMarkets>('stats:markets', () => worldStatsMarkets(), '', true)
  const v = read.view
  const world = useWorldSeries()
  const [choice, choose] = useFilterChoice('stats.markets', { kind: ALL, rarity: ALL, sort: 'movers' })
  const goodByCode = useWorld((s) => s.goodByCode)
  const [win, setWin] = useState<Window>('1d')
  // A GOOD ASKED FOR BY A LINK (`/stats?face=markets&good=<code>`: the search's "Prices", owner row 406 Leg 6): its tray opens over the
  // face, whatever the list's filters show; closed, the field is taken off the address.
  const [params, setParams] = useSearchParams()
  const askedCode = params.get('good')
  const [all, setAll] = useState(false)
  const sort = oneOf(choice.sort, SORTS, 'movers')
  const kinds = useMemo(() => [...new Set((v?.goods ?? []).map((g) => g.category))].sort(), [v])
  const kind = oneOf(choice.kind, [ALL, ...kinds], ALL)
  const rarity = oneOf(choice.rarity, [ALL, ...RARITY_TIERS], ALL)

  const rows = useMemo<GoodRank[]>(() => {
    if (!v) return []
    const before = (g: StatsGood) => (win === '1h' ? g.mid_1h : win === '1d' ? g.mid_1d : g.mid_7d)
    const list = v.goods
      .filter((g) => (kind === ALL || g.category === kind) && (rarity === ALL || goodByCode[g.code]?.rarity === rarity))
      .map((g) => ({ g, move: movePct(g.mid, before(g)), traded: g.sold_1d + g.bought_1d }))
    const byName = (a: GoodRank, b: GoodRank) => a.g.name.localeCompare(b.g.name)
    // THE PREMIUM CLASS (0294) is the catalogue's served number, read by code; a good it has none for sorts last
    const classOf = (r: GoodRank) => goodByCode[r.g.code]?.class ?? 0
    if (sort === 'name') return list.sort(byName)
    if (sort === 'class') return list.sort((a, b) => classOf(b) - classOf(a) || (b.g.mid ?? -1) - (a.g.mid ?? -1) || byName(a, b))
    if (sort === 'traded') return list.sort((a, b) => b.traded - a.traded || byName(a, b))
    if (sort === 'price') return list.sort((a, b) => (b.g.mid ?? -1) - (a.g.mid ?? -1) || byName(a, b))
    if (sort === 'rose') return list.sort((a, b) => (b.move ?? -Infinity) - (a.move ?? -Infinity) || byName(a, b))
    if (sort === 'fell') return list.sort((a, b) => (a.move ?? Infinity) - (b.move ?? Infinity) || byName(a, b))
    return list.sort((a, b) => Math.abs(b.move ?? -1) - Math.abs(a.move ?? -1) || byName(a, b))
  }, [v, sort, win, kind, rarity, goodByCode])

  if (read.loading && !v) return <Skeleton className="h-64 w-full" data-testid="stats-waiting" />
  if (!v) return <Note tone="danger">{t('stats.marketsFailed')}</Note>
  if (v.goods.length === 0) return <Empty data-testid="stats-empty">{t('stats.noFigures')}</Empty>

  const moved = rows.filter((r) => r.move !== null)
  const risers = moved.filter((r) => (r.move ?? 0) > 0).sort((a, b) => (b.move ?? 0) - (a.move ?? 0)).slice(0, 3)
  const fallers = moved.filter((r) => (r.move ?? 0) < 0).sort((a, b) => (a.move ?? 0) - (b.move ?? 0)).slice(0, 3)
  const traded = rows.filter((r) => r.traded > 0).sort((a, b) => b.traded - a.traded).slice(0, 3)
  const shown = all ? rows : rows.slice(0, FIRST)
  const unitsTraded = rows.reduce((n, r) => n + r.traded, 0)
  // the two cards are SUMS: they stop at the last whole period (owner, 2026-11-07: no right edge that goes down)
  const flows = world ? wholeRows(world, world.series) : []

  const asked = askedCode === null ? undefined : v.goods.find((g) => g.code === askedCode)
  const closeAsked = () => {
    const next = new URLSearchParams(params)
    next.delete('good')
    setParams(next, { replace: true })
  }

  return (
    <>
    {asked && (
      <GoodTray
        g={asked}
        move={movePct(asked.mid, win === '1h' ? asked.mid_1h : win === '1d' ? asked.mid_1d : asked.mid_7d)}
        goodClass={goodByCode[asked.code]?.class}
        onClose={closeAsked}
      />
    )}
    <PageSplit
      data-testid="stats-markets"
      sideFirst
      main={
        <>
          <CardRow>
            <SeriesCard
              title={t('stats.soldCities')}
              value={world?.day?.sold ?? 0}
              format={formatDucats}
              series={flows}
              pick={(p) => p.sold}
              tone="info"
              data-testid="stats-chart-market-sold"
            />
            <SeriesCard
              title={t('stats.boughtCities')}
              value={world?.day?.bought ?? 0}
              format={formatDucats}
              series={flows}
              pick={(p) => p.bought}
              tone="accent"
              data-testid="stats-chart-market-bought"
            />
          </CardRow>

          <ListPanel
            look="card"
            columns="fit"
            title={t('stats.everyGood')}
            count={formatInt(rows.length)}
            controls={
              <>
                {/* THE SORT IS CHIPS (owner row 406, Leg 6): the order in sight, one press, wrapped; kept with the filters ('stats.markets') */}
                <SortChips
                  className="w-full"
                  data-testid="stats-markets-sort"
                  label={t('stats.sortLabel')}
                  options={SORTS.map((id) => ({
                    id,
                    label: t(
                      id === 'movers' ? 'stats.movers' : id === 'rose' ? 'stats.roseMost' : id === 'fell' ? 'stats.fellMost' : id === 'traded' ? 'stats.mostTraded' : id === 'price' ? 'stats.dearest' : id === 'class' ? 'stats.topClass' : 'stats.name',
                    ),
                  }))}
                  value={sort}
                  onChange={(id) => choose({ sort: id })}
                />
              <FilterBar
                compact
                data-testid="stats-markets-filters"
                picks={[
                  {
                    id: 'kind',
                    label: t('stats.kind'),
                    options: [{ id: ALL, label: t('stats.allKinds') }, ...kinds.map((k) => ({ id: k, label: categoryLabel(k) }))],
                    value: kind,
                    onChange: (id) => choose({ kind: id }),
                  },
                  {
                    id: 'rarity',
                    label: t('stats.rarity'),
                    options: [{ id: ALL, label: t('stats.anyRarity') }, ...RARITY_TIERS.map((r) => ({ id: r, label: rarityLabel(r) }))],
                    value: rarity,
                    onChange: (id) => choose({ rarity: id }),
                  },
                ]}
              />
              </>
            }
            footer={
              !all && rows.length > FIRST ? (
                <Button variant="secondary" onClick={() => setAll(true)} data-testid="stats-show-all">
                  {t('stats.showAll')}
                </Button>
              ) : undefined
            }
            data-testid="stats-goods"
          >
            {rows.length === 0 && (
              <Empty className="my-1 md:col-span-full" data-testid="stats-no-match">
                {t('stats.noMatch')}
              </Empty>
            )}
            {shown.map((r) => (
              <GoodRow key={r.g.code} g={r.g} move={r.move} goodClass={goodByCode[r.g.code]?.class} />
            ))}
          </ListPanel>
        </>
      }
      side={
        <>
          <Card
            title={t('stats.dayMarket')}
            // THE WINDOW IS THE DAY'S: it sets the rose and fell counts, the movers and every row's move, so it stands on the
            // heading of the figures it sets, not among the list's filters. Three choices: a segmented control, never a drop-down.
            aside={
              <div data-testid="stats-markets-window">
                <Segmented
                  segments={[
                    { id: '1h', label: t('stats.h1') },
                    { id: '1d', label: t('stats.d1') },
                    { id: '7d', label: t('stats.d7') },
                  ]}
                  value={win}
                  onChange={setWin}
                  label={t('stats.windowLabel')}
                  columns={3}
                />
              </div>
            }
            data-testid="stats-markets-day"
          >
            <div className="grid grid-cols-2 gap-x-4 gap-y-5">
              <StatCell look="stacked" label={t('stats.goodsTraded')} value={rows.filter((r) => r.traded > 0).length} format={formatInt} />
              <StatCell look="stacked" label={t('stats.unitsTraded')} value={unitsTraded} format={formatInt} />
              <StatCell look="stacked" label={t('stats.rose')} value={moved.filter((r) => (r.move ?? 0) > 0).length} format={formatInt} tone="success" />
              <StatCell look="stacked" label={t('stats.fell')} value={moved.filter((r) => (r.move ?? 0) < 0).length} format={formatInt} tone="danger" />
            </div>
          </Card>
          <Board
            title={t('stats.risers')}
            testid="stats-risers"
            empty={t('stats.nothingRose')}
            rows={risers.map((r) => ({ id: r.g.code, g: r.g, value: r.move ?? 0, text: formatPctChange(r.move ?? 0), tone: 'success' as const }))}
          />
          <Board
            title={t('stats.fallers')}
            testid="stats-fallers"
            empty={t('stats.nothingFell')}
            rows={fallers.map((r) => ({ id: r.g.code, g: r.g, value: r.move ?? 0, text: formatPctChange(r.move ?? 0), tone: 'danger' as const }))}
          />
          <Board
            title={t('stats.mostTraded24')}
            testid="stats-most-traded"
            empty={t('stats.nothingTraded')}
            rows={traded.map((r) => ({ id: r.g.code, g: r.g, value: r.traded, text: formatInt(r.traded), tone: 'neutral' as const }))}
          />
          <LanesDoor />
        </>
      }
    />
    </>
  )
}

/** THE WORLD'S LANES, ONE ROW (roadmap X3, 2026-11-23): the Routes tab left the Menu, and its board of every lane sailed stands
 *  behind this door (`/lanes`). A real anchor whose plain click routes in place; its word is the tab table's (`tabWord`). */
function LanesDoor() {
  const locale = useLocale()
  const navigate = useNavigate()
  return (
    <Card compact data-testid="stats-lanes">
      <Row
        mark={<CardMark icon="route" />}
        label={tabWord(locale, '/lanes')}
        chevron
        hairline={false}
        href={tabHref('/lanes')}
        onClick={(e) => {
          e.preventDefault()
          navigate('/lanes')
        }}
        data-testid="stats-lanes-row"
      />
    </Card>
  )
}

interface BoardRow {
  id: string
  g: StatsGood
  /** The figure the bar is measured by (a move in points, or a count). */
  value: number
  text: string
  tone: 'success' | 'danger' | 'neutral'
}

/** A MOVERS CARD (2026-11-23, the visual overhaul's slice 8: a figure is a mark, a figure and a bar): three goods, each its own drawn
 *  mark and its whole name, its move or its count at the right, and a bar against the card's biggest (`RankBars`, one recipe). A good's
 *  name wraps rather than being cut, so a long one is read whole. */
function Board({ title, rows, empty, testid }: { title: string; rows: readonly BoardRow[]; empty: string; testid: string }) {
  return (
    <Card title={title} data-testid={testid}>
      {rows.length === 0 ? (
        <span className="block text-t-label text-ink-muted">{empty}</span>
      ) : (
        <RankBars
          rules={false}
          format={formatInt}
          rows={rows.map((r) => ({
            id: r.id,
            label: (
              <span className="flex min-w-0 items-center gap-2">
                <Icon name={goodIcon(r.g.code, r.g.category)} size={18} className="shrink-0 text-ink-muted" aria-hidden="true" />
                <span className="min-w-0 break-words">{goodName(r.g)}</span>
              </span>
            ),
            value: r.value,
            text: r.text,
            tone: r.tone,
          }))}
        />
      )}
    </Card>
  )
}

function GoodRow({ g, move, goodClass }: { g: StatsGood; move: number | null; goodClass: number | undefined }) {
  const t = useT()
  const tone = move === null || move === 0 ? 'even' : move > 0 ? 'dear' : 'cheap'
  const [open, setOpen] = useState(false)
  return (
    <>
    <Row
      onClick={() => setOpen(true)}
      {...goodClassRow(goodClass)}
      label={
        <span className="flex min-w-0 items-center gap-2">
          <span className="min-w-0 break-words text-ink">{goodName(g)}</span>
          <span className="shrink-0 text-t-caption text-ink-faint">{categoryLabel(g.category)}</span>
          <GoodKind compact goodClass={goodClass} className="shrink-0" />
        </span>
      }
      // THE FIGURES FOLLOW THEIR NAME (owner, 2026-11-01, row 260: label and figure close): the line, the price and
      // the move stand 12 px behind the good, not in fixed columns at the row's edge — the alignment law now reads
      // a value's distance from its own label, so these are not `Col`s. A price or a move the server does not have
      // is not drawn (the absence is an absence, never a dash where a figure is owed — consistency law 5): a good no
      // city sells has no price, a record younger than the window has no move.
      value={
        <span className="flex items-center gap-3">
          {/* THE LINE WANTS ROOM: it stands only where the row is at least 24 rem wide. The ROW's width decides (each row of a
              card list is its own query container), not the window's. */}
          <span className="hidden @[24rem]:block">
            <Sparkline values={g.spark} tone={tone} width={48} height={18} label={t('stats.readings', { name: goodName(g), n: g.spark.length })} />
          </span>
          {g.mid !== null && <Figure value={formatPriceFigure(g.mid)} />}
          {move !== null && <Figure value={formatPctChange(move)} tone={deltaTone(move)} />}
        </span>
      }
      hairline={false}
      data-testid="stats-good"
    >
      <FactsLine>
        <span>{t('stats.sold', { n: formatInt(g.sold_1d) })}</span>
        <span>{t('stats.bought', { n: formatInt(g.bought_1d) })}</span>
        {g.markets > 0 && <StockGauge stock={g.stock} target={g.stock_target} label={t('stats.everyMarket', { name: goodName(g) })} className="shrink-0 @max-[24rem]:basis-full" />}
        {g.markets === 0 && <span>{t('stats.noCitySells')}</span>}
      </FactsLine>
    </Row>
    {open && <GoodTray g={g} move={move} goodClass={goodClass} onClose={() => setOpen(false)} />}
    </>
  )
}
