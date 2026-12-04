import { useId, useMemo, type ReactNode } from 'react'
import { LAND_FRAME, Scene, landArt, landRoadAt, skyPhaseOf, type SceneSlot } from '../../components/ui'

// THE LAND SITE, A PLACE (renewal slice 2, docs/design/renewal-2026-12-03/b-port.md "every screen is a place drawn as a picture").
//
// The art kit's land (portArt.ts `landArt`): her home town at the left, the road, the mountains with the mine's mouth lit at their foot;
// a far land has the sea across the road. The party stands on the road as far along as the served trip says (`at`, the trip bar's own
// fill), or in the town (at home, or a make job, which is worked at home). Words on the picture are Plates only: the party's plate
// stands over the party, the site's plate over the mine. Pure props: the caller hands what world.land served.

const { w: W, h: H } = LAND_FRAME
const PLATE_W = 150

export function LandSite({
  at,
  out,
  far,
  make,
  hour,
  label,
  party,
  site,
}: {
  /** How far along the trip the party is, 0-100 (the trip bar's own fill). */
  at: number
  /** The party is out on a job (else it rests in the town). */
  out: boolean
  /** The job is on a far land: the sea lies across the road. */
  far: boolean
  /** A make job (the smith): worked at home. */
  make: boolean
  /** The game's hour, for the sky. */
  hour: number
  /** What the picture shows, for assistive tech. */
  label: string
  /** The party's plate (its phase and load). */
  party: ReactNode
  /** The site's plate (where the work is). */
  site: ReactNode
}) {
  const id = useId().replace(/:/g, '')
  const home = !out || make
  const t = home ? null : Math.max(0, Math.min(1, at / 100))
  const sky = skyPhaseOf(hour)
  const art = useMemo(() => landArt({ id, sky, far, party: t }), [id, sky, far, t])
  const p = t === null ? { x: 92, y: LAND_FRAME.ground } : landRoadAt(t)
  // the party's plate hangs over the party, kept inside the frame; the site's over the mine's mouth
  const px = Math.max(0, Math.min(W - PLATE_W, p.x - PLATE_W / 2))
  const slots: SceneSlot[] = [
    { key: 'site', x: W - PLATE_W - 4, y: 4, w: PLATE_W, h: 52, place: 'head', content: site },
    { key: 'party', x: px, y: Math.max(0, p.y - 86), w: PLATE_W, h: 62, place: 'foot', content: party },
  ]
  return (
    <div className="relative" data-testid="land-site" data-at={Math.round(at)} data-far={far ? 'true' : 'false'} data-home={home ? 'true' : 'false'}>
      <Scene w={W} h={H} art={art} label={label} slots={slots} className="lg:rounded-plate" />
      {/* where the party stands, for the specs (the drawn party is the picture's own) */}
      <span className="sr-only" data-testid="land-site-party" data-x={Math.round(p.x)} />
    </div>
  )
}
