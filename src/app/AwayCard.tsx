import { useEffect, useRef, useState } from 'react'
import { Button, Figure, FigurePair, FleetPicture } from '../components/ui'
import { AWAY_MS, awayLand, awayReport, parseSeenMark, routeCaption, routeTitle, seenMark, type AwayReport } from '../domain/route'
import { formatDucatsDelta, formatInt } from '../lib/format'
import { properName, useLocale, useT } from '../lib/i18n'
import { worldLand } from '../lib/rpc'
import { levelName } from '../live/levelWords'
import { useWorld } from '../live/worldStore'
import { NoticeCard, NoticeHead } from './NoticeCard'

// WHILE YOU WERE AWAY (2026-11-16, the content plan's slice B; docs/design/content-plan-2026-11.md §5.3 no. 2). The route
// trades by itself, and when she came back nothing said what it did. One card says it, once, on her return.
//
// "AWAY", decided by default: THIS DEVICE did not have the game open and in view for ten minutes or more (`AWAY_MS`). The
// device keeps a MARK (localStorage, one per backend and company): the time, the purse, and each route's all-time lap
// counters, written on every world read while the page is in view and once more when it is hidden. On a load, or when a
// hidden tab comes back into view, the first read with the routes book compares now against the mark (domain/route
// `awayReport`): the laps each route closed and their net (the server's own counters, so they agree with the route's page
// and with History's lap lines however many closed), a route that needs her (stopped, blocked, paused by the game), and
// the purse's move. Nothing to say, no card. A device that has no mark (a new player, a new browser) keeps one and says
// nothing: there is no "since" to tell.
//
// THE LAND (0458): while the world serves the land lit, a return that is away also asks the Land tab's own read once
// (`world.land`) and the report gains one line, "Party: 86 Iron · Mining 31" (domain/route `awayLand`). Dark, nothing is asked.
//
// An overlay at the TOP of the glass (NoticeCard `head`; the arrival card stands at its foot, so the two never cover each other):
// fixed, out of the flow, nothing under it moves; it stays until Close or Escape (a report she came back to waits for her).
// IN THE PORT'S LANGUAGE (renewal slice 2, 2026-12-04): the purse's move is the head's one figure; each route is her FLEET's row,
// her ships drawn as her ships (`FleetPicture` hulls, never one ship), her name whole, the laps' net at the right; brass hairlines
// part the rows; no box inside the card.

const markKey = (mode: string, player: string) => `bv:last-seen:${mode}:${player}`

function readMark(key: string) {
  try {
    return parseSeenMark(localStorage.getItem(key))
  } catch {
    return null
  }
}

function writeMark(key: string, s: ReturnType<typeof useWorld.getState>) {
  try {
    localStorage.setItem(key, JSON.stringify(seenMark(Date.now(), s.ducats, s.routes)))
  } catch {
    // a blocked or full storage: the next return simply has no mark to compare against, and says nothing
  }
}

export function AwayCard() {
  const t = useT()
  const locale = useLocale()
  const portByCode = useWorld((s) => s.portByCode)
  const goodByCode = useWorld((s) => s.goodByCode)
  const fleets = useWorld((s) => s.fleets)
  // her ships, for the fleet's picture (a fleet no longer served draws none)
  const fleetShips = (id: string | undefined) => fleets.find((f) => f.id === id)?.ships ?? null
  const [report, setReport] = useState<AwayReport | null>(null)
  // whether this visit (a load, or a return to view) has been compared against the mark yet
  const compared = useRef(false)

  useEffect(() => {
    const keyOf = (s: ReturnType<typeof useWorld.getState>) => (s.mode && s.player ? markKey(s.mode, s.player.id) : null)
    const read = (s: ReturnType<typeof useWorld.getState>) => {
      if (s.phase !== 'ready' || s.routes === null || s.ducats === null) return
      const key = keyOf(s)
      if (key === null || document.visibilityState !== 'visible') return
      if (!compared.current) {
        compared.current = true
        const then = readMark(key)
        const now = Date.now()
        const { ducats, routes } = s
        if (then && now - then.at >= AWAY_MS && s.snapshot?.config.land_enabled === true) {
          // the land is lit: its line comes from the Land tab's read, asked once for this return
          void worldLand('mining').then((r) => {
            const found = awayReport(then, now, ducats, routes, r.ok ? awayLand(r.value) : null)
            if (found) setReport(found)
          })
        } else {
          const found = then ? awayReport(then, now, ducats, routes) : null
          if (found) setReport(found)
        }
      }
      writeMark(key, s)
    }
    const onVisibility = () => {
      const s = useWorld.getState()
      const key = keyOf(s)
      if (document.visibilityState === 'hidden') {
        if (key !== null && s.phase === 'ready' && s.routes !== null && s.ducats !== null) writeMark(key, s)
      } else {
        // back in view: the next read (AppShell reads on this same event) is compared against the mark
        compared.current = false
      }
    }
    read(useWorld.getState())
    const off = useWorld.subscribe(read)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      off()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  if (report === null) return null
  const close = () => setReport(null)
  return (
    <NoticeCard at="head" role="status" aria-live="polite" wrapTestId="away-card-wrap" data-testid="away-card" data-money={report.money ?? undefined} onClose={close}>
      <NoticeHead
        word={t('feed.awayTitle')}
        trailing={
          report.money !== null && (
            <span data-testid="away-money">
              <FigurePair label={t('feed.awayMoney')} value={formatDucatsDelta(report.money)} tone={report.money < 0 ? 'danger' : 'success'} size="figure" align="end" />
            </span>
          )
        }
      />
      {report.routes.map((r) => {
        const ships = fleetShips(r.route.fleet?.id)
        return (
          <div key={r.id} className="flex flex-col gap-1 border-t border-hairline pt-2" data-testid="away-route" data-laps={r.laps} data-net={r.net} data-stuck={r.stuck ? 'true' : 'false'}>
            {/* EACH FLEET'S ROUTE EARNINGS: the fleet that ran it, drawn as her ships, and the route under it; a route no fleet runs keeps its own name */}
            <p className="flex items-center justify-between gap-3">
              <span className="flex min-w-0 items-center gap-2">
                {ships && ships.length > 0 && <FleetPicture place="hulls" height={28} name={r.route.fleet?.name ?? ''} ships={ships} state="idle" />}
                <span className="min-w-0 break-words font-name text-t-body font-bold" data-name="" data-testid="away-route-fleet">
                  {r.route.fleet?.name ?? routeTitle(r.name, r.stops, portByCode)}
                </span>
              </span>
              {r.laps > 0 && (
                <span data-testid="away-route-net">
                  <Figure value={formatDucatsDelta(r.net)} tone={r.net < 0 ? 'danger' : r.net > 0 ? 'success' : 'ink'} className="font-semibold" />
                </span>
              )}
            </p>
            <p className="text-t-caption text-ink-muted">
              {r.route.fleet && <span className="break-words" data-testid="away-route-title">{routeTitle(r.name, r.stops, portByCode)} · </span>}
              {r.laps > 0 && <span data-testid="away-route-laps">{t('feed.awayLaps', { n: formatInt(r.laps), count: r.laps })}</span>}
              {r.laps > 0 && r.stuck && ' · '}
              {r.stuck && (
                <span className="text-danger" data-testid="away-route-stuck">
                  {routeCaption(r.route)}
                </span>
              )}
            </p>
          </div>
        )
      })}
      {report.land && (
        <p className="flex justify-between gap-3 border-t border-hairline pt-2 text-t-body" data-testid="away-land" data-n={report.land.n}>
          <span className="text-ink-muted">{t('land.party')}</span>
          <span className="min-w-0 break-words text-right font-semibold tabular-nums">
            {`${formatInt(report.land.n)} ${report.land.good ? properName('good', report.land.good, goodByCode[report.land.good]?.name ?? report.land.good) : ''} · ${levelName(locale, report.land.skill)}${report.land.level === null ? '' : ` ${formatInt(report.land.level)}`}`}
          </span>
        </p>
      )}
      <Button variant="secondary" className="w-full" data-testid="away-close" onClick={close}>
        {t('feed.close')}
      </Button>
    </NoticeCard>
  )
}
