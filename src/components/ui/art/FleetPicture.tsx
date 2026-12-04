import { useId, useMemo, type ReactNode } from 'react'
import { useT } from '../../../lib/i18n'
import { Plate } from '../Plate'
import { StateGlyph } from '../StateGlyph'
import { fleetArt, fleetBounds, fleetSceneArt, skyPhaseOf, type BerthState } from './portArt'
import { PLATE_ROOM, fleetAtBerth, fleetHullsOf, type FleetBerth, type FleetPictureShip } from './fleetHulls'
import { Scene } from './Scene'

// A FLEET'S PICTURE (2026-12-03, the owner: "the picture portraits as ships, but it is fleet - multiple ships").
//
// THE ONE AUTHORITY FOR DRAWING A FLEET. A fleet is never drawn as one ship: her FLAGSHIP stands in front and every other ship of
// hers astern of her and behind (portArt.ts `fleetLayout`), each in her own hull (her served class, `fleetHullsOf`), and her
// COUNT is said on a brass plate ("×4") with her STATE as a glyph and a word (StateGlyph: anchor Idle, crate Loading, sail At sea)
// and her name. Nothing else draws a fleet: the port's berths and the market's buying ship are this, laid over their pictures.
//
// WHERE IT STANDS (`place`):
//   card   her portrait (Fleets, Trade): the roadstead drawn for the hour, the fleet doing what she is doing, the plate in a corner.
//          `size`: `band` across a phone's card (358 × 112) or `tall` in a wide column (340 × 300). No ships: an empty berth.
//   quay   moored together at ONE berth of a bigger picture (HQ's port, the market): no sky and no water of her own, laid over the
//          picture in the berth's box (`berth`, in the picture's units, so her waterline is the picture's). Her plate stands under
//          her when the box has water under the waterline, beside her when it has not. At sea, the berth is empty: her plate only.
//   map    the chart's mark: one compact brass-edged plate, the brightest thing on the chart, with her flagship and up to two
//          ships astern drawn small beside her name and her count.
// THE DATA IS THE SERVED FLEET'S (`FleetView`): `name` and `ships` (`FleetShip`: `class_code`, `is_flagship`) go in as served.
// WHICH state she is in is the server's (`public.fleet_state_of`): the caller says which of the three the port draws.
// DETERMINISTIC: the art is a pure function of her hulls, her state, the hour and the frame; no randomness at render.

export type FleetPlace = 'quay' | 'card' | 'map' | 'hulls'

const MAP_HULLS = 3
const CARD = {
  // `plate`: the left part of the frame her plate stands over, kept clear of her hulls (the tall frame's plate is over the sky)
  band: { w: 358, h: 112, wl: 98, maxS: 0.95, plate: 0.42 },
  tall: { w: 340, h: 300, wl: 266, maxS: 2.4, plate: 0 },
} as const
const SEA = '#1a2b49'

type Common = {
  /** her name, as served (`FleetView.name`): whole, never cut */
  name: string
  /** her ships, as served (`FleetView.ships`) */
  ships: readonly FleetPictureShip[]
  state: BerthState
  /** her plate becomes a press (opens her fold); `on` lights it */
  onClick?: () => void
  on?: boolean
  /** on her plate, beside her state: her load's percent or her voyage's time */
  detail?: ReactNode
  /** on her plate, under her state: her bar (a berth's: her load or her voyage) */
  foot?: ReactNode
  className?: string
  'data-testid'?: string
}
export type FleetPictureProps = Common &
  (
    | { place: 'card'; /** the game's hour, for the sky */ hour: number; size?: 'band' | 'tall' }
    | { place: 'quay'; berth: FleetBerth; /** where her berth stands in the picture: an end berth's plate grows inward, never past the picture's edge */ edge?: 'start' | 'mid' | 'end'; /** the berths share the row in equal widths (a phone's picture) */ fill?: boolean }
    | { place: 'map' }
    /** 2026-12-03 (HQ's desk, a fleet's row): the chart mark's hulls alone, `height` px tall, with no plate (the row says her name) */
    | { place: 'hulls'; height?: number }
  )

/** HER PLATE, the same on every place (the mock's order): her name on the first line with her ship COUNT small beside it, her state under it
 *  (glyph and word, and `detail` beside it: her load's percent, her voyage's time), and her bar under that when she has one (`foot`).
 *  `lead` stands before her name (the chart mark's small hulls); `bright` is the chart's brightest edge. */
function FleetPlate({ name, n, state, onClick, on, lead, detail, foot, bright = false }: { name: string; n: number; state: BerthState; onClick?: () => void; on?: boolean; lead?: ReactNode; detail?: ReactNode; foot?: ReactNode; bright?: boolean }) {
  const t = useT()
  return (
    <Plate
      tag={
        <span className="tabular-nums" data-fleet-count={n}>
          {t('ui.fleetCount', { n })}
        </span>
      }
      foot={
        <>
          <span className="inline-flex items-center gap-2 whitespace-nowrap">
            <StateGlyph state={state} />
            {detail !== undefined && <span className="text-t-caption font-semibold tabular-nums text-ink-muted">{detail}</span>}
          </span>
          {foot}
        </>
      }
      name
      onClick={onClick}
      on={on}
      aria-pressed={onClick === undefined ? undefined : on}
      className={bright ? 'border-brass! bg-night-deep!' : ''}
    >
      {lead === undefined ? (
        name
      ) : (
        <span className="inline-flex max-w-full flex-wrap items-end gap-x-1.5">
          {lead}
          <span>{name}</span>
        </span>
      )}
    </Plate>
  )
}

export function FleetPicture(props: FleetPictureProps) {
  const { name, ships, state, onClick, on, detail, foot, className = '', 'data-testid': testId } = props
  const t = useT()
  const id = useId().replace(/:/g, '')
  const kinds = useMemo(() => fleetHullsOf(ships), [ships])
  const key = kinds.join()
  const n = ships.length
  const label = t('ui.fleetPicture', { name, n })
  const sails = state === 'sea' ? 'set' : 'furled'
  const plate = <FleetPlate name={name} n={n} state={state} onClick={onClick} on={on} detail={detail} foot={foot} />

  const hour = props.place === 'card' ? props.hour : 0
  const frame = props.place === 'card' ? CARD[props.size ?? 'band'] : null
  const berth = props.place === 'quay' ? props.berth : null
  const below = berth !== null && fleetAtBerth([], berth).below
  // beside her: her plate stands at her bow (a wide berth with one fleet would otherwise put it far down the jetty from her)
  const bow = berth !== null && !below ? (fleetAtBerth(kinds, berth).fit?.right ?? null) : null
  const art = useMemo(() => {
    if (frame !== null) return fleetSceneArt({ id, sky: skyPhaseOf(hour), mode: state, kinds, ...frame })
    if (berth !== null) {
      const { fit } = fleetAtBerth(kinds, berth)
      if (state === 'sea' || fit === null) return ''
      const mid = (fit.left + fit.right) / 2
      let g = `<ellipse cx="${mid}" cy="${berth.wl + 7 * fit.s}" rx="${(fit.right - fit.left) / 2 + 4 * fit.s}" ry="${5 * fit.s}" fill="#050a14" opacity=".4"/>`
      g += fleetArt(kinds, { x: fit.x, y: berth.wl, s: fit.s, sails, water: SEA })
      // her mooring line, from the flagship's stern to the jetty astern of the fleet
      g += `<path d="M${fit.x - 45 * fit.s},${berth.wl - 20 * fit.s} Q${fit.x - 70 * fit.s},${berth.wl - 10 * fit.s} ${fit.left},${berth.wl - 14 * fit.s}" stroke="#d7c9a6" stroke-width=".9" fill="none" opacity=".7"/>`
      return g
    }
    // the chart's mark: the flagship and up to two astern, on no water
    const few = kinds.slice(0, MAP_HULLS)
    return few.length === 0 ? '' : fleetArt(few, { x: 0, y: 0, s: 1, sails })
    // the art is a pure function of these (her hulls compared by their kinds)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, hour, state, key, frame, berth?.w, berth?.h, berth?.wl, berth?.maxS, below, sails])

  const drawn = props.place === 'map' || props.place === 'hulls' ? Math.min(MAP_HULLS, n) : props.place === 'quay' && state === 'sea' ? 0 : n
  const data = { 'data-fleet-picture': props.place, 'data-ship-count': n, 'data-hulls-drawn': drawn, 'data-fleet-state': state, 'data-testid': testId }

  if (frame !== null) {
    return (
      <Scene w={frame.w} h={frame.h} art={art} label={label} className={className} data-scene="fleet" {...data}>
        <span className="absolute top-1.5 left-1.5 flex" style={{ maxWidth: `calc(${(frame.plate || 1) * 100}% - 0.5rem)` }}>
          {plate}
        </span>
      </Scene>
    )
  }

  if (berth !== null) {
    const pct = (v: number, of: number) => `${(v / of) * 100}%`
    return (
      // the berth's box reaches up over the quay wall (her masts against the town): it takes no press, so the doors' plates under it
      // stay pressable; only her plate does (Corner)
      <div className={`pointer-events-none! relative h-full w-full ${className}`} {...data}>
        {art !== '' && (
          <svg
            viewBox={`0 0 ${berth.w} ${berth.h}`}
            width="100%"
            height="100%"
            role="img"
            aria-label={label}
            className="pointer-events-none absolute inset-0 block"
            dangerouslySetInnerHTML={{ __html: art }}
          />
        )}
        {below ? (
          // at the berth's foot: her plate under her, in the berth's width (`fill`: the berths of a phone's picture share the row in equal
          // widths, as the mock draws them). The box is IN FLOW, so its least width (the plate's longest word) is its berth slot's
          // (Scene grows the slot): a word longer than the berth widens only its own plate, inward from an end berth (which keeps the page's
          // gutter from the glass's edge) and both ways from a middle one: never cut.
          <div
            className={`relative flex h-full w-full min-w-min items-end pb-1 ${
              props.place === 'quay' && props.edge === 'start'
                ? 'justify-start pl-4'
                : props.place === 'quay' && props.edge === 'end'
                  ? 'justify-end pr-4'
                  : 'justify-center px-2'
            }`}
          >
            <Corner className={props.place === 'quay' && props.fill ? 'min-w-min flex-1 *:w-full' : 'min-w-min shrink-0'}>{plate}</Corner>
          </div>
        ) : (
          // at her bow, her name turning at its spaces in the room the bow leaves; only a word longer than that room moves the plate
          // back over her hulls (the spacer gives way), and never out of her berth
          <div className="absolute inset-x-0 flex items-end" style={{ top: 0, bottom: pct(berth.h - berth.wl - 6, berth.h) }}>
            <span aria-hidden className="min-w-0 shrink" style={{ flexBasis: pct(Math.min(Math.max(40, berth.w - PLATE_ROOM), bow ?? Infinity) + 4, berth.w) }} />
            <Corner className="min-w-min flex-1 basis-0">{plate}</Corner>
          </div>
        )}
      </div>
    )
  }

  // the chart's mark (and a row's hulls: the same drawing, taller, with no plate)
  const b = fleetBounds(kinds.slice(0, MAP_HULLS))
  const tall = props.place === 'hulls' ? (props.height ?? 40) : 22
  const hulls =
    art === '' ? undefined : (
      <svg
        viewBox={`${b.x0 - 2} ${b.y0 - 2} ${b.x1 - b.x0 + 4} ${b.y1 - b.y0 + 4}`}
        height={tall}
        width={Math.round((tall * (b.x1 - b.x0 + 4)) / (b.y1 - b.y0 + 4))}
        aria-hidden={props.place === 'hulls' ? undefined : 'true'}
        role={props.place === 'hulls' ? 'img' : undefined}
        aria-label={props.place === 'hulls' ? label : undefined}
        className="shrink-0"
        dangerouslySetInnerHTML={{ __html: art }}
      />
    )
  if (props.place === 'hulls') return <span className={`inline-flex shrink-0 ${className}`} {...data}>{hulls}</span>
  return (
    <span className={`inline-flex max-w-full ${className}`} {...data}>
      <FleetPlate name={name} n={n} state={state} onClick={onClick} on={on} lead={hulls} bright />
    </span>
  )
}

/** A plate inside a berth's box: never wider than the box (a long name turns at a space, and is never cut). */
function Corner({ children, className = 'min-w-0 shrink-0' }: { children: ReactNode; className?: string }) {
  return <span className={`pointer-events-auto flex max-w-full ${className}`}>{children}</span>
}
