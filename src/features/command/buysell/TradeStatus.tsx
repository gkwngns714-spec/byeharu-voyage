import { Bar } from '../../../components/ui'
import { fleetLine } from '../../../domain/fleet'
import { FleetLineText, FleetNoteText } from '../../../components/fleet'
import { routeOfFleet, routeStateWord } from '../../../domain/route'
import { PortFlag } from '../../../live/PortFlag'
import { portNameOf, useWorld } from '../../../live/worldStore'
import { useShellState } from '../../../app/shellState'
import type { FleetView } from '../../../lib/rpc'
import { useT } from '../../../lib/i18n'
import { useTradeCity } from './tradeCity'

// WHERE SHE IS, ON TRADE (2026-11-11, the trade-flow slice; docs/dev-log/2026-11-11-trade-flow-1.md).
//
// At sea the Trade screen said nothing of the passage: it opened the market of the harbour her leg ended at (a stop for
// supplies on the way), named it "Not docked", and drew every card "Cargo full". One line says it now:
//
//   in port     Lisbon
//   under way   to Yeosu · 4m                          and a bar of the miles sailed
//               (a far trip, on a leg to a stop:)  to Saint-Louis · 4m  then Yeosu
// THE LINE IS THE ONE EVERY SCREEN PRINTS FOR HER (UX plan 2026-12-15, item A2: domain/fleet `fleetLine`, drawn by the kit's
// `FleetLineText`), so Trade, HQ, Fleets, Cargo and the Map say the same words. Trade's own cell beside it is the city her trip ends
// at, when that is past the stop she is sailing to ("then Yeosu").
//
// ONE CLOCK (review 2026-12-06, desktop #4 / phone #7): the line used to print the real wall-clock instant beside the countdown
// ("arrives 02:20 · 4m") under a top bar that shows the GAME's clock ("03:13"), so an arrival read as earlier than now. Only the time
// left is printed now; the game clock in the top bar is the one clock on screen.
//
// NOTHING HERE IS A SECOND READING. Which state she is in, the words "to X" and the clock are the one line's (the served arrival
// instant of the leg she is on); the bar is its `fraction`, the two served distances. The DESTINATION is the one thing
// the voyage does not name on a far trip: `useTradeCity` reads it from her own queue (`boundFor`, domain/order), and the
// board opens on the same city. The arrival at a far destination is not served, so it is not printed: on a leg to a stop
// the clock stands beside the stop it belongs to.
//
// HER HOLD IS NOT REPEATED HERE: the desk's strip prints it beside this line (FleetStrip.tsx), and the owner's rule on this
// face is one readout, one home (2026-10-31: no duplicate info).
//
// TWO PLACES, ONE COMPONENT, NO LINE OF THE PHONE'S GLASS:
//   wide     a strip at the head of Trade's left pane (40 px in both states, so nothing under it moves when she leaves or lands).
//   compact  the phone: two small lines at the right of her name, in the 44-px row the fleet picker already has
//            (CommandScreen.tsx, FleetStrip's `trailing`). The owner's one-page law (tests/onepage.spec.ts: the tab's own
//            sheet never scrolls) leaves the Trade face 22 px at 390×844, and a strip of its own is 48. (Whose goods the board
//            shows is the lit city chip's to say: UX plan 2026-12-15, "Not docked" on the wrong city went.)
//
// HER ROUTE, WHERE SHE IS SHOWN (2026-11-16, the content plan's slice B): a fleet that runs a standing route says so here,
// `On route · Next lap 18:31`, in the route's own words (domain/route `routeStateWord`, as the Route row prints them). The
// wide strip gives it a line of its own; on a phone it is the second line in port when there is one (both stand in the same fixed 40 px, so neither moves anything). At sea on a phone the passage line keeps
// the room; the Route row below says the same.

export function TradeStatus({ fleet, compact = false, fill = false }: { fleet: FleetView; compact?: boolean; fill?: boolean }) {
  const t = useT()
  const { nowMs } = useShellState()
  const portByCode = useWorld((s) => s.portByCode)
  const book = useWorld((s) => s.routes)
  const { dest } = useTradeCity(fleet)
  const nameOf = (code: string) => portNameOf(portByCode, code)
  const said = fleetLine(fleet, nameOf, nowMs)
  const w = said.where
  const fraction = said.fraction
  // THE PHONE'S STRIP SAYS WHEN, THE BAR ABOVE IT SAYS WHERE (review of #1035: the whole line stood in this 40-px box and was 54 to
  // 72 px with a long name). Trade's top bar prints where she is bound in the line's own words (CommandScreen `TradePlace`), so the
  // strip beside her name prints the line's clock and its notes and no place a second time: two lines at most, whatever she is doing.
  const phone = compact && !fill
  const words = phone ? (
    w.kind === 'sailing' ? (
      <FleetLineText part="clock" line={said.arrive} battle={said.battle} notes={said.notes} fleetId={fleet.id} className="justify-end" />
    ) : (
      <FleetNoteText notes={said.notes} battle={said.battle} />
    )
  ) : (
    <FleetLineText line={said.text} battle={said.battle} notes={said.notes} fleetId={fleet.id} />
  )
  // `fill` (the desk's left pane, 2026-12-03): the compact lines across the whole pane, from its left edge, so a second line that comes or
  // goes changes no box
  const box = compact
    ? fill
      ? 'relative flex h-10 w-full min-w-0 flex-col items-start justify-center pb-1 text-left'
      : 'relative ml-auto flex h-10 w-max min-w-16 max-w-38 shrink-0 flex-col items-end justify-center pb-1 text-right'
    : 'mb-2 flex min-h-10 flex-col justify-center gap-1 rounded-md bg-surface-2 px-3 py-1'
  const line = compact ? `flex max-w-full flex-wrap items-baseline ${fill ? 'justify-start' : 'justify-end'} gap-x-1.5 text-t-caption text-ink` : 'flex flex-wrap items-baseline gap-x-2 text-t-label text-ink'
  const bar = compact ? 'absolute inset-x-0 bottom-0' : ''
  const route = book?.enabled ? routeOfFleet(book, fleet.id) : null
  const routeLine = (cls: string) =>
    route ? (
      <span className={`${cls} text-ink-muted`} data-testid="trade-status-route" data-state={route.state}>
        {t('domain.onRoute')} · {routeStateWord(route, portByCode)}
      </span>
    ) : null
  if (w.kind !== 'sailing') {
    return (
      <div className={box} data-testid="trade-status" data-state={w.kind}>
        <span className={line} data-testid="trade-status-line">
          <span className="font-semibold" data-testid="trade-status-place">
            {!phone && w.kind === 'docked' && <PortFlag code={w.port} />} {words}
          </span>
        </span>
        {/* the phone's two lines: a second note takes the route line's place while it stands */}
        {!(phone && said.notes.length > 1) && routeLine(line)}
      </div>
    )
  }
  // the destination past the stops on the way, when her queue names one; else the voyage's own end
  const to = dest ?? w.to
  const stop = w.to !== null && w.to !== to ? w.to : null
  return (
    <div className={box} data-testid="trade-status" data-state="sailing" data-to={to ?? ''} data-next={stop ?? ''}>
      <span className={line} data-testid="trade-status-line">
        <span className="font-semibold" data-testid="trade-status-place">
          {!phone && w.to && <PortFlag code={w.to} />} {words}
        </span>
        {/* Trade's own cell: the city her trip ends at, past the stop she is sailing to (on a phone the bar above says it) */}
        {!phone && stop && to && (
          <span className="text-ink-muted" data-testid="trade-status-next">
            {t('desk.thenTo', { city: nameOf(to) })}
          </span>
        )}
      </span>
      {!compact && routeLine(line)}
      {fraction !== null && <Bar pct={fraction * 100} tone="info" label={t('fleets.howFar')} className={bar} />}
    </div>
  )
}
