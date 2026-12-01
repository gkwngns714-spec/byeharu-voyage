import { useCallback, useEffect, useState } from 'react'
import { Button, DetailPage, Figure, Note, SignedBars, Skeleton } from '../components/ui'
import { LedgerEntries } from '../features/ledger/LedgerScreen'
import { formatClock, formatDucatsDelta } from '../lib/format'
import { useT } from '../lib/i18n'
import { worldLedger, type LedgerPage, type Refusal } from '../lib/rpc'
import { saleBars } from '../live/saleOf'
import { litAway, useAwayReport } from '../live/useAwayReport'

// THE RECORDS OF THE TIME AWAY (owner 2026-12-01: "While away i need records, a visual part too"). The sheet While away's Records opens over HQ:
// the sales since she last pressed OK as bars (the one reading of a sale, live/saleOf.ts), and under them every entry since, newest first,
// drawn by History's own list (features/ledger LedgerEntries). The entries are world.ledger's, asked once when the sheet opens (200 is the
// read's own top); Older swaps in the 200 before, Newer swaps back: the list never grows under a press, and the two presses stand at the
// list's head where they do not move. Nothing is stored here: the records are the events the server already keeps.

/** world.ledger's own top for a page. */
const PAGE = 200
/** About forty bars is the most that reads at 390 px (SignedBars.tsx). */
const BARS = 40

export function AwayRecords({ onClose }: { onClose: () => void }) {
  const t = useT()
  const away = useAwayReport()
  const report = litAway(away.view)
  const sinceMs = report?.since ? Date.parse(report.since) : null
  const since = sinceMs !== null && Number.isFinite(sinceMs) ? sinceMs : null

  const [pages, setPages] = useState<LedgerPage[]>([])
  const [at, setAt] = useState(0)
  const [asking, setAsking] = useState(true)
  const [refused, setRefused] = useState<Refusal | null>(null)

  const ask = useCallback(async (cursor: string | null) => {
    const r = await worldLedger(cursor, PAGE)
    setAsking(false)
    setRefused(r.ok ? null : r.refusal)
    return r.ok ? r.value : null
  }, [])

  useEffect(() => {
    let live = true
    void worldLedger(null, PAGE).then((r) => {
      if (!live) return
      setAsking(false)
      if (r.ok) setPages([r.value])
      else setRefused(r.refusal)
    })
    return () => {
      live = false
    }
  }, [])

  const page = pages[at] ?? null
  const entries = page ? page.events.filter((e) => since === null || Date.parse(e.at) > since) : []
  const bars = page ? saleBars(page.events, since, BARS) : []
  // Older stands while the page is a full one (the server may hold more) and its oldest entry is still newer than "since"
  const hasOlder = page !== null && page.next_cursor !== null && page.events.length >= PAGE && entries.length === page.events.length
  const hasNewer = at > 0

  const older = async () => {
    if (!page || asking) return
    if (pages[at + 1]) return setAt(at + 1)
    setAsking(true)
    const next = await ask(page.next_cursor)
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
      {report && <Figure value={formatDucatsDelta(report.earned)} tone={report.earned < 0 ? 'danger' : 'success'} />}
      {since !== null && <span className="ml-2 text-t-caption text-ink-muted">{t('history.since', { time: formatClock(since) })}</span>}
    </>
  )

  return (
    <DetailPage title={t('hq.away')} figure={head} onClose={onClose} data-testid="hq-sheet-away">
      <div className="flex flex-col gap-4" data-testid="away-records" data-since={report?.since ?? undefined}>
        {bars.length > 0 && <SignedBars bars={bars} label={t('history.saleBars')} height="h-24" data-testid="away-bars" />}
        {refused && (
          <Note tone="danger" code={refused.code} figures={refused.figures}>
            {refused.sentence}
          </Note>
        )}
        {(page === null || away.view === null) && !refused ? (
          <Skeleton className="h-40 w-full" />
        ) : page === null ? null : (
          <LedgerEntries
            events={entries}
            empty={t('codex.nothingYet')}
            data-testid="away-list"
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
      </div>
    </DetailPage>
  )
}
