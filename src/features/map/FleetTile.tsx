import type { ReactNode } from 'react'
import { FleetPicture, Icon, type FleetPictureShip } from '../../components/ui'

// ONE OF HER FLEETS ON THE ORDER STRIP (2026-12-04, the mock's Map): a TILE, her hulls drawn inside it (FleetPicture, so a fleet of
// three shows three), her name, and where she is or what she is doing under it. The one in hand wears a brass edge and a check; one
// that cannot be sent is dashed and dimmed. The tile is a third of the strip and wraps to a new row for more fleets (the strip's
// grid, ./PlaceOrder.tsx). A press only picks: no size changes between the three states.

export function FleetTile({
  name,
  ships,
  line,
  on,
  onPress,
  ...rest
}: {
  name: string
  ships: readonly FleetPictureShip[]
  /** Under her name: the harbour she lies in, `At sea`, or what stops her (`Bound here`). */
  line: ReactNode
  on: boolean
  /** Absent: she cannot be sent (dashed, dimmed, no press). */
  onPress?: () => void
} & { 'data-testid'?: string }) {
  const face = `relative flex w-full min-w-0 flex-col items-center gap-0.5 rounded-tile border px-1.5 pt-2 pb-1.5 text-center ${
    onPress === undefined ? 'border-dashed border-plate-edge opacity-55' : on ? 'border-brass bg-night-deep shadow-plate' : 'border-plate-edge bg-night-deep/60'
  }`
  const body = (
    <>
      {on && (
        <span className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-brass text-night-deep" data-testid="map-tile-check">
          <Icon name="check" size={14} strokeWidth={2.4} />
        </span>
      )}
      <span className="flex h-9 items-end justify-center">
        <FleetPicture place="hulls" height={32} name={name} ships={ships} state="idle" />
      </span>
      <span className="max-w-full font-name text-t-label leading-5 font-bold text-ink" data-name="">
        {name}
      </span>
      <span className="max-w-full text-t-caption leading-4 text-ink-muted">{line}</span>
    </>
  )
  return onPress === undefined ? (
    <div className={face} {...rest}>
      {body}
    </div>
  ) : (
    <button type="button" role="radio" aria-checked={on} onClick={onPress} className={`${face} min-h-11`} {...rest}>
      {body}
    </button>
  )
}
