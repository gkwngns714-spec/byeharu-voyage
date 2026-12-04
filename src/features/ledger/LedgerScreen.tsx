import { Fragment, useMemo, useState, type ReactNode } from 'react'
import {
  Crate,
  Desk,
  DeskGroup,
  DeskRows,
  Figure,
  IconDisc,
  PageSplit,
  PaperFold,
  Plate,
  RankBars,
  Row,
  Segmented,
  Sheet,
  SignedBars,
  StatCell,
  deltaTone,
  togglePaperFold,
  useWide,
  type IconName,
  type RankRow,
} from '../../components/ui'
import { MINUS, formatClock, formatDate, formatDucatsDelta, formatInt } from '../../lib/format'
import { goodWordOf, nationNameOf, portNameOf, useWorld } from '../../live/worldStore'
import type { LedgerEvent } from '../../lib/rpc'
import { WorldFailed, WorldLoading } from '../../live/WorldGate'
import { PortLead } from '../../live/PortLead'
import { headline, payloadFights, payloadLines } from './headline'
import { FightLog } from '../../live/FightLog'
import { FACES, FACE_OF, biggestOf, byDay, kindsOf, moneyOf, onFace, type Face } from './ledgerFigures'
import { useLocale, useT } from '../../lib/i18n'
import { tabWord } from '../../app/navTabs'

// HISTORY, THE COMPANY'S BOOK (renewal 2026-12-03, docs/design/renewal-2026-12-03/b-port.md; the owner: "make this game like
// actual game in design ... change everything").
//
// THE PICTURE LEADS: the roadstead under the hour's sky (`PortLead`), and on its plates the money of the entries on the face: in,
// out, how many moved money. THE DESK is beside it on a wide glass and under the entries on a phone: the face's net as the one
// big figure over every move as a bar, the record by kind and the biggest moves as thick bars. No box stands round any of it.
// THE ENTRIES are rows of the page under the day they happened on, a crate before a trade. A row with a report UNFOLDS ITS PAPER
// under itself (`PaperFold`): one history step, Back or a second press closes it, nothing above it moves and nothing covers the tab bar.
// The page scrolls; no list scrolls inside itself and nothing follows the scroll.
//
// WHAT THE FIGURES ARE (ledgerFigures.ts): every one is a sum or a count over the SERVED entries' own movement, never the purse
// and never a total the game keeps elsewhere. The plates, the net and the Biggest bars follow the face; By kind is the record's
// own shape, so a face pressed lights its bar.

const FACE_ICON: Record<Exclude<Face, 'all'>, IconName> = {
  trade: 'coin',
  voyage: 'ship',
  crew: 'crew',
}
const markOf = (kind: string): IconName => {
  const face = FACE_OF[kind]
  return face === undefined ? 'ledger' : FACE_ICON[face]
}

/** How many moves the Biggest board ranks, and how many bars the Money block draws (about forty is the most that reads in a
 *  desk block — SignedBars.tsx). */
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
  const events = useWorld((s) => s.events)
  const portByCode = useWorld((s) => s.portByCode)
  const nationByCode = useWorld((s) => s.nationByCode)
  const [face, setFace] = useState<Face>('all')
  const wide = useWide()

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

  // THE PICTURE: across a phone it leads the page; on a wide glass it heads the desk's column
  const lead = (
    <PortLead label={t('history.money')} data-testid="ledger-lead">
      <Plate label={t('history.in')} data-testid="ledger-in">
        <span className="text-success">{formatDucatsDelta(money.inSum)}</span>
      </Plate>
      <Plate label={t('history.out')} data-testid="ledger-out">
        <span className="text-danger">{formatDucatsDelta(money.outSum)}</span>
      </Plate>
      <Plate label={t('history.moves')} data-testid="ledger-moves">
        {formatInt(money.moved)}
      </Plate>
    </PortLead>
  )
  return (
    <Sheet title={title} layout="page" data-testid="ledger">
      <Segmented
        segments={FACES.map((f) => ({ id: f.id, label: t(f.label), icon: f.icon }))}
        value={face}
        onChange={setFace}
        label={title}
        className="w-fit max-w-full max-sm:w-full"
      />
      {!wide && lead}
      <PageSplit
        data-testid="ledger-page"
        // on a phone the desk stands AFTER the entries: the record's purpose is the entries
        main={<LedgerEntries events={shown} empty={events.length === 0 ? t('codex.nothingYet') : t('codex.nothingHere')} />}
        side={
          <>
            {wide && lead}
            <Desk icon="coin" title={t('history.money')} data-testid="ledger-money">
              <StatCell look="stacked" label={t('stats.netShort')} value={money.net} format={formatDucatsDelta} tone={deltaTone(money.net)} data-testid="ledger-net" />
              {money.bars.length > 0 && <SignedBars bars={money.bars} label={t('history.movesBars')} height="h-24" className="mt-4" data-testid="ledger-money-bars" />}
            </Desk>
            <Desk icon="ledger" title={t('history.byKind')} data-testid="ledger-kinds">
              <RankBars rules={false} format={formatInt} empty={t('codex.nothingYet')} rows={kindRows} />
            </Desk>
            <Desk icon="scales" title={t('history.biggest')} data-testid="ledger-biggest">
              <RankBars rules={false} format={formatDucatsDelta} empty={t('history.noMoney')} rows={biggestRows} />
            </Desk>
          </>
        }
      />
    </Sheet>
  )
}

/** THE ENTRIES, ONE LIST (owner 2026-12-01: HQ's While away opens its records as History draws them, no second row): the entries under
 *  their day, each a row, and under a row with a report the paper it unfolds into. History draws it over the face's entries; HQ's away
 *  sheet over the entries since she last pressed OK. `controls`: what stands under the heading (the away sheet's Older / Newer). */
export function LedgerEntries({
  events,
  empty,
  controls,
  ...rest
}: {
  events: readonly LedgerEvent[]
  empty: string
  controls?: ReactNode
  /** Was: the report tray stands over a pop-up page. The report is a fold in the list now and needs no telling; the away sheet
   *  (src/app/AwayRecords.tsx) still passes it, and it is read by nothing. */
  over?: boolean
} & { 'data-testid'?: string }) {
  const t = useT()
  const portByCode = useWorld((s) => s.portByCode)
  const nationByCode = useWorld((s) => s.nationByCode)
  const goods = useWorld((s) => s.snapshot?.goods)
  // WHICH ENTRY'S PAPER STANDS, by id (a read hands out new rows; an open paper survives it)
  const [openId, setOpenId] = useState<string | null>(null)
  const portName = (code: string) => portNameOf(portByCode, code)
  const nationName = (code: string) => nationNameOf(nationByCode, code)
  // the entries under their day (one date per group, spanning the list's columns)
  const days = useMemo(() => byDay(events, (atMs) => formatDate(atMs, { year: 'numeric', month: 'short', day: 'numeric' })), [events])
  /** A trade's mark is its good's crate (the entry serves the good's NAME, 0227); any other entry wears its face's glyph. */
  const mark = (event: LedgerEvent) => {
    const served = typeof event.payload.good === 'string' ? event.payload.good : null
    const good = served === null ? undefined : goods?.find((g) => g.name === served || g.code === served)
    return good ? <Crate code={good.code} category={good.category} size="sm" /> : <IconDisc name={markOf(event.kind)} />
  }
  return (
    <DeskRows icon="ledger" title={t('history.entries')} count={formatInt(events.length)} controls={controls} data-testid={rest['data-testid'] ?? 'ledger-list'}>
      {events.length === 0 ? (
        <Row label={empty} tone="muted" hairline={false} />
      ) : (
        days.map((group) => (
          // THE DAY OVER ITS OWN ENTRIES (DeskGroup), as a kind heads its goods in the Codex
          <DeskGroup key={group.day} heading={group.day} data-testid="ledger-day">
            {group.rows.map((event) => {
              const atMs = Date.parse(event.at)
              const report = payloadLines(event.payload)
              const open = openId === event.id
              const words = headline(event, portName, nationName, goodWordOf)
              return (
                <Fragment key={event.id}>
                  <Row
                    data-testid="ledger-row"
                    data-kind={event.kind}
                    mark={mark(event)}
                    label={words}
                    value={movement(event.ducats_delta)}
                    chevron={report.length > 0}
                    folds={report.length > 0 ? open : undefined}
                    onClick={report.length > 0 ? () => togglePaperFold(open, () => setOpenId(event.id)) : undefined}
                  >
                    <span className="block text-t-caption tabular-nums text-ink-faint">{Number.isFinite(atMs) ? formatClock(atMs) : '--:--'}</span>
                  </Row>
                  {/* the paper is named by her fleet where the entry has one (the row above says the rest), else by the entry's own words */}
                  {open && <Report event={event} name={typeof event.payload.fleet === 'string' ? event.payload.fleet : words} onClose={() => setOpenId(null)} />}
                </Fragment>
              )
            })}
          </DeskGroup>
        ))
      )}
    </DeskRows>
  )
}

/** AN ENTRY'S REPORT, ON ITS PAPER: the served sentences, and under a fight's line its numbers (0353) or its rounds. */
function Report({ event, name, onClose }: { event: LedgerEvent; name: string; onClose: () => void }) {
  const fights = payloadFights(event.payload)
  return (
    <PaperFold name={name} trailing={movement(event.ducats_delta)} onClose={onClose} data-testid="ledger-report">
      <div className="space-y-3">
        {payloadLines(event.payload).map((line, i) => {
          const fight = fights.find((f) => f.line === i)
          return (
            <div key={i}>
              <p className="text-t-label text-ink">{line}</p>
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
    </PaperFold>
  )
}

function movement(delta: number | null) {
  if (delta === null) return undefined
  const rounded = Math.round(delta)
  if (rounded === 0) return <Figure value="0" tone="faint" />
  return <Figure value={`${rounded > 0 ? '+' : MINUS}${formatInt(Math.abs(rounded))}`} tone={rounded > 0 ? 'success' : 'danger'} />
}
