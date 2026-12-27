import { Fragment, useMemo, useState, type ReactNode } from 'react'
import {
  BackLayer,
  Card,
  Figure,
  IconDisc,
  ListHeading,
  ListPanel,
  MarkRow,
  PageSplit,
  RankBars,
  Row,
  Segmented,
  Sheet,
  SignedBars,
  StatCell,
  Tray,
  deltaTone,
  shareOf,
  type IconName,
  type RankRow,
  type TrayDetent,
} from '../../components/ui'
import { MINUS, formatDucatsDelta, formatGameClock, formatGameToday, formatInt } from '../../lib/format'
import { goodWordOf, nationNameOf, portNameOf, useWorld } from '../../live/worldStore'
import type { LedgerEvent } from '../../lib/rpc'
import { WorldFailed, WorldLoading } from '../../live/WorldGate'
import { headline, payloadFights, payloadLines, saysNothing } from './headline'
import { FightLog } from '../../live/FightLog'
import { FACES, FACE_OF, biggestOf, byDay, kindsOf, moneyOf, onFace, told, type Face } from './ledgerFigures'
import { useLocale, useT } from '../../lib/i18n'
import { useWeek, weekResult, type WeekPeriod } from '../../live/useWeek'
import { WeekRows, WeekSum } from '../../live/WeekRows'
import { tabWord } from '../../app/navTabs'

// LEDGER — the running record, ON THE PAGE.
//
// THE PAGE, NOT THE PACKED COLUMN (2026-11-03, owner row 267: *"it looks so wrong. The past was better. right now
// everything is on left, too packed. this was a mistake"*). The unfold slice (2026-11-01, row 260) put the four faces over
// ONE list panel in a 75-rem column with 26 rem kept clear at the right, its rows at their text line, scrolling inside
// itself. History is now a PAGE (`Sheet layout="page"`, screenLayout.ts "THE PAGE") on the pattern Stats set
// (docs/dev-log/2026-11-02-stats-design.md, Card.tsx) and the Codex followed: MAIN | SIDE from 1,024 px — MAIN the entries
// as ONE list card whose rows stand in as many columns as the main holds, under the DAY they happened on; the SIDE the
// tray's column, holding the record's figures AS GRAPHICS (never a paragraph where a figure would do): the money of the
// entries on the face (net, in, out, every move a bar), the record by kind (ranked bars), the biggest moves on the face
// (ranked bars). The page scrolls, never a list inside itself. A row with a report opens the report tray, which slides over
// the side column and moves nothing — as it always did. Nothing removed. The numbers it was measured to are in
// docs/dev-log/2026-11-03-history-design.md.
//
// WHAT THE SIDE PRINTS, AND WHY IT IS HONEST (ledgerFigures.ts): every figure is a sum or a count over the SERVED entries'
// own movement — never the purse (the You screen's) and never a total the game keeps elsewhere. The Money card and the
// Biggest board follow the face, as the Codex's boards follow its filters; the By kind board is the record's own shape
// (every face's share of all the entries), so a face pressed LIGHTS its row rather than leaving the board one bar.
//
// ON A PHONE THE LIST COMES FIRST (the Codex's lesson, 2026-11-02): below the split the side's cards stand AFTER the entries,
// so the first row is on the first glass. The faces are the one `Segmented` under the title — a choice of four is a
// segmented control, never a drop-down.
//
// THE WEEK ON TOP (UX plan 2026-12-15, step A1; migration 0584): above the entries stands HER WEEK in two periods, This week and Last
// week: a row a fleet, Earned beside Planned, and the period's Earned over all her fleets. It is the same read and the same rows as HQ's
// fleet rows and its "Last week" tray (live/useWeek.ts `weekResult`, live/WeekRows.tsx), kept on the server, so it opens the same on any
// device. A press on a period changes the figures and nothing else: both periods hold a row a fleet, so the card keeps its height.

const FACE_ICON: Record<Exclude<Face, 'all'>, IconName> = {
  trade: 'coin',
  voyage: 'ship',
  crew: 'crew',
}
const markOf = (kind: string): IconName => {
  const face = FACE_OF[kind]
  return face === undefined ? 'ledger' : FACE_ICON[face]
}

/** How many moves the Biggest board ranks, and how many bars the Money card draws (about forty is the most that reads in a
 *  side card — SignedBars.tsx). */
const BOARD = 5
const BARS = 40

export function LedgerScreen() {
  // THE TITLE IS THE TAB'S OWN WORD (navTabs.tabWord) — the rail says History, so the screen does.
  const title = tabWord(useLocale(), '/ledger')
  const phase = useWorld((s) => s.phase)
  const fatal = useWorld((s) => s.fatal)
  if (phase === 'failed') return <WorldFailed title={title} refusal={fatal} />
  if (phase !== 'ready') return <WorldLoading title={title} />
  return <LedgerBody title={title} />
}

function LedgerBody({ title }: { title: string }) {
  const t = useT()
  // the entries History tells (ledgerFigures.ts `told`: a hidden part's own entries are not among them)
  const served = useWorld((s) => s.events)
  const events = useMemo(() => told(served), [served])
  const portByCode = useWorld((s) => s.portByCode)
  const nationByCode = useWorld((s) => s.nationByCode)
  const [face, setFace] = useState<Face>('all')

  const shown = useMemo(() => onFace(events, face), [events, face])
  const portName = (code: string) => portNameOf(portByCode, code)
  const nationName = (code: string) => nationNameOf(nationByCode, code)

  // the side's three readings
  const money = useMemo(() => moneyOf(shown, BARS), [shown])
  const kinds = useMemo(() => kindsOf(events), [events])
  const biggest = useMemo(() => biggestOf(shown, BOARD), [shown])

  const kindRows: RankRow[] = kinds.map((k) => ({
    id: k.kind,
    label: k.kind === 'other' ? t('history.other') : t(FACES.find((f) => f.id === k.kind)!.label),
    value: k.n,
    // the face on the glass is lit; the others stand in neutral — the board is the record's shape, the face a view of it
    tone: face === 'all' || face === k.kind ? 'accent' : 'neutral',
    note: k.sum === 0 ? undefined : formatDucatsDelta(k.sum),
  }))
  const biggestRows: RankRow[] = biggest.map(({ event, move }) => ({
    id: event.id,
    label: headline(event, portName, nationName, goodWordOf),
    value: move,
    tone: move > 0 ? 'success' : 'danger',
  }))

  // THE PAGE SCROLLS (2026-11-03, owner row 267): no `fill`, no inner scroll — the record is as tall as its entries.
  return (
    <Sheet title={title} layout="page" data-testid="ledger">
      <Segmented
        segments={FACES.map((f) => ({ id: f.id, label: t(f.label), icon: f.icon }))}
        value={face}
        onChange={setFace}
        label={title}
        className="w-fit max-w-full max-sm:w-full"
      />
      <PageSplit
        data-testid="ledger-page"
        // no `sideFirst`: on a phone the figures stand AFTER the entries — the record's purpose is the entries
        main={
          <>
            <HistoryWeek />
            <LedgerEntries events={shown} empty={events.length === 0 ? t('codex.nothingYet') : t('codex.nothingHere')} />
          </>
        }
        side={
          <>
            <Card icon="coin" title={t('history.money')} data-testid="ledger-money">
              <StatCell look="stacked" label={t('stats.netShort')} value={money.net} format={formatDucatsDelta} tone={deltaTone(money.net)} data-testid="ledger-net" />
              {/* 0609: OF WHAT. This Net is the coin in and out of the entries listed (cargo bought and not yet sold is coin out, a
                  square opened too); the week's Earned above is the profit on goods sold. Two things: the card says which it is. */}
              <p className="mt-1 break-words text-t-caption text-ink-muted" data-testid="ledger-money-of" data-entries={shown.length}>
                {t('history.moneyOf', { n: formatInt(shown.length), count: shown.length })} {t('history.moneyNotEarned')}
              </p>
              {/* IN, OUT AND THE MOVES AS MARK ROWS (visual pass 3): in and out each a bar against the larger of the two */}
              <div className="mt-3">
                <MarkRow icon="plus" label={t('history.in')} figure={<Figure value={formatDucatsDelta(money.inSum)} tone="success" />} pct={shareOf(money.inSum, Math.max(money.inSum, -money.outSum))} tone="success" />
                <MarkRow icon="minus" label={t('history.out')} figure={<Figure value={formatDucatsDelta(money.outSum)} tone="danger" />} pct={shareOf(money.outSum, Math.max(money.inSum, -money.outSum))} tone="danger" />
                <MarkRow icon="history" label={t('history.moves')} figure={<Figure value={formatInt(money.moved)} />} />
              </div>
              {money.bars.length > 0 && (
                <>
                  <SignedBars bars={money.bars} label={t('history.movesBars')} height="h-24" className="mt-5" data-testid="ledger-money-bars" />
                  <span className="mt-2 block text-t-caption text-ink-muted">{t('history.movesBars')}</span>
                </>
              )}
            </Card>
            <Card title={t('history.byKind')} data-testid="ledger-kinds">
              <RankBars rules={false} format={formatInt} empty={t('codex.nothingYet')} rows={kindRows} />
            </Card>
            <Card title={t('history.biggest')} data-testid="ledger-biggest">
              <RankBars rules={false} format={formatDucatsDelta} empty={t('history.noMoney')} rows={biggestRows} />
            </Card>
          </>
        }
      />
    </Sheet>
  )
}

/** HER WEEK IN TWO PERIODS (step A1): This week / Last week, a row a fleet (Earned beside Planned) and the period's Earned in all. */
function HistoryWeek() {
  const t = useT()
  const fleets = useWorld((s) => s.fleets)
  const week = useWeek()
  const [period, setPeriod] = useState<WeekPeriod>('this')
  const rows = weekResult(week, fleets, period)
  if (fleets.length === 0) return null
  return (
    <Card data-testid="ledger-week">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <Segmented<WeekPeriod>
          segments={[
            { id: 'this', label: t('week.thisWeek'), testid: 'ledger-week-this' },
            { id: 'last', label: t('week.lastWeek'), testid: 'ledger-week-last' },
          ]}
          value={period}
          onChange={setPeriod}
          label={t('week.week')}
        />
        <WeekSum rows={rows} className="text-t-heading font-bold text-ink" data-testid="ledger-week-sum" data-period={period} />
      </div>
      <WeekRows rows={rows} rowTestId="ledger-week-row" />
    </Card>
  )
}

/** THE ENTRIES, ONE LIST (owner 2026-12-01: HQ's While away opens its records as History draws them, no second row): the entries under their
 *  day, each a row, and the report tray a row with a report opens. History draws it over the face's entries; HQ's away sheet over the
 *  entries since she last pressed OK. `controls`: what stands under the title (the away sheet's Older / Newer). */
export function LedgerEntries({
  events,
  empty,
  controls,
  over = false,
  ...rest
}: {
  events: readonly LedgerEvent[]
  empty: string
  controls?: ReactNode
  /** The list stands on a pop-up page (the away sheet): its report tray stands over that page (Tray's own `over`). */
  over?: boolean
} & { 'data-testid'?: string }) {
  const t = useT()
  const portByCode = useWorld((s) => s.portByCode)
  const nationByCode = useWorld((s) => s.nationByCode)
  const [open, setOpen] = useState<LedgerEvent | null>(null)
  const [detent, setDetent] = useState<TrayDetent>('closed')
  const portName = (code: string) => portNameOf(portByCode, code)
  const nationName = (code: string) => nationNameOf(nationByCode, code)
  const fights = open === null ? [] : payloadFights(open.payload)
  // the entries under their day (one date per group, spanning the card's columns). THE GAME'S DAY AND HOUR, as the top bar says them
  // (owner row 406, Leg 0: History was stamped with the real date, "Dec 7, 2026", under a bar that read "19 Nov 1508")
  const days = useMemo(() => byDay(events, formatGameToday), [events])
  const show = (event: LedgerEvent) => {
    setOpen(event)
    setDetent('half')
  }
  return (
    <>
      <ListPanel look="card" columns="fit" icon="ledger" title={t('history.entries')} count={formatInt(events.length)} controls={controls} data-testid={rest['data-testid'] ?? 'ledger-list'}>
        {events.length === 0 ? (
          <Row label={empty} tone="muted" hairline={false} />
        ) : (
          days.map((group) => (
            <Fragment key={group.day}>
              {/* THE DAY SPANS THE CARD'S COLUMNS (ListHeading), as a kind heading does in the Codex */}
              <ListHeading data-testid="ledger-day">{group.day}</ListHeading>
              {group.rows.map((event) => {
                const atMs = Date.parse(event.at)
                const report = payloadLines(event.payload)
                return (
                  <Row
                    key={event.id}
                    data-testid="ledger-row"
                    data-kind={event.kind}
                    mark={<IconDisc name={markOf(event.kind)} />}
                    label={headline(event, portName, nationName, goodWordOf)}
                    value={movement(event.ducats_delta)}
                    chevron={report.length > 0}
                    onClick={report.length > 0 ? () => show(event) : undefined}
                    hairline={false}
                  >
                    <span className="block text-t-caption tabular-nums text-ink-faint">{Number.isFinite(atMs) ? formatGameClock(atMs) : '--:--'}</span>
                  </Row>
                )
              })}
            </Fragment>
          ))
        )}
      </ListPanel>
      {/* over a pop-up page the report is the layer opened last: Escape closes it first, the page second */}
      {open !== null && detent !== 'closed' && over && <BackLayer onClose={() => setDetent('closed')} />}
      {open !== null && (
        <Tray detent={detent} onDetentChange={setDetent} title={headline(open, portName, nationName, goodWordOf)} over={over} data-testid="ledger-report">
          <div className="space-y-3 pb-2">
            {payloadLines(open.payload).map((line, i) => {
              const fight = fights.find((f) => f.line === i)
              // 0602: a calm held to no hours says nothing (headline.ts `saysNothing`); a day with a fight under it is always drawn
              if (!fight && saysNothing(line)) return null
              return (
                <div key={i}>
                  <p className="text-t-label text-ink-muted">{line}</p>
                  {/* 0353: a fight that kept its log draws its numbers; any other draws the server's sentences, as before */}
                  {fight && fight.log && <FightLog log={fight.log} loss={fight.loss} />}
                  {fight && !fight.log && fight.rounds.length > 0 && (
                    <ol data-testid="battle-report" className="mt-2 space-y-1 border-l border-edge pl-3">
                      {fight.rounds.map((round, j) => (
                        <li key={j} className="text-t-caption text-ink-muted">
                          {round}
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              )
            })}
          </div>
        </Tray>
      )}
    </>
  )
}

function movement(delta: number | null) {
  if (delta === null) return undefined
  const rounded = Math.round(delta)
  if (rounded === 0) return <Figure value="0" tone="faint" />
  return <Figure value={`${rounded > 0 ? '+' : MINUS}${formatInt(Math.abs(rounded))}`} tone={rounded > 0 ? 'success' : 'danger'} />
}
