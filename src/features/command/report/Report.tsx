import { Fragment, useCallback, useEffect, useState } from 'react'
import { Button, DeskBlock, Empty, GroupHeading, Note, Skeleton } from '../../../components/ui'
import { useShellState } from '../../../app/shellState'
import { formatClock, formatDate, formatDucats, formatDucatsDelta, formatInt, formatRelative, formatUnitPrice } from '../../../lib/format'
import { translateMaybe, useLocale, useT } from '../../../lib/i18n'
import { worldReportLog, type Refusal, type ReportLog, type ReportLogMoney, type ReportLogStop, type ReportLogTrade } from '../../../lib/rpc'
import { moneyKindWord } from '../../../live/moneyWords'
import { goodWordOf, portNameOf, useWorld } from '../../../live/worldStore'
import type { DeskLayout } from '../DeskFrame'

// REPORT — THE VOYAGE LOG (0561; owner row 405, 2026-12-07: *"also for report, i don't want statistics, save it for statistics. I want
// report - like a log, where it went, when it arrived, what bought, what sold in bundle."*).
//
// ONE ENTRY A STOP, NEWEST FIRST, UNDER ITS DAY: the fleet, the harbour, when she arrived (her own clock, and how long ago), and bundled
// beneath it everything done there: what was sold (units, price each, total, profit), what was bought (units, price each, total), the
// other money of the stop in one line (tax, port fee, wages, supplies, repairs, ...), and what the sea did on the way in one line.
//
// ONE READ: world.report_log(before, limit). The server names every stop and bundles its rows by the ledger's own points; nothing here
// adds up, sorts or decides which row is whose. The day headings and the clock are the viewer's spelling of the served instants.
//
// NOTHING MOVES BY ITSELF: the log is asked once when the Report opens. Older and Newer swap the page in place (the list never grows
// under a press) and stand at the list's head, where they do not move. A new arrival is in the log the next time it opens.
//
// THE STATISTICS THIS FACE SHOWED (profit by section, by place, by day) are Stats > Me's "My money" card (features/stats/MyMoney.tsx).

/** How many stops a page holds: the read's own default. */
const PAGE = 50

/** A sea day's kind as one short word (`desk.sea_<KIND>`); a kind with no word is said as the server names it, in plain letters. */
function seaWord(locale: ReturnType<typeof useLocale>, kind: string): string {
  return translateMaybe(locale, 'desk', `sea_${kind}`) ?? kind.charAt(0) + kind.slice(1).toLowerCase().replace(/_/g, ' ')
}

export function Report({ layout }: { layout: DeskLayout }) {
  const t = useT()
  const locale = useLocale()
  const { nowMs } = useShellState()
  const portByCode = useWorld((s) => s.portByCode)

  const [pages, setPages] = useState<ReportLog[]>([])
  const [at, setAt] = useState(0)
  const [asking, setAsking] = useState(true)
  const [refused, setRefused] = useState<Refusal | null>(null)

  /** A page's answer, taken one way (the first when the Report opens, the one before on Older). */
  const taken = useCallback((r: Awaited<ReturnType<typeof worldReportLog>>) => {
    setAsking(false)
    setRefused(r.ok ? null : r.refusal)
    return r.ok ? r.value : null
  }, [])

  useEffect(() => {
    let live = true
    void worldReportLog(null, PAGE).then((r) => {
      if (!live) return
      const first = taken(r)
      if (first) setPages([first])
    })
    return () => {
      live = false
    }
  }, [taken])

  const page = pages[at] ?? null
  const hasOlder = page !== null && page.next_before !== null
  const hasNewer = at > 0
  const older = async () => {
    if (!page || asking || page.next_before === null) return
    if (pages[at + 1]) return setAt(at + 1)
    setAsking(true)
    const next = taken(await worldReportLog(page.next_before, PAGE))
    if (next) {
      setPages([...pages.slice(0, at + 1), next])
      setAt(at + 1)
    }
  }
  const newer = () => {
    if (!asking && at > 0) setAt(at - 1)
  }

  if (page === null) {
    return layout({
      testid: 'desk-report',
      list: refused ? (
        <Note tone="danger" code={refused.code} figures={refused.figures}>
          {t('desk.logFailed')}
        </Note>
      ) : (
        <>
          <Skeleton className="h-6 w-40" />
          <Skeleton className="mt-3 h-[120px] w-full" />
          <Skeleton className="mt-3 h-[120px] w-full" />
        </>
      ),
      main: null,
    })
  }

  // A PLACE BY ITS NAME IN HER LANGUAGE: the store's named port by its served code (portNameOf), else the served name.
  const place = (p: { code: string; name: string } | null) => (p === null ? t('desk.logOpenSea') : portByCode[p.code] ? portNameOf(portByCode, p.code) : p.name)
  const dayOf = (iso: string) => {
    const ms = Date.parse(iso)
    return Number.isFinite(ms) ? formatDate(ms, { year: 'numeric', month: 'short', day: 'numeric' }) : ''
  }

  const trade = (side: 'BUY' | 'SELL', l: ReportLogTrade, i: number) => (
    <li key={`${side}-${i}`} className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5" data-testid={side === 'BUY' ? 'log-bought' : 'log-sold'}>
      <span className="w-14 shrink-0 text-t-caption text-ink-muted">{moneyKindWord(locale, side, side === 'BUY' ? 'Bought' : 'Sold')}</span>
      <span className="min-w-0 flex-1 basis-32 break-words text-t-label text-ink">{goodWordOf(l.good)}</span>
      <span className="ml-auto flex shrink-0 flex-wrap items-baseline justify-end gap-x-3 text-t-caption tabular-nums text-ink-muted">
        <span className="whitespace-nowrap">{t('desk.logEach', { n: formatInt(l.qty), price: formatUnitPrice(l.each) })}</span>
        <span className="whitespace-nowrap text-ink" data-log-total="">
          {formatDucats(l.total)}
        </span>
        {side === 'SELL' && l.profit !== null && l.profit !== undefined && (
          <span className="whitespace-nowrap" data-log-profit="">
            {t('desk.profit')} <span className={l.profit > 0 ? 'text-success' : l.profit < 0 ? 'text-danger' : 'text-ink'}>{formatDucatsDelta(l.profit)}</span>
          </span>
        )}
      </span>
    </li>
  )
  const money = (list: ReportLogMoney[]) => (
    <p className="flex min-w-0 flex-wrap gap-x-3 gap-y-0.5 text-t-caption tabular-nums text-ink-muted" data-testid="log-money">
      {list.map((m) => (
        <span key={m.kind} className="whitespace-nowrap">
          {moneyKindWord(locale, m.kind, m.word)} <span className={m.ducats > 0 ? 'text-success' : 'text-ink'}>{formatDucatsDelta(m.ducats)}</span>
        </span>
      ))}
    </p>
  )
  const stop = (s: ReportLogStop, i: number) => {
    const atMs = Date.parse(s.at)
    const quiet = s.sold.length === 0 && s.bought.length === 0 && s.money.length === 0
    return (
      <DeskBlock
        key={`${s.voyage ?? s.fleet_id}-${i}`}
        icon={s.kind === 'start' ? 'anchor' : 'ship'}
        title={<span className="text-ink">{s.fleet}</span>}
        aside={
          Number.isFinite(atMs) ? (
            <span className="flex items-baseline gap-2 text-t-caption tabular-nums text-ink-muted" data-testid="log-when">
              <span className="text-ink">{formatClock(atMs)}</span>
              <span>{formatRelative(atMs, nowMs)}</span>
            </span>
          ) : undefined
        }
        data-testid="log-stop"
      >
        <div className="flex min-w-0 flex-col gap-1.5" data-kind={s.kind}>
          <p className="flex min-w-0 flex-wrap items-baseline gap-x-2">
            <span className="min-w-0 break-words text-t-body text-ink" data-testid="log-port">
              {place(s.port)}
            </span>
            <span className="min-w-0 break-words text-t-caption text-ink-muted">
              {s.kind === 'start' ? t('desk.logStart') : s.from ? t('desk.logFrom', { port: place(s.from) }) : ''}
            </span>
          </p>
          {s.sea.length > 0 && (
            <p className="min-w-0 break-words text-t-caption text-ink-muted" data-testid="log-sea">
              {t('desk.logWay')}: {s.sea.map((k) => seaWord(locale, k)).join(', ')}
            </p>
          )}
          {(s.sold.length > 0 || s.bought.length > 0) && (
            <ul className="flex min-w-0 flex-col gap-1">
              {s.sold.map((l, k) => trade('SELL', l, k))}
              {s.bought.map((l, k) => trade('BUY', l, k))}
            </ul>
          )}
          {s.money.length > 0 && money(s.money)}
          {quiet && <p className="text-t-caption text-ink-muted">{t('desk.logQuiet')}</p>}
        </div>
      </DeskBlock>
    )
  }

  // the stops under the day each happened on, in the served order (newest first): one date stands once per group
  const days: { day: string; stops: ReportLogStop[] }[] = []
  for (const s of page.stops) {
    const day = dayOf(s.at)
    const last = days[days.length - 1]
    if (last && last.day === day) last.stops.push(s)
    else days.push({ day, stops: [s] })
  }

  return layout({
    testid: 'desk-report',
    list: (
      <div className="flex min-w-0 flex-col gap-3" data-testid="report-log" data-page={at}>
        {(hasOlder || hasNewer) && (
          <div className="flex items-center gap-2" data-testid="log-pager">
            <Button variant="secondary" size="sm" onClick={newer} disabled={!hasNewer || asking} data-testid="log-newer">
              {t('history.newer')}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => void older()} disabled={!hasOlder || asking} data-testid="log-older">
              {t('history.older')}
            </Button>
          </div>
        )}
        {page.stops.length === 0 ? (
          <Empty>{t('desk.logNone')}</Empty>
        ) : (
          days.map((d) => (
            <Fragment key={d.day}>
              <GroupHeading>
                <span data-testid="log-day">{d.day}</span>
              </GroupHeading>
              {d.stops.map(stop)}
            </Fragment>
          ))
        )}
        {/* a refused older page says so UNDER the list: the pager at the list's head does not move under the press */}
        {refused && (
          <Note tone="danger" code={refused.code} figures={refused.figures}>
            {t('desk.logFailed')}
          </Note>
        )}
      </div>
    ),
    main: null,
  })
}
