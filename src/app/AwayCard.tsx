import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Button, Dot, FLOAT_CARD_CLASS, UNDER_BAR_CLASS, glassBesideRailClass } from '../components/ui'
import { BEST_RUN_JOB, needFix, needKey, staleFor } from '../domain/needs'
import { AWAY_MS, awayLand, awayReport, needsKnown, parseSeenMark, routeCaption, routeTitle, seenMark, type AwayReport } from '../domain/route'
import { formatDucatsDelta, formatInt, formatRealShort } from '../lib/format'
import { properName, translateMaybe, useLocale, useT, type TKey } from '../lib/i18n'
import { worldLand, type NeedItem } from '../lib/rpc'
import { WorkerFixButton } from '../live/FixButton'
import { levelName } from '../live/levelWords'
import { setFleetJob, useAwayDone, useJobEdits } from '../live/useAwayReport'
import { useNeeds } from '../live/useNeeds'
import { portNameOf, useWorld } from '../live/worldStore'
import { ShipPicture } from '../live/ShipPicture'
import { hqHref, openHq } from './hqPlace'
import { goOf, takeGo } from './needGo'
import { shown } from './launchList'

// WHILE YOU WERE AWAY (2026-11-16, the content plan's slice B; docs/design/content-plan-2026-11.md §5.3 no. 2). The route
// trades by itself, and when she came back nothing said what it did. One card says it, once, on her return.
//
// "AWAY", decided by default: THIS DEVICE did not have the game open and in view for three minutes or more (`AWAY_MS`: the shortest
// trip; it was ten until 2026-12-27, longer than most trips, so a newcomer back after nine minutes was told nothing). The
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
// An overlay at the TOP of the glass (the arrival card stands at its foot, so the two never cover each other): fixed,
// out of the flow, nothing under it moves; it stays until Close (a report she came back to waits for her).

// ── 2026-12-07, NEEDS YOU (owner row 406, Leg 5; docs/design/ux-convenience-2026-12-07/PLAN.md) ──────────────────────────────────
// · ON ANY TAB: HQ stands outside the shell, so its frame draws this card too (features/city/CityScreen.tsx).
// · KEPT THROUGH A RELOAD UNTIL CLOSED: the report found on a return is kept on this device (one per backend and company) beside
//   the mark, and drawn again by the next load; Close removes it. It was a state of the component, gone with the page.
// · NEEDS YOU, A GO PER LINE: under the title, one line for each thing that needs her NOW. The lines are the server's one read
//   (world.needs_me, 0567; live/useNeeds.ts), the same the tab badges count, so a thing mended leaves the card and the badge
//   together. A line's press lands on the thing (needGo.ts); a job stopped for her crew or her hull is mended in place, at the
//   server's price (live/FixButton.tsx, HQ's own button).
// · DONE: what each of her fleets did IN THE CARD'S OWN WINDOW (0609, world.away_done: from when this device last saw the game to when
//   it came back; asked once, only while the card is drawn). It was world.away_report's tally "since she last pressed OK on HQ": the
//   play-test of 2026-12-28 read "Money +10,896" for the last ten minutes over "Done: 3 runs +35,184" since the first absence, two
//   windows on one card. The title's time, Money, Done and the records its History press opens are now of ONE window.
// · A GO FOLDS THE CARD to its title line, so the thing it landed on is not under it; Open unfolds it. Close is the only end.
// A return with nothing to report but something that needs her still draws the card (its Needs you lines alone).
// · A JOB WAITING ON PRICES TOO LONG (0567 `stale`; prod 2026-12-07: two fixed jobs waited "prices low" seven hours, and nothing
//   said so) is one plain line, "Gaivota: prices low for 7 h", with two presses: Best run (her job becomes the Best run, as Assign's
//   Best run sets it) and Change (Assign).

const markKey = (mode: string, player: string) => `bv:last-seen:${mode}:${player}`
const cardKey = (mode: string, player: string) => `bv:away-card:${mode}:${player}`

/** The card as it is kept: the report, when it was found, and whether a Go folded it. */
interface KeptCard {
  report: AwayReport
  foundAt: number
  folded: boolean
  /** The needs she already knew of (`needsKnown`): with nothing else to tell, they alone draw no card. */
  known: readonly string[]
  /** When the needs held at her return were read: until a later answer they are the old ones, and the card is not forgotten on them. */
  needsAt: number | null
}

/** The card tells of something that happened: money, a lap, the land. */
const tells = (r: AwayReport): boolean => r.routes.length > 0 || r.land !== null || r.money !== null

function readMark(key: string) {
  try {
    return parseSeenMark(localStorage.getItem(key))
  } catch {
    return null
  }
}

function writeMark(key: string, s: ReturnType<typeof useWorld.getState>) {
  try {
    const { ready, items } = useNeeds.getState()
    // before the needs read has answered, what she knew stays what the last mark says
    const needs = ready ? items.map(needKey) : (readMark(key)?.needs ?? [])
    localStorage.setItem(key, JSON.stringify(seenMark(Date.now(), s.ducats, s.routes, needs)))
  } catch {
    // a blocked or full storage: the next return simply has no mark to compare against, and says nothing
  }
}

function readCard(key: string): KeptCard | null {
  try {
    const j = JSON.parse(localStorage.getItem(key) ?? 'null') as Partial<KeptCard> | null
    if (!j || typeof j.foundAt !== 'number' || !j.report || typeof j.report.since !== 'number' || !Array.isArray(j.report.routes)) return null
    return { report: j.report, foundAt: j.foundAt, folded: j.folded === true, known: Array.isArray(j.known) ? j.known : [], needsAt: typeof j.needsAt === 'number' ? j.needsAt : null }
  } catch {
    return null
  }
}

function writeCard(key: string, card: KeptCard | null) {
  try {
    if (card === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(card))
  } catch {
    // a blocked or full storage: the card lives for this page only, as it did before
  }
}

/** The most lines of each kind the card draws (a card is a notice, not a page: the tabs' badges count them all). */
const MOST = 6

export function AwayCard() {
  const t = useT()
  const locale = useLocale()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const portByCode = useWorld((s) => s.portByCode)
  const goodByCode = useWorld((s) => s.goodByCode)
  const fleets = useWorld((s) => s.fleets)
  const cardAt = useWorld((s) => (s.mode && s.player ? cardKey(s.mode, s.player.id) : null))
  const needs = useNeeds((s) => s.items)
  const needsReady = useNeeds((s) => s.ready)
  const needsAt = useNeeds((s) => s.at)
  // her flagship's class, for the fleet's picture (a fleet no longer served draws the smallest)
  const fleetClass = (id: string | undefined) => fleets.find((f) => f.id === id)?.ships[0]?.class_code ?? null
  // the card kept for this company; read again when the company is known (a reload) or changes
  const [kept, setKept] = useState<{ key: string | null; card: KeptCard | null }>({ key: null, card: null })
  if (kept.key !== cardAt) setKept({ key: cardAt, card: cardAt ? readCard(cardAt) : null })
  const card = kept.key === cardAt ? kept.card : null
  const keep = (next: KeptCard | null) => {
    if (cardAt) writeCard(cardAt, next)
    setKept({ key: cardAt, card: next })
  }
  // whether this visit (a load, or a return to view) has been compared against the mark yet
  const compared = useRef(false)

  useEffect(() => {
    const keyOf = (s: ReturnType<typeof useWorld.getState>) => (s.mode && s.player ? markKey(s.mode, s.player.id) : null)
    const found = (s: ReturnType<typeof useWorld.getState>, report: AwayReport, now: number, known: readonly string[]) => {
      if (!s.mode || !s.player) return
      const key = cardKey(s.mode, s.player.id)
      // a return with nothing to tell never takes away news she has not closed yet
      const unread = readCard(key)
      if (!tells(report) && unread !== null && tells(unread.report)) return
      const next: KeptCard = { report, foundAt: now, folded: false, known, needsAt: useNeeds.getState().at }
      writeCard(key, next)
      setKept({ key, card: next })
    }
    const read = (s: ReturnType<typeof useWorld.getState>) => {
      if (s.phase !== 'ready' || s.routes === null || s.ducats === null) return
      const key = keyOf(s)
      if (key === null || document.visibilityState !== 'visible') return
      if (!compared.current) {
        compared.current = true
        const then = readMark(key)
        const now = Date.now()
        const { ducats, routes } = s
        const known = needsKnown(then, now)
        // a return with nothing to report still stands as a card while something needs her (its lines are the needs read's)
        const bare = (): AwayReport => ({ since: then?.at ?? now, routes: [], land: null, money: null })
        if (then && now - then.at >= AWAY_MS && shown('land') && s.snapshot?.config.land_enabled === true) {
          // the land is lit: its line comes from the Land tab's read, asked once for this return
          void worldLand('mining').then((r) => found(s, awayReport(then, now, ducats, routes, r.ok ? awayLand(r.value) : null) ?? bare(), now, known))
        } else if (then && now - then.at >= AWAY_MS) {
          found(s, awayReport(then, now, ducats, routes) ?? bare(), now, known)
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

  // nothing happened and nothing new needs her: no card, and once the needs read has answered since her return, none kept
  const empty = card !== null && !tells(card.report) && needs.every((n) => card.known.includes(needKey(n)))
  if (empty && needsReady && needsAt !== card.needsAt) {
    // forgotten in the render that finds it empty (removing a kept record twice is the same as once)
    if (cardAt) writeCard(cardAt, null)
    setKept({ key: cardAt, card: null })
  }

  if (card === null || empty) return null
  const report = card.report
  const title = t('needs.awayFor', { time: formatRealShort(card.foundAt - report.since) })
  const go = (item: NeedItem) => {
    keep({ ...card, folded: true })
    takeGo(goOf(item, true), pathname, navigate)
  }
  const records = () => {
    keep({ ...card, folded: true })
    // the records of THIS card's window (the same instants as its Money and Done lines)
    const ask = { sheet: 'away', since: report.since, until: card.foundAt } as const
    if (pathname === '/city') openHq(ask)
    else navigate(hqHref({ ask }))
  }

  if (card.folded)
    return (
      <div className={`pointer-events-none ${glassBesideRailClass()} ${UNDER_BAR_CLASS} z-60 flex justify-center px-4`} data-testid="away-card-wrap">
        <div role="status" data-testid="away-card" data-folded="true" data-needs={needs.length} className={`${FLOAT_CARD_CLASS} flex items-center gap-2 py-2!`}>
          <p className="mr-auto min-w-0 break-words text-t-label font-semibold">{title}</p>
          <Button variant="secondary" size="sm" data-testid="away-open" onClick={() => keep({ ...card, folded: false })}>
            {t('needs.goOpen')}
          </Button>
          <Button variant="secondary" size="sm" data-testid="away-close" onClick={() => keep(null)}>
            {t('feed.close')}
          </Button>
        </div>
      </div>
    )

  return (
    <div className={`pointer-events-none ${glassBesideRailClass()} ${UNDER_BAR_CLASS} z-60 flex justify-center px-4`} data-testid="away-card-wrap">
      <div
        role="status"
        aria-live="polite"
        data-testid="away-card"
        data-money={report.money ?? undefined}
        data-needs={needs.length}
        className={FLOAT_CARD_CLASS}
      >
        <p className="text-t-label font-semibold" data-testid="away-title">{title}</p>
        {report.money !== null && (
          <p className="mt-1 flex justify-between gap-3 text-t-body" data-testid="away-money">
            <span>{t('feed.awayMoney')}</span>
            <span className={`shrink-0 font-semibold tabular-nums ${report.money < 0 ? 'text-danger' : 'text-success'}`}>{formatDucatsDelta(report.money)}</span>
          </p>
        )}
        {needs.length > 0 && (
          <>
            <p className="mt-3 text-t-caption font-semibold text-ink-muted">{t('needs.title')}</p>
            <ul className="mt-1 flex flex-col gap-2" data-testid="away-needs">
              {needs.slice(0, MOST).map((it) => {
                const fix = needFix(it)
                const fleet = it.fleet ? fleets.find((f) => f.id === it.fleet) : undefined
                // a paid mend (her crew, her hull) is pressed here at the server's price while she lies docked; a wreck's next step too
                const mendHere = it.fleet && fleet && ((fix === 'repair' || fix === 'hire') ? fleet.status === 'DOCKED' : fix === 'wreck')
                const where = it.port ? portNameOf(portByCode, it.port) : null
                const why =
                  it.kind === 'stopped' || it.kind === 'waiting' || it.kind === 'shed' || it.kind === 'route'
                    ? ((it.code ? (translateMaybe(locale, 'codes', it.code) ?? translateMaybe('en', 'codes', it.code)) : null) ?? it.sentence ?? null)
                    : it.kind === 'idle'
                      ? t('needs.holdEmpty')
                      : it.kind === 'cargo'
                        ? t('needs.goods', { n: formatInt(it.n ?? 0), count: it.n ?? 0 })
                        : it.kind === 'collect'
                          ? t(it.code === 'cap' ? 'needs.capReached' : 'needs.lastHome')
                          : it.kind === 'storage' && it.n !== undefined && it.cap !== undefined
                            ? `${formatInt(Math.round(it.n))} / ${formatInt(Math.round(it.cap))}`
                            : null
                const head = it.name ?? (it.kind === 'storage' ? where : null)
                const stale = it.kind === 'stale'
                return (
                  <li key={needKey(it)} className="flex items-center gap-3" data-testid="away-need" data-kind={it.kind} data-fleet={it.fleet ?? undefined} data-code={it.code ?? undefined}>
                    <Dot tone="danger" />
                    <span className="min-w-0 flex-1">
                      <span className="block break-words text-t-body font-semibold" data-testid="away-need-what">
                        {stale
                          ? t('needs.staleFor', {
                              name: it.name ?? '',
                              why: it.sentence ?? t('needs.stalePrices'),
                              time: waitedWords(t, staleFor(it, needsAt ?? 0)),
                            })
                          : head
                            ? `${head} · ${t(`needs.${it.kind}`)}`
                            : t(`needs.${it.kind}`)}
                      </span>
                      <span className="block break-words text-t-caption text-ink-muted" data-testid="away-need-why">
                        {(stale ? [where] : [it.kind === 'storage' ? null : where, why]).filter(Boolean).join(' · ')}
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1" data-testid="away-need-go">
                      {stale && it.fleet ? (
                        <>
                          {shown('answers') && <BestRunButton fleet={it.fleet} />}
                          {/* Change opens Assign: a standing job's door, hidden with the jobs (launch list `jobs`) */}
                          {shown('jobs') && (
                            <Button variant="secondary" size="sm" data-testid="away-go" onClick={() => go(it)}>
                              {t('needs.goChange')}
                            </Button>
                          )}
                        </>
                      ) : mendHere ? (
                        <WorkerFixButton fix={fix} worker={it.fleet!} />
                      ) : (
                        <Button variant="secondary" size="sm" data-testid="away-go" onClick={() => go(it)}>
                          {t(goWord(it.kind, fix))}
                        </Button>
                      )}
                    </span>
                  </li>
                )
              })}
            </ul>
          </>
        )}
        <AwayDone since={report.since} until={card.foundAt} />
        {report.routes.map((r) => (
          <div key={r.id} className="mt-1" data-testid="away-route" data-laps={r.laps} data-net={r.net} data-stuck={r.stuck ? 'true' : 'false'}>
            {/* EACH FLEET'S ROUTE EARNINGS (2026-11-23, the roadmap's slice 6): the fleet that ran it, with her picture, and the route
                under it; a route no fleet runs keeps its own name */}
            <p className="flex items-center justify-between gap-3 text-t-body">
              <span className="flex min-w-0 items-center gap-2">
                <ShipPicture code={fleetClass(r.route.fleet?.id)} size="mark" />
                <span className="min-w-0 break-words" data-testid="away-route-fleet">{r.route.fleet?.name ?? routeTitle(r.name, r.stops, portByCode)}</span>
              </span>
              {r.laps > 0 && (
                <span className={`shrink-0 font-semibold tabular-nums ${r.net < 0 ? 'text-danger' : r.net > 0 ? 'text-success' : ''}`} data-testid="away-route-net">
                  {formatDucatsDelta(r.net)}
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
        ))}
        {report.land && (
          <p className="mt-1 flex justify-between gap-3 text-t-body" data-testid="away-land" data-n={report.land.n}>
            <span>{t('land.party')}</span>
            <span className="min-w-0 break-words text-right font-semibold tabular-nums">
              {`${formatInt(report.land.n)} ${report.land.good ? properName('good', report.land.good, goodByCode[report.land.good]?.name ?? report.land.good) : ''} · ${levelName(locale, report.land.skill)}${report.land.level === null ? '' : ` ${formatInt(report.land.level)}`}`}
            </span>
          </p>
        )}
        <div className="mt-3 flex gap-2">
          <Button variant="secondary" size="sm" className="flex-1" data-testid="away-records" onClick={records}>
            {t('needs.records')}
          </Button>
          <Button variant="secondary" size="sm" className="flex-1" data-testid="away-close" onClick={() => keep(null)}>
            {t('feed.close')}
          </Button>
        </div>
      </div>
    </div>
  )
}

/** How long a job has waited, in whole hours ("7 h"), or whole minutes under an hour (a knob the owner set under 60). */
function waitedWords(t: ReturnType<typeof useT>, ms: number): string {
  const min = Math.floor(ms / 60_000)
  return min >= 60 ? t('format.hours', { n: formatInt(Math.floor(min / 60)) }) : t('format.minutes', { n: formatInt(min) })
}

/** The word on a need's Go. An idle fleet's is Send (the one Send); Assign is a standing job's and is drawn with the jobs. */
function goWord(kind: NeedItem['kind'], fix: ReturnType<typeof needFix>): TKey {
  if (kind === 'idle') return shown('jobs') ? 'needs.goAssign' : 'map.sendTitle'
  if (fix === 'assign' && shown('jobs')) return 'needs.goAssign'
  return kind === 'cargo' ? 'needs.goSell' : kind === 'choice' ? 'needs.goChoose' : kind === 'collect' ? 'needs.goCollect' : 'needs.goOpen'
}

/** A stale job's mend in place: her job becomes the Best run (the job Assign's Best run sets), started at once and said in one line
 *  (setFleetJob). The server's refusal stands under it. */
function BestRunButton({ fleet }: { fleet: string }) {
  const t = useT()
  const pending = useJobEdits((s) => s.pending)
  const refused = useJobEdits((s) => s.refused[fleet])
  return (
    <>
      <Button
        variant="primary"
        size="sm"
        busy={pending === fleet}
        disabled={pending !== null}
        data-testid="away-best"
        onClick={() => void setFleetJob(fleet, BEST_RUN_JOB.kind, BEST_RUN_JOB.params, fleet, { changed: true })}
      >
        {t('needs.goBest')}
      </Button>
      {refused && (
        <span className="max-w-40 break-words text-right text-t-caption text-danger" data-testid="away-best-refused">
          {refused.sentence}
        </span>
      )}
    </>
  )
}

/** DONE: what each of her fleets did in the card's own window: her whole name, the sales she landed and the coin her fleet made
 *  (world.away_done, 0609: the same window as the Money line above it). Asked only while this card is drawn. With nothing done, or
 *  from a server that does not answer it, nothing is drawn. */
function AwayDone({ since, until }: { since: number; until: number }) {
  const t = useT()
  const read = useAwayDone(since, until)
  const done = (read?.fleets ?? []).filter((j) => j.runs > 0 || j.earned !== 0).slice(0, MOST)
  if (done.length === 0) return null
  return (
    <>
      <p className="mt-3 text-t-caption font-semibold text-ink-muted">{t('needs.done')}</p>
      <ul className="mt-1 flex flex-col gap-1" data-testid="away-done" data-since={since} data-until={until}>
        {done.map((j) => (
          <li key={j.fleet} className="flex items-baseline justify-between gap-3 text-t-body" data-testid="away-done-job" data-runs={j.runs} data-earned={j.earned}>
            <span className="min-w-0 break-words">
              {j.fleet_name}
              {j.runs > 0 && <span className="text-t-caption text-ink-muted">{` · ${t('needs.runs', { n: formatInt(j.runs), count: j.runs })}`}</span>}
            </span>
            <span className={`shrink-0 font-semibold tabular-nums ${j.earned < 0 ? 'text-danger' : j.earned > 0 ? 'text-success' : ''}`}>{formatDucatsDelta(j.earned)}</span>
          </li>
        ))}
      </ul>
    </>
  )
}
