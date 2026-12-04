import { useId, useMemo, type ReactNode } from 'react'
import { fleetSceneArt, skyPhaseOf } from './portArt'
import { Scene } from './Scene'

// THE ROADSTEAD (renewal 2026-12-03, b-port.md: "every screen is a place drawn as a picture ... a brass plate carries its one live
// figure"). The picture a record screen leads with: the harbour off the city under the sky of the game's hour, and the screen's
// headline figures as PLATES along its foot (`children`: `Plate`s, the only words a picture may carry). It is the roadstead
// `FleetPicture` draws a fleet on (portArt.ts `fleetSceneArt`), with no fleet: an open berth, its buoy and pennant.
//   band   across a phone (358 x 150)
//   tall   at the head of a wide page's side column (340 x 200)
// Deterministic: a pure function of the hour and the frame.

const FRAME = {
  band: { w: 358, h: 150, wl: 132, maxS: 1.2 },
  tall: { w: 340, h: 200, wl: 172, maxS: 1.6 },
} as const

export function Roadstead({
  hour,
  label,
  size = 'band',
  children,
  className = '',
  ...rest
}: {
  /** the game's hour, for the sky */
  hour: number
  /** what the picture shows, in a few words */
  label: string
  size?: keyof typeof FRAME
  /** the plates along its foot */
  children?: ReactNode
  className?: string
} & { 'data-testid'?: string }) {
  const id = useId().replace(/:/g, '')
  const frame = FRAME[size]
  const sky = skyPhaseOf(hour)
  const art = useMemo(() => fleetSceneArt({ id, sky, mode: 'idle', kinds: [], ...frame }), [id, sky, frame])
  return (
    <Scene w={frame.w} h={frame.h} art={art} label={label} className={`rounded-sheet ring-1 ring-plate-edge ${className}`} data-scene="roadstead" {...rest}>
      {children !== undefined && <div className="absolute inset-x-1.5 bottom-1.5 flex flex-wrap items-end gap-1.5">{children}</div>}
    </Scene>
  )
}
