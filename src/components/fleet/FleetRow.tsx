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
// PURE PROPS. The design system knows nothing above it (tests/sections.spec.ts): the screen that draws her reads the world, asks
// `fleetLine` and hands this file what to print. Her state is the SERVED one (docs/STATS_ONE_COUNT.md): the card's `state` comes from
// the served worker row, and nothing here derives a second one.
//
// A FIXED SHAPE: the card's task line is one height whatever she is doing, so a read that changes it moves nothing.

/** The one line, as the screen hands it over. */
export interface FleetLineProps {
  /** The domain's line (`fleetLine`): its plain words, or the same pieces with each place a link. A screen may stand a flag before it. */
  line: ReactNode
  /** She is in a battle: the line reads as a warning. */
  battle: boolean
  /** At sea, where a read serves it: the name of the city she left. A cell of its own beside the line, never inside it. */
  from?: string | null
}

/** THE LINE: what she is doing, and beside it the city she left where one is served. */
export function FleetLineText({ line, battle, from, fleetId, className = '' }: FleetLineProps & { fleetId: string; className?: string }) {
  const t = useT()
  return (
    <span className={`inline-flex min-w-0 max-w-full flex-wrap items-baseline gap-x-2 ${className}`}>
      <span className={`min-w-0 break-words tabular-nums ${battle ? 'text-warning' : ''}`} data-testid="fleet-line" data-fleet-id={fleetId}>
        {line}
      </span>
      {from && (
        <span className="min-w-0 break-words text-ink-muted" data-testid="fleet-from">
          {t('fleets.from', { city: from })}
        </span>
      )}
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
  return (
    <Row
      mark={p.mark}
      label={<Clip className={p.lead ? 'font-name text-t-heading font-bold text-ink' : undefined}>{p.name}</Clip>}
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
      <FleetLineText line={p.line} battle={p.battle} from={p.from} fleetId={p.fleetId} className={p.lead ? 'text-t-label text-ink-muted' : 'text-t-caption text-ink-faint'} />
      {p.children}
    </Row>
  )
}

function FleetCardRow(p: CardProps) {
  const t = useT()
  const hasShips = p.ships.length > 0
  const line = <FleetLineText line={p.line} battle={p.battle} from={p.from} fleetId={p.fleetId} className="text-t-body text-ink" />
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
          <div className="flex min-h-11 min-w-0 items-center gap-2.5" data-testid="fleet-task" data-berth={p.state}>
            {!hasShips ? (
              <span className="text-t-body text-ink-muted">{t('fleets.noShips')}</span>
            ) : p.passage ? (
              // at sea: the one line, and under it how far along (the two stand inside the line's one height)
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                {line}
                <Bar pct={(p.passage.fraction ?? 0) * 100} tone="info" label={t('fleets.howFar')} />
              </span>
            ) : (
              <>
                <span className="flex min-w-0 flex-1 items-center">{line}</span>
                {p.onSend && (
                  <Button variant="primary" className="shrink-0 gap-2" onClick={p.onSend} data-testid="fleet-send-open">
                    <Icon name="sailing" size={18} />
                    {t('fleets.send')}
                  </Button>
                )}
              </>
            )}
          </div>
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
