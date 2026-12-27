import { useCallback, useEffect, useState } from 'react'
import { Button, DetailPage, Figure, Note, Skeleton } from '../components/ui'
import { LedgerEntries } from '../features/ledger/LedgerScreen'
import { told } from '../features/ledger/ledgerFigures'
import { formatClock, formatDucatsDelta } from '../lib/format'
import { useT } from '../lib/i18n'
import { worldLedger, type LedgerPage, type Refusal } from '../lib/rpc'
import { SaleBars } from '../live/SaleBars'
import { litAway, useAwayDone, useAwayReport } from '../live/useAwayReport'

// THE RECORDS OF THE TIME AWAY (owner 2026-12-01: "While away i need records, a visual part too"). The sheet While away's Records opens over HQ:
// the sales since she last pressed OK as bars (the one reading of a sale, live/saleOf.ts), and under them every entry since, newest first,
// drawn by History's own list (features/ledger LedgerEntries). The entries are world.ledger's, asked once when the sheet opens (200 is the
// read's own top); Older swaps in the 200 before, Newer swaps back: the list never grows under a press, and the two presses stand at the
// list's head where they do not move. Nothing is stored here: the records are the events the server already keeps.

/** world.ledger's own top for a page. */
const PAGE = 200

// 0609, ONE WINDOW: opened from the While away card it is handed that card's own window (`window`: since this device last saw the game,
// until it came back): the entries listed, the bars and the figure at its head are then of that window (the figure is the server's sum
// over it, world.away_done), the same as the card's Money and Done lines. Opened from HQ's While away block it is as it was: since she
// last pressed OK.

export function AwayRecords({ onClose, window = null }: { onClose: () => void; window?: { since: number; until: number } | null }) {
  const t = useT()
  const away = useAwayReport()
  const jobs = litAway(away.view)
  const done = useAwayDone(window?.since ?? null, window?.until ?? null)
  // the time away it tells of: the card's window, else the jobs report's "since she last pressed OK"
  const report = window !== null ? { since: new Date(window.since).toISOString(), earned: done?.coin ?? null } : jobs ? { since: jobs.since, earned: jobs.earned } : null
  const sinceMs = report?.since ? Date.parse(report.since) : null
  const since = sinceMs !== null && Number.isFinite(sinceMs) ? sinceMs : null
  const until = window?.until ?? null

  const [pages, setPages] = useState<LedgerPage[]>([])
  const [at, setAt] = useState(0)
  const [asking, setAsking] = useState(true)
  const [refused, setRefused] = useState<Refusal | null>(null)

  /** A page's answer, taken one way (the first when the sheet opens, the one before on Older): the page, or null and the refusal said. */
  const taken = useCallback((r: Awaited<ReturnType<typeof worldLedger>>) => {
    setAsking(false)
    setRefused(r.ok ? null : r.refusal)
    return r.ok ? r.value : null
  }, [])

  useEffect(() => {
    let live = true
    void worldLedger(null, PAGE).then((r) => {
      if (!live) return
      const first = taken(r)
      if (first) setPages([first])
    })
    return () => {
      live = false
    }
  }, [taken])

  const page = pages[at] ?? null
  // THE RECORDS ARE OF A TIME AWAY: with no report lit (opened by a link after OK) there is no such time, and nothing is listed
  const entries = page && report ? page.events.filter((e) => (since === null || Date.parse(e.at) > since) && (until === null || Date.parse(e.at) <= until)) : []
  // Older stands while the page is a full one (the server may hold more) and its oldest entry is still newer than "since"
  const oldest = page && page.events.length > 0 ? Date.parse(page.events[page.events.length - 1].at) : null
  const hasOlder = page !== null && page.next_cursor !== null && page.events.length >= PAGE && (since === null || (oldest !== null && oldest > since))
  const hasNewer = at > 0

  const older = async () => {
    if (!page || asking) return
    if (pages[at + 1]) return setAt(at + 1)
    setAsking(true)
    const next = taken(await worldLedger(page.next_cursor, PAGE))
    if (next) {
      setPages([...pages.slice(0, at + 1), next])
      setAt(at + 1)
    }
  }
  const newer = () => {
    if (!asking && at > 0) setAt(at - 1)
  }

  const head = (
    <>
      {report && report.earned !== null && <Figure value={formatDucatsDelta(report.earned)} tone={report.earned < 0 ? 'danger' : 'success'} />}
      {since !== null && <span className="ml-2 text-t-caption text-ink-muted">{t('history.since', { time: formatClock(since) })}</span>}
    </>
  )

  return (
    <DetailPage title={t('hq.away')} figure={head} onClose={onClose} data-testid="hq-sheet-away">
      <div className="flex flex-col gap-4" data-testid="away-records" data-since={report?.since ?? undefined} data-until={until ?? undefined}>
        {/* THE BARS ARE THE NEWEST PAGE'S, whichever page is shown: Older and Newer swap the rows and move nothing above them */}
        {pages[0] && report && <SaleBars events={until === null ? pages[0].events : pages[0].events.filter((e) => Date.parse(e.at) <= until)} sinceMs={since} height="h-24" data-testid="away-bars" />}
        {(page === null || away.view === null) && !refused ? (
          <Skeleton className="h-40 w-full" />
        ) : page === null ? null : (
          <LedgerEntries
            // as History tells them (ledgerFigures.ts `told`: a hidden part's own entries are not listed)
            events={told(entries)}
            empty={t('codex.nothingYet')}
            data-testid="away-list"
            over
            controls={
              hasOlder || hasNewer ? (
                <div className="flex items-center gap-2" data-testid="away-pager" data-page={at}>
                  <Button variant="secondary" size="sm" onClick={newer} disabled={!hasNewer || asking} data-testid="away-newer">
                    {t('history.newer')}
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => void older()} disabled={!hasOlder || asking} data-testid="away-older">
                    {t('history.older')}
                  </Button>
                </div>
              ) : undefined
            }
          />
        )}
        {/* a refused read says so UNDER the list: the pager at the list's head does not move under the press */}
        {refused && (
          <Note tone="danger" code={refused.code} figures={refused.figures}>
            {refused.sentence}
          </Note>
        )}
      </div>
    </DetailPage>
  )
}
