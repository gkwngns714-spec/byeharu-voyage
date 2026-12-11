import { useCallback, useEffect, useMemo, useState } from 'react'
import { SmallChart, type PathStop } from '../../../chart'
import { Button, Chip, DetailPage, Field, FigurePair, KEEP_WORDS_CLASS, Note, SHEET_COLUMN_CLASS } from '../../../components/ui'
import { fleetCargoByCode } from '../../../domain/fleet'
import { NO_DEAL, planFigures, repeatJob, stopLines, type KnownPrice, type StopDeal } from '../../../domain/route'
import { formatInt, formatRealShort, formatVoyageDays, voyageDaysToRealMs } from '../../../lib/format'
import { properName, useT } from '../../../lib/i18n'
import type { FleetView, PortPriceRow } from '../../../lib/rpc'
import { LegLines, type LegLine } from '../../../live/LegLines'
import { setFleetJob } from '../../../live/useAwayReport'
import { useCompanyFog } from '../../../live/useChartFog'
import { useHqPorts } from '../../../live/useHqPorts'
import { useMapSquares } from '../../../live/useMapSquares'
import { usePortPrices, useWeek, useWeekPlans } from '../../../live/useWeek'
import { portNameOf, useWorld } from '../../../live/worldStore'
import { confirmWord, shutWord } from '../../../live/route/routeWords'
import { useRouteBuilder } from '../../../live/route/useRouteBuilder'
import { signed } from '../board/rateLines'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// PLAN HER WEEK, IN PLACE (owner row 411: "그 자리에, 너가 순수 눌러보고 어떤 루트를 어떻게 짜는지"; docs/design/week-route-2026-12-08/PLAN.md §3)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
//   1  the small chart, her fleet at "Now"         a city pressed is the next stop (the ROUTE BUILDER, useRouteBuilder: the server judges
//                                                  each leg, world.route_legs); Confirm keeps it, Undo drops it
//   2  at each kept stop: Sell / Buy               the goods there at the price SHE KNOWS (world.port_prices, 0572: live in her light,
//                                                  else as her fleets last saw them, with the age); a good with no price says so
//   3  the running figures                         time, hold, cost and planned profit: HER plan's arithmetic (domain/route planFigures)
//   4  Sail                                        the whole trip, all or none: the builder's Final with each stop's lines (cmd.issue_lines)
//      Repeat                                      a plan of one good bought at one stop and sold at a later one becomes her fleet's job
//                                                  (0481 `fixed`): she runs it again until she changes it
// NOTHING IS SUGGESTED. No best, no rank, no comparison with another route: the figures are only what she chose.

/** One stop's prices she knows, by good code; null until they land (or none known). */
type Known = Readonly<Record<string, KnownPrice>>

function knownOf(rows: readonly PortPriceRow[] | undefined): Known | null {
  if (!rows) return null
  const out: Record<string, KnownPrice> = {}
  for (const r of rows) out[r.good] = { buy: r.buy, sell: r.sell }
  return out
}

/** One stop (0: where she lies now): its city, and what she sells and buys there, at the prices she knows. */
function StopRow({
  n,
  code,
  days,
  deal,
  holds,
  onDeal,
  onPrices,
}: {
  n: number
  code: string
  days: string | null
  deal: StopDeal
  /** The goods she will carry into this stop (aboard now, or bought at an earlier stop). */
  holds: readonly string[]
  onDeal: (d: StopDeal) => void
  onPrices: (k: Known | null) => void
}) {
  const t = useT()
  const portByCode = useWorld((s) => s.portByCode)
  const goodByCode = useWorld((s) => s.goodByCode)
  const port = portByCode[code] ?? null
  const read = usePortPrices(port?.id ?? null)
  const rows = read && read.on ? read.rows : undefined
  const known = useMemo(() => knownOf(rows), [rows])
  useEffect(() => onPrices(known), [known, onPrices])
  const age = (r: PortPriceRow) => (r.live ? t('week.now') : t('week.seen', { age: formatRealShort(r.age_s * 1000) }))
  const name = (g: string) => properName('good', g, goodByCode[g]?.name ?? g)
  const sells = holds.map((g) => ({ g, row: rows?.find((r) => r.good === g) ?? null }))
  const buys = (rows ?? []).filter((r) => r.buy !== null)
  return (
    <li className="flex flex-col gap-2 border-t border-hairline pt-3" data-testid="week-stop" data-port={code}>
      <p className="text-t-body font-semibold text-ink">
        {n === 0 ? t('week.now') : n} · {portNameOf(portByCode, code)}
        {days && <span className="ml-2 text-t-caption font-normal text-ink-muted">{days}</span>}
      </p>
      {sells.length > 0 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label={t('week.sell')} data-testid="week-stop-sell">
          {sells.map(({ g, row }) => (
            <Chip
              key={g}
              on={deal.sell.includes(g)}
              onClick={() => onDeal({ ...deal, sell: deal.sell.includes(g) ? deal.sell.filter((x) => x !== g) : [...deal.sell, g] })}
              data-testid={`week-sell-${g}`}
            >
              {t('week.sell')} {name(g)} · {row?.sell != null ? `${formatInt(row.sell)} · ${age(row)}` : t('week.noPrice')}
            </Chip>
          ))}
        </div>
      )}
      {read && !read.on ? null : rows === undefined ? (
        <p className="text-t-caption text-ink-faint">…</p>
      ) : buys.length === 0 ? (
        <p className="text-t-caption text-ink-faint">{t('week.noPrice')}</p>
      ) : (
        <ul className="flex flex-col gap-1" aria-label={t('week.buy')} data-testid="week-stop-buy">
          {buys.map((r) => (
            <li key={r.good} className="flex items-center gap-2 text-t-body">
              <span className="min-w-0 flex-1">
                {name(r.good)}
                <span className="ml-2 text-t-caption text-ink-muted">
                  {t('week.buy')} {formatInt(r.buy ?? 0)} · {age(r)}
                </span>
              </span>
              {/* the units: the one field (components/ui Field, as the contract page's figures), not a hand-drawn box */}
              <Field
                icon={null}
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                aria-label={`${t('week.units')} ${name(r.good)}`}
                className="w-20 shrink-0 tabular-nums"
                value={deal.buy[r.good] ?? ''}
                placeholder="0"
                data-testid={`week-buy-${r.good}`}
                onChange={(e) => {
                  const v = Math.max(0, Math.floor(Number(e.target.value) || 0))
                  const buy = { ...deal.buy }
                  if (v > 0) buy[r.good] = v
                  else delete buy[r.good]
                  onDeal({ ...deal, buy })
                }}
              />
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}

export function WeekPlan({ fleetId, onClose }: { fleetId: string; onClose: () => void }) {
  const t = useT()
  const fleet = useWorld((s) => s.fleets.find((f) => f.id === fleetId) ?? null)
  return (
    <DetailPage title={t('week.title')} word={fleet?.name} onClose={onClose} data-testid="hq-sheet-route">
      <div className={SHEET_COLUMN_CLASS} data-testid="week-plan">
        {fleet ? <WeekPlanBody fleet={fleet} onClose={onClose} /> : <Note tone="neutral">{t('week.noFleet')}</Note>}
      </div>
    </DetailPage>
  )
}

function WeekPlanBody({ fleet, onClose }: { fleet: FleetView; onClose: () => void }) {
  const t = useT()
  const ports = useWorld((s) => s.snapshot?.ports)
  const { squares } = useMapSquares()
  const portByCode = useWorld((s) => s.portByCode)
  const goodByCode = useWorld((s) => s.goodByCode)
  const hqPorts = useHqPorts()
  const fog = useCompanyFog()
  const week = useWeek()
  const save = useWeekPlans((s) => s.save)
  const route = useRouteBuilder(fleet)
  const kept = route.kept
  // HER STOPS: where she lies now (docked: what she buys and sells there runs before the first SAIL), then every kept stop
  const here = fleet.status === 'DOCKED' ? route.start : null
  const stops = useMemo(() => (here ? [here, ...kept] : [...kept]), [here, kept])
  const lead = here ? 1 : 0
  const [deals, setDeals] = useState<StopDeal[]>([])
  const [prices, setPrices] = useState<(Known | null)[]>([])
  const [repeating, setRepeating] = useState(false)
  // a stop Undo took away takes its deal with it
  const setDeal = (i: number, d: StopDeal) =>
    setDeals((all) => {
      const next = stops.map((_, k) => all[k] ?? NO_DEAL)
      next[i] = d
      return next
    })
  const onPrices = useCallback(
    (i: number, k: Known | null) =>
      setPrices((all) => {
        if (all[i] === k) return all
        const next = [...all]
        next[i] = k
        return next
      }),
    [],
  )
  const stopDeals = useMemo(() => stops.map((_, i) => deals[i] ?? NO_DEAL), [stops, deals])

  const aboardUnits = useMemo(() => fleetCargoByCode(fleet), [fleet])
  const aboard = useMemo(() => {
    const out: Record<string, { units: number; paid: number | null }> = {}
    for (const [g, n] of Object.entries(aboardUnits)) if (n > 0) out[g] = { units: n, paid: fleet.cargo_basis[g] ?? null }
    return out
  }, [aboardUnits, fleet.cargo_basis])
  const bulk = useCallback((g: string) => goodByCode[g]?.bulk ?? 1, [goodByCode])
  const figures = useMemo(() => planFigures(stopDeals, prices.slice(0, stops.length), aboard, bulk), [stopDeals, prices, stops.length, aboard, bulk])
  const capacity = Math.round((fleet.free_hold + Object.entries(aboard).reduce((n, [g, a]) => n + a.units * bulk(g), 0)) * 10) / 10
  const keptDays = (route.served ?? []).slice(0, kept.length).reduce((n, l) => n + (l.days ?? 0), 0)
  // the goods she carries into each stop: aboard now, and every good bought at an earlier stop
  const holdsAt = stops.map((_, i) => {
    const g = new Set(Object.keys(aboard))
    stopDeals.slice(0, i).forEach((d) => Object.keys(d.buy).forEach((x) => g.add(x)))
    return [...g].sort()
  })
  const job = kept.length > 0 ? repeatJob(stops, stopDeals) : null

  const name = useCallback((code: string) => portNameOf(portByCode, code), [portByCode])
  const fleets = useMemo(() => [fleet], [fleet])
  const courses = useMemo(() => route.legs.map((l) => l.path.map(([lat, lon]) => ({ lat, lon }))), [route.legs])
  const nowWord = t('week.now')
  const marks = useMemo<PathStop[]>(() => {
    const out: PathStop[] = []
    const first = route.legs[0]?.path[0]
    if (first) out.push({ at: { lat: first[0], lon: first[1] }, n: 0, days: null, label: nowWord })
    route.legs.forEach((leg, i) => {
      const end = leg.path[leg.path.length - 1]
      if (end) out.push({ at: { lat: end[0], lon: end[1] }, n: i + 1, days: null })
    })
    return out
  }, [route.legs, nowWord])
  const lines: LegLine[] = route.legs.map((leg, i) => {
    const s = route.served?.[i] ?? null
    return {
      from: leg.from ?? (i === 0 ? route.start : null),
      to: leg.to,
      days: s?.days != null ? formatVoyageDays(s.days) : null,
      tag: s?.shut ? shutWord(t, s) : null,
      pending: i >= kept.length,
    }
  })
  const record = () =>
    save({ fleet: fleet.id, week: week?.week ?? new Date().toISOString(), at: new Date().toISOString(), stops: [...stops], planned: figures.planned })
  const sail = async () => {
    const lines = stopLines(stopDeals)
    if (await route.final(lines.slice(lead), lead ? lines[0] : [])) {
      record()
      onClose()
    }
  }
  const repeat = async () => {
    if (!job) return
    setRepeating(true)
    const ok = await setFleetJob(fleet.id, 'fixed', job, fleet.id, { changed: true })
    setRepeating(false)
    if (ok) {
      record()
      onClose()
    }
  }

  if (!ports) return null
  return (
    <>
      <div data-testid="week-map" data-legs={courses.length}>
        <SmallChart
          ports={ports}
          hqs={hqPorts}
          fleets={fleets}
          considering={kept}
          highlight={route.next}
          legs={courses}
          stops={marks}
          fog={fog}
          squares={squares}
          onPort={route.tap}
          ariaLabel={t('week.title')}
          className="h-64 w-full sm:h-80"
        />
      </div>
      {lines.length > 0 ? (
        <LegLines legs={lines} name={name} testId="week-legs" itemTestId="week-leg" className="flex flex-col" />
      ) : (
        <p className="text-t-caption text-ink-faint">{t('week.tap')}</p>
      )}
      <div className="flex gap-2 *:flex-1">
        <Button size="sm" onClick={route.undo} disabled={kept.length === 0 && route.next === null} data-testid="week-undo">
          {t('map.routeUndo')}
        </Button>
        <Button
          size="sm"
          onClick={route.confirm}
          disabled={route.hold.kind !== 'open' && route.hold.kind !== 'via'}
          data-testid="week-confirm"
          data-reason={route.hold.kind}
        >
          {confirmWord(t, route.hold)}
        </Button>
      </div>
      {stops.length > 0 && (
        <ol className="flex flex-col gap-3" data-testid="week-stops">
          {stops.map((code, i) => {
            const leg = i >= lead ? (route.served?.[i - lead] ?? null) : null
            return (
              <StopRow
                key={`${i}:${code}`}
                n={i + 1 - lead}
                code={code}
                days={leg?.days != null ? formatVoyageDays(leg.days) : null}
                deal={stopDeals[i]}
                holds={holdsAt[i]}
                onDeal={(d) => setDeal(i, d)}
                onPrices={(k) => onPrices(i, k)}
              />
            )
          })}
        </ol>
      )}
      <div className="flex flex-wrap gap-x-6 gap-y-2 border-t border-hairline pt-3" data-testid="week-figures" data-planned={figures.planned} data-cost={figures.cost}>
        <FigurePair label={t('week.time')} value={formatRealShort(voyageDaysToRealMs(keptDays))} size="figure" />
        <FigurePair label={t('week.hold')} value={`${formatInt(figures.tuns)} / ${formatInt(capacity)}`} size="figure" tone={figures.tuns > capacity ? 'danger' : undefined} />
        <FigurePair label={t('week.cost')} value={formatInt(figures.cost)} size="figure" />
        <FigurePair label={t('week.planned')} value={signed(figures.planned)} size="figure" tone={figures.planned > 0 ? 'success' : undefined} />
      </div>
      {figures.unknown > 0 && <p className="text-t-caption text-ink-muted">{t('week.unknown', { n: figures.unknown })}</p>}
      {route.refusal && (
        <p className={`${KEEP_WORDS_CLASS} text-t-body text-warning`} role="status" data-testid="week-refusal">
          {route.refusal}
        </p>
      )}
      <div className="flex gap-2 *:flex-1">
        <Button
          variant="primary"
          onClick={() => void sail()}
          disabled={kept.length === 0 || route.blocked || route.served === null}
          busy={route.sending}
          data-testid="week-sail"
          data-confirm=""
        >
          {t('week.sail')}
        </Button>
        <Button onClick={() => void repeat()} disabled={!job || route.blocked} busy={repeating} data-testid="week-repeat">
          {t('week.repeat')}
        </Button>
      </div>
    </>
  )
}
