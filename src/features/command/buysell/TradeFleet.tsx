import type { ReactNode } from 'react'
import { FleetPicture, FoldMark, Icon, StateGlyph, type FleetStateGlyph } from '../../../components/ui'
import { fleetHoldTotal, fleetHoldUsed } from '../../../domain/fleet'
import { formatOfTotal } from '../../../lib/format'
import { properName, useT } from '../../../lib/i18n'
import type { FleetView } from '../../../lib/rpc'

// THE FLEET IN HAND ON TRADE (2026-12-04, the owner: "never a wall of fleet cards"; b-port.mock.html "Trade").
//
// ONE FLEET IS SHOWN, however many she has:
//   PHONE  a chip at the picture's foot: her state's mark, her name, her hold ("Gaivota  0 / 180")
//   DESK   a strip under the harbour chips: her hulls (FleetPicture, place hulls), her name, her class, her state at the right
// With more than one fleet the chip or strip is a press: it opens the list of her fleets IN PLACE as a fold under it (rows, one per
// fleet, the one in hand lit); a row pressed chooses that fleet and folds the list again. Pressing the chip again, or Back, folds it
// too (the page's one back rule, useBackLayer). A fleet's list never stands open by itself, so with eight fleets the page is as long
// as with one.

/** The word of the class her flagship is (the server's name, in the player's language). */
function classWord(fleet: FleetView): string {
  const lead = fleet.ships.find((s) => s.is_flagship) ?? fleet.ships[0]
  return lead?.class ? properName('hull', lead.class, lead.class) : ''
}

/** THE CHIP / THE STRIP: the fleet in hand. A press only when there is more than one fleet to choose from. */
export function FleetHead({
  fleet,
  state,
  many,
  open,
  onPress,
  wide,
  className = '',
}: {
  fleet: FleetView
  state: FleetStateGlyph
  many: boolean
  open: boolean
  onPress: () => void
  wide: boolean
  className?: string
}) {
  const t = useT()
  const hold = formatOfTotal(fleetHoldUsed(fleet), fleetHoldTotal(fleet))
  const body: ReactNode = wide ? (
    <>
      <FleetPicture place="hulls" name={fleet.name} ships={fleet.ships} state={state} height={44} />
      <span className="flex min-w-0 flex-1 flex-col text-left">
        <b className="font-name text-t-title font-bold text-ink [overflow-wrap:anywhere]" data-name="">
          {fleet.name}
        </b>
        <span className="text-t-caption text-ink-muted">{classWord(fleet)}</span>
      </span>
      <StateGlyph state={state} />
    </>
  ) : (
    <>
      <StateGlyph state={state} wordless />
      <b className="min-w-0 text-t-label text-ink [overflow-wrap:anywhere]" data-name="">
        {fleet.name}
      </b>
      <span className="shrink-0 text-t-label tabular-nums text-ink-muted" data-testid="fleet-head-hold">
        {hold}
      </span>
    </>
  )
  const shell = wide
    ? 'flex min-h-14 w-full items-center gap-3 py-1'
    : 'inline-flex min-h-11 max-w-full items-center gap-2 rounded-plate border border-plate-edge bg-night-deep/90 px-3 py-1 shadow-plate'
  return many ? (
    <button type="button" aria-expanded={open} aria-label={t('desk.fleetsHere')} onClick={onPress} className={`${shell} ${className}`} data-testid="fleet-head" data-fleet={fleet.id}>
      {body}
      <FoldMark className={`shrink-0 text-ink-muted ${open ? 'rotate-90' : ''}`} />
    </button>
  ) : (
    <div className={`${shell} ${className}`} data-testid="fleet-head" data-fleet={fleet.id}>
      {body}
    </div>
  )
}

/** THE LIST UNDER IT: her fleets as rows (the fleet in hand lit); a row pressed chooses that fleet. */
export function FleetList({
  fleets,
  fleet,
  stateOf,
  onChoose,
}: {
  fleets: readonly FleetView[]
  fleet: FleetView
  stateOf: (f: FleetView) => FleetStateGlyph
  onChoose: (id: string) => void
}) {
  const t = useT()
  return (
    <div role="group" aria-label={t('desk.fleetsHere')} className="flex flex-col border-l-2 border-accent pl-3" data-testid="fleet-strip">
      {fleets.map((f) => (
        <button
          key={f.id}
          type="button"
          aria-pressed={f.id === fleet.id}
          onClick={() => onChoose(f.id)}
          className={`flex min-h-11 w-full items-center gap-3 border-b border-edge py-1.5 text-left last:border-b-0 ${f.id === fleet.id ? 'text-ink' : 'text-ink-muted'}`}
          data-testid="fleet-row"
          data-fleet={f.id}
          data-fleet-state={stateOf(f)}
        >
          <FleetPicture place="hulls" name={f.name} ships={f.ships} state={stateOf(f)} height={24} />
          <b className={`min-w-0 flex-1 font-name text-t-body font-bold [overflow-wrap:anywhere] ${f.id === fleet.id ? 'text-accent' : ''}`} data-name="">
            {f.name}
          </b>
          <StateGlyph state={stateOf(f)} />
          <span className="min-w-[4.75rem] shrink-0 whitespace-nowrap text-right text-t-label tabular-nums">{formatOfTotal(fleetHoldUsed(f), fleetHoldTotal(f))}</span>
        </button>
      ))}
    </div>
  )
}

/** The icons the meters carry on the desk (the mock's): the hold, the supplies' cask, the crew. */
export function MeterMark({ name }: { name: 'hold' | 'cask' | 'crew' }) {
  return <Icon name={name} size={18} className="shrink-0 text-accent" />
}
