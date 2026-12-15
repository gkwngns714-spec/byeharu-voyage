import type { ReactNode } from 'react'
import { Bar, Button, FleetPicture, FOLD, FoldArea, FoldMark, Icon, JETTY_CARD_CLASS, type BarTone, type BerthState, type IconName } from '../ui'
import { useT } from '../../lib/i18n'
import type { FleetView } from '../../lib/rpc'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE FLEET ROW: ONE FLEET, ONE ROW (UX plan 2026-12-15, slice B8; PLAN section 7 "Fleets" and section 8)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// Her name (on her picture, once), where she is, when she arrives, Hold / Hull / Supplies, and Send. Nothing else: no ship rows, no top
// cargo, no income. Pressing her picture opens her tray (her ships and Rename); Send opens the one Send (live/openSend.ts).
//
// PURE PROPS. The design system knows nothing above it (tests/sections.spec.ts): the screen that draws her reads the world and hands
// this row what to print (features/fleets/FleetCard.tsx). Her state is the SERVED one (docs/STATS_ONE_COUNT.md): `state` comes from the
// served worker row, and nothing here derives a second one.
//
// A FIXED SHAPE: the task line is one height whatever she is doing, so a read that changes it moves nothing.

/** One of the three meters: the figure printed, the bar's fill (undefined: no bar served, the space is held) and its tone. */
export interface FleetMeter {
  figure: string
  pct: number | undefined
  tone: BarTone
}

export interface FleetRowProps {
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
  /** Where she lies, drawn as the screen likes (a flag and a city's name), or the sea's words. */
  where: ReactNode
  /** At sea: the city she left, the city she is bound for, and how far along (0 to 1, null: not served). */
  sea: { from: string | null; to: ReactNode; fraction: number | null } | null
  /** When she arrives, or the moment she comes free ("due", "3h 20m"). */
  due: string | null
  /** The due word reads warning while she is in a battle. */
  battle: boolean
  /** Present while she can sail: the Send press. */
  onSend: (() => void) | null
  hold: FleetMeter
  hull: FleetMeter
  supplies: FleetMeter
}

export function FleetRow(p: FleetRowProps) {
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
          <div className="flex min-h-11 min-w-0 items-center gap-2.5" data-testid="fleet-task" data-berth={p.state}>
            {!hasShips ? (
              <span className="text-t-body text-ink-muted">{t('fleets.noShips')}</span>
            ) : p.sea ? (
              <>
                {p.sea.from && <span className="shrink-0 text-t-label text-ink">{p.sea.from}</span>}
                <Bar pct={(p.sea.fraction ?? 0) * 100} tone="info" label={t('fleets.howFar')} className="min-w-12 flex-1" />
                <span className="shrink-0 text-t-label text-ink">{p.sea.to}</span>
                {p.due && <span className={`shrink-0 text-t-body font-semibold tabular-nums ${p.battle ? 'text-warning' : 'text-info'}`}>{p.due}</span>}
              </>
            ) : (
              <>
                <span className="flex min-w-0 flex-1 items-center gap-2 text-t-body text-ink">
                  {p.where}
                  {p.due && <span className={`shrink-0 text-t-caption tabular-nums ${p.battle ? 'text-warning' : 'text-ink-muted'}`}>{p.due}</span>}
                </span>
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
