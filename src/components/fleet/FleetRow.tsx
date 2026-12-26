import type { ReactNode } from 'react'
import { Bar, Button, Clip, FleetPicture, FOLD, FoldArea, FoldMark, Icon, JETTY_CARD_CLASS, Row, type BarTone, type BerthState, type IconName, type RowTone } from '../ui'
import { useT } from '../../lib/i18n'
import type { FleetView } from '../../lib/rpc'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE FLEET ROW: ONE FLEET, ONE ROW, ONE LINE OF WORDS (UX plan 2026-12-15, slices B8 and A2; PLAN sections 7 and 8)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// WHAT A FLEET IS DOING IS DRAWN HERE AND NOWHERE ELSE. The words are the domain's one line (domain/fleet/fleetLine.ts: where she is
// and the countdown beside it); this file is the one place they are put on the glass, in three sizes of the same thing:
//   `FleetRow size="card"`     Fleets: her picture (the press that opens her tray), the line, Send, Hold / Hull / Supplies
//   `FleetRow size="compact"`  a list of fleets (HQ's week, the Map's corner, a city's incoming, HQ with no city): her name, the line
//                              under it, and the screen's own right-hand cell (Send, a chevron, nothing)
//   `FleetLineText`            under a title that already carries her name (a Cargo block, her Map tray, Send, her orders, Trade)
// A fleet in one state reads the same words in all of them (tests/fleet.oneLine.spec.ts): every line is `data-testid="fleet-line"`.
//
// THE LINE, AND BESIDE IT ITS NOTES AND THE CITY SHE LEFT. The line is where she is and, at sea, when she arrives. What else is
// counting (a battle, the navy, her peace, her port time, a repair) is a NOTE, a cell of its own (`fleet-note`); the city she left,
// where a read serves it, is another (`fleet-from`). A cell never breaks inside itself; the cells wrap as whole cells.
//
// A FIXED SHAPE (review of #1035: the card's 44-px task box was 58 to 80 px with a long name, a battle or her peace). A place that
// must not move keeps the room of its longest real case from the first frame (`lines`, and the card's three rows), so a fleet that
// leaves, lands, fights or is given peace changes no box (tests/fleet.lineHeight.spec.ts feeds the longest names and every note).
//
// PURE PROPS. The design system knows nothing above it (tests/sections.spec.ts): the screen that draws her reads the world, asks
// `fleetLine` and hands this file what to print. Her state is the SERVED one (docs/STATS_ONE_COUNT.md): the card's `state` comes from
// the served worker row, and nothing here derives a second one.

/** The one line, as the screen hands it over. */
export interface FleetLineProps {
  /** The domain's line (`fleetLine`): its plain words, or the same pieces with each place a link. A screen may stand a flag before it. */
  line: ReactNode
  /** She is in a battle: the line reads as a warning. */
  battle: boolean
  /** What else is counting (`fleetLine(...).notes`), each a cell of its own beside the line. */
  notes?: readonly string[]
  /** At sea, where a read serves it: the name of the city she left. A cell of its own beside the line, never inside it. */
  from?: string | null
}

/** The room a place keeps for the line's cells, in 20-px lines: its longest real case, held from the first frame. */
const LINES = { 2: 'min-h-10', 3: 'min-h-15' } as const

/** THE NOTES: what else is counting beside her arrival, each a whole cell. */
export function FleetNoteText({ notes, battle, className = '' }: { notes: readonly string[]; battle: boolean; className?: string }) {
  return (
    // the notes' own slot, there from the first frame (it has no box of its own: its cells are the row's)
    <span className="contents" data-testid="fleet-notes">
      {notes.map((n, i) => (
        <span key={i} className={`whitespace-nowrap tabular-nums ${battle ? 'text-warning' : ''} ${className}`} data-testid="fleet-note">
          {n}
        </span>
      ))}
    </span>
  )
}

/** THE CITY SHE LEFT, where a read serves it. */
function FleetFromText({ from, className = '' }: { from: string; className?: string }) {
  const t = useT()
  return (
    <span className={`min-w-0 break-words text-ink-muted ${className}`} data-testid="fleet-from">
      {t('fleets.from', { city: from })}
    </span>
  )
}

/** THE LINE: what she is doing; beside it what else is counting, and the city she left where one is served.
 *  `lines`: the place keeps that many lines from the first frame (a fixed shape). `part`: Trade's phone strip prints the line's clock
 *  alone, the bar above it having said where (`fleet-clock`). */
export function FleetLineText({
  line,
  battle,
  notes,
  from,
  fleetId,
  className = '',
  lines,
  part = 'line',
}: FleetLineProps & { fleetId: string; className?: string; lines?: keyof typeof LINES; part?: 'line' | 'clock' }) {
  return (
    <span className={`inline-flex min-w-0 max-w-full flex-wrap content-start items-baseline gap-x-2 ${lines ? `w-full leading-5 ${LINES[lines]}` : ''} ${className}`}>
      <span className={`min-w-0 break-words tabular-nums ${battle ? 'text-warning' : ''}`} data-testid={part === 'line' ? 'fleet-line' : 'fleet-clock'} data-fleet-id={fleetId}>
        {line}
      </span>
      {/* a screen that prints her notes in a cell of its own (HQ: beside her figures) hands none here, and no slot is drawn */}
      {notes !== undefined && <FleetNoteText notes={notes} battle={battle} />}
      {from && <FleetFromText from={from} />}
    </span>
  )
}

/** One of the three meters: the figure printed, the bar's fill (undefined: no bar served, the space is held) and its tone. */
export interface FleetMeter {
  figure: string
  pct: number | undefined
  tone: BarTone
}

interface CardProps extends FleetLineProps {
  size: 'card'
  fleetId: string
  name: string
  ships: FleetView['ships']
  state: BerthState
  hour: number
  wide: boolean
  /** Her tray is open (her picture is the press that opens it; a press again closes it). Her name is then the tray's title and the
   *  plate drops it, so it is on the glass once. */
  open: boolean
  onOpen: () => void
  /** At sea: how far along (0 to 1, null: not served), drawn as a bar under the line. Null in port. */
  passage: { fraction: number | null } | null
  /** Present while she can sail: the Send press. */
  onSend: (() => void) | null
  /** Present while she is at sea: the same Send, opened to plan her next stop (it runs when she lands). */
  onNext?: (() => void) | null
  /** What the screen stands under her line while something at sea asks her (0597: a storm met, live/StormAhead.tsx). It draws
   *  nothing, and takes no room, while nothing asks. */
  under?: ReactNode
  hold: FleetMeter
  hull: FleetMeter
  supplies: FleetMeter
}

interface CompactProps extends FleetLineProps {
  size: 'compact'
  fleetId: string
  /** Her name, as the screen prints it (plain, or a link to her on the chart). */
  name: ReactNode
  /** The row leads a block of its own (HQ's week): her name is a heading. In a list it is a label. */
  lead?: boolean
  /** Her silhouette, where a list draws one. */
  mark?: ReactNode
  /** THE SCREEN'S OWN RIGHT-HAND CELL (PLAN section 8): Send on HQ. */
  end?: ReactNode
  /** A press on the row (it selects or opens her); a row that carries a control of its own has none. */
  onPress?: () => void
  chevron?: boolean
  tone?: RowTone
  hairline?: boolean
  /** She is the one selected: a brass wash and a brass bar at her left edge, as the chart rings her. */
  selected?: boolean
  className?: string
  /** What the screen says under her line (HQ: her stops and her week's figures). */
  children?: ReactNode
  'data-testid'?: string
}

export type FleetRowProps = CardProps | CompactProps

export function FleetRow(p: FleetRowProps) {
  return p.size === 'card' ? <FleetCardRow {...p} /> : <FleetCompactRow {...p} />
}

function FleetCompactRow(p: CompactProps) {
  // A LEAD ROW IS A HEADING, NOT A LIST ROW (HQ's week: the block it leads is the list item, with its own padding). Her name on the
  // heading's own line, the line under it, the screen's cell at the right: 48 px beside Send, as it stood before this slice. Drawn
  // on the list `Row` it took that row's 52-px floor and 8 px above and below, HQ grew 12 px a fleet and "Last week" left the
  // phone's glass (tests/hq.weekNews.spec.ts, red on CI at 5c2419df).
  if (p.lead) {
    return (
      <div className={`flex min-w-0 items-start gap-3 ${p.className ?? ''}`} data-fleet-id={p.fleetId} data-testid={p['data-testid']}>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <Clip className="font-name text-t-heading font-bold text-ink">{p.name}</Clip>
          <FleetLineText line={p.line} battle={p.battle} notes={p.notes} from={p.from} fleetId={p.fleetId} className="min-h-5 text-t-label text-ink-muted" />
          {p.children}
        </div>
        {p.end !== undefined && <span className="flex shrink-0">{p.end}</span>}
      </div>
    )
  }
  return (
    <Row
      mark={p.mark}
      label={<Clip>{p.name}</Clip>}
      value={p.end}
      end={p.end !== undefined}
      chevron={p.chevron}
      tone={p.tone}
      hairline={p.hairline}
      onClick={p.onPress}
      className={`${p.selected ? 'bg-accent-soft shadow-[inset_3px_0_0_var(--color-accent)]' : ''} ${p.className ?? ''}`}
      aria-current={p.selected ? 'true' : undefined}
      data-selected={p.selected ? 'true' : undefined}
      data-fleet-id={p.fleetId}
      data-testid={p['data-testid']}
    >
      <FleetLineText line={p.line} battle={p.battle} notes={p.notes} from={p.from} fleetId={p.fleetId} className="text-t-caption text-ink-faint" />
      {p.children}
    </Row>
  )
}

function FleetCardRow(p: CardProps) {
  const t = useT()
  const hasShips = p.ships.length > 0
  return (
    <FoldArea name={`fleet-${p.fleetId}`} className={JETTY_CARD_CLASS}>
      <article className="flex min-w-0 flex-col" data-testid="fleet-card" data-fleet-id={p.fleetId} data-fleet-name={p.name} data-berth={p.state}>
        {/* HER PICTURE IS THE PRESS that opens her tray */}
        <button
          type="button"
          onClick={p.onOpen}
          {...FOLD}
          data-fold-still=""
          aria-expanded={p.open}
          className="relative block w-full text-left outline-offset-[-3px]"
          data-testid="fleet-row"
        >
          <FleetPicture place="card" size={p.wide ? 'tall' : 'band'} hour={p.hour} name={p.name} ships={p.ships} state={p.state} nameless={p.open} data-testid="fleet-picture" />
          <span className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-chip bg-night-deep/80 text-ink" data-testid="fleet-row-mark">
            <FoldMark />
          </span>
        </button>
        <div className="flex flex-col gap-3 px-3 pb-3 pt-2 lg:gap-4 lg:px-4 lg:pb-4">
          {/* ONE HEIGHT IN EVERY STATE: three rows of their own, the line, its notes, and the city she left with how far along she
              is. Each holds its longest real case on one line at 390, so nothing here grows when she fights or is given peace. */}
          <div className="flex h-17 min-w-0 items-center gap-2.5" data-testid="fleet-task" data-berth={p.state}>
            {!hasShips ? (
              <span className="text-t-body text-ink-muted">{t('fleets.noShips')}</span>
            ) : (
              <>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="flex h-6 min-w-0 items-center text-t-body text-ink">
                    <FleetLineText line={p.line} battle={p.battle} fleetId={p.fleetId} className="flex-nowrap whitespace-nowrap" />
                  </span>
                  {/* AT SEA THERE IS A PRESS TOO (2026-12-27; the play test: one ship, nine minutes at sea, nothing to press): her next
                      stop, planned in the one Send while she sails. It stands beside the two lower rows (20 + 24 px, a press's 44), so
                      the line above keeps the row's whole width and the box its height. */}
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="flex h-5 min-w-0 items-center gap-x-2 text-t-caption text-ink-muted">
                        <FleetNoteText notes={p.notes ?? []} battle={p.battle} />
                      </span>
                      <span className="flex h-6 min-w-0 items-center gap-x-2 text-t-caption">
                        {p.from && <FleetFromText from={p.from} className="shrink-0 whitespace-nowrap" />}
                        {p.passage && <Bar pct={(p.passage.fraction ?? 0) * 100} tone="info" label={t('fleets.howFar')} className="min-w-12 flex-1" />}
                      </span>
                    </span>
                    {p.passage && p.onNext && (
                      <Button variant="secondary" size="sm" className="shrink-0" onClick={p.onNext} data-testid="fleet-send-next">
                        {t('fleets.next')}
                      </Button>
                    )}
                  </span>
                </span>
                {!p.passage && p.onSend && (
                  <Button variant="primary" className="shrink-0 gap-2" onClick={p.onSend} data-testid="fleet-send-open">
                    <Icon name="sailing" size={18} />
                    {t('fleets.send')}
                  </Button>
                )}
              </>
            )}
          </div>
          {hasShips && p.under}
          {hasShips && (
            <div className={`grid gap-3 border-t border-edge pt-3 ${p.wide ? 'grid-cols-1 gap-4' : 'grid-cols-3'}`} data-testid="fleet-row-bars">
              <Meter icon="hold" word={t('fleets.hold')} m={p.hold} wide={p.wide} testid="fleet-meter-hold" />
              <Meter icon="hull" word={t('fleets.hullSum')} m={p.hull} wide={p.wide} testid="fleet-meter-hull" />
              <Meter icon="cask" word={t('fleets.supplies')} m={p.supplies} wide={p.wide} testid="fleet-meter-supplies" />
            </div>
          )}
        </div>
      </article>
    </FoldArea>
  )
}

function Meter({ icon, word, m, wide, testid }: { icon: IconName; word: string; m: FleetMeter; wide: boolean; testid: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5" data-testid={testid}>
      <span className="flex min-w-0 items-center gap-1.5 text-ink-muted" title={word}>
        <Icon name={icon} size={16} className="shrink-0" />
        {wide && <span className="text-t-label text-ink-muted">{word}</span>}
        <span className={`whitespace-nowrap text-t-label font-semibold tabular-nums text-ink ${wide ? 'ml-auto text-t-body' : ''}`}>{m.figure}</span>
      </span>
      {m.pct !== undefined ? <Bar pct={m.pct} tone={m.tone} size={wide ? 'tall' : 'md'} label={`${word} ${m.figure}`} /> : <span className="h-2.5" aria-hidden />}
    </div>
  )
}
