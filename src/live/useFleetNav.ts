import { useMemo } from 'react'
import { shutSeas, shutSquares, type SeaNav, type ShutBox, type ZoneGrid } from '../lib/sea'
import { readSeaWall, type SeaWall } from '../lib/rpc'
import { useMapSquares } from './useMapSquares'
import { useSeaConditions } from './useSeaConditions'
import { useSeaZoneCells } from './useSeas'
import { useWorld } from './worldStore'

// THE WATER A FLEET MAY SAIL (0514): the served grid with the seas shut to her closed, for the course author. Which seas are shut to
// whom is the server's answer alone (world.sea_conditions `fleets[].seas`: public.sea_refusal, the one rule); while the conditions do
// not bite this is the grid itself and nothing more is read. Her way home is the server's too (public.sea_passes): the author falls
// back to the whole water when there is no way round.
//
// AND THE SQUARES OF THE MAP CLOSED TO HER COMPANY (0570, 0591; the play-test of 2026-12-28: a square she had paid for read "Shut"
// at two of its three harbours, because the straight course to them clips the corner of another closed square). The door refuses a
// course by the squares its points lie in (public.course_squares), so the author keeps out of them as it keeps out of a shut sea:
// she sails round the corner when there is water round it, and when there is none the whole water is proposed and the door names
// the square. Which squares are closed is her chart's word (world.my_squares `open`): nothing here decides one.

const NONE: Record<string, SeaWall> = {}

/** The seas shut to each fleet, by zone code; empty while the conditions do not bite. */
export function useShutSeas(): { bite: boolean; of: (fleetId: string | null | undefined) => Record<string, SeaWall> } {
  const view = useSeaConditions().view
  return useMemo(() => {
    const byFleet = new Map<string, Record<string, SeaWall>>()
    if (view?.bite) {
      for (const f of view.fleets) {
        const walls: Record<string, SeaWall> = {}
        for (const [code, figures] of Object.entries(f.seas ?? {})) {
          const wall = readSeaWall(figures)
          if (wall) walls[code] = wall
        }
        byFleet.set(f.id, walls)
      }
    }
    return { bite: view?.bite === true, of: (id) => (id ? (byFleet.get(id) ?? NONE) : NONE) }
  }, [view])
}

// One grid per set of shut seas (a million bytes each), kept beside the world's grid it was made from.
const GRIDS = new WeakMap<SeaNav, Map<string, SeaNav>>()
function kept(nav: SeaNav, zones: ZoneGrid | null, codes: string[], boxes: Boxes | null): SeaNav {
  const seas = codes.length > 0 && zones !== null
  if (!seas && boxes === null) return nav
  let made = GRIDS.get(nav)
  if (!made) GRIDS.set(nav, (made = new Map()))
  const key = `${seas ? codes.join(' ') : ''}|${boxes?.key ?? ''}`
  let got = made.get(key)
  if (!got) {
    const round = boxes ? shutSquares(nav, boxes.shut, boxes.size) : nav
    made.set(key, (got = seas ? shutSeas(round, zones, codes) : round))
  }
  return got
}

/** The closed squares of her chart, and one word for the set. */
interface Boxes {
  readonly key: string
  readonly size: number
  readonly shut: readonly ShutBox[]
}

/** The grid to propose a fleet's course on; null until the world's grid has arrived. */
export function useFleetNav(): (fleetId: string | null | undefined) => SeaNav | null {
  const nav = useWorld((s) => s.seaNav)
  const shut = useShutSeas()
  const zones = useSeaZoneCells(shut.bite)
  const squares = useMapSquares().squares
  const boxes = useMemo<Boxes | null>(() => {
    const closed = squares ? squares.squares.filter((s) => !s.open) : []
    return squares && closed.length > 0 ? { key: closed.map((s) => s.id).join(' '), size: squares.size, shut: closed } : null
  }, [squares])
  return useMemo(() => {
    return (id) => {
      if (!nav) return null
      return kept(nav, zones, Object.keys(shut.of(id)).sort(), boxes)
    }
  }, [nav, shut, zones, boxes])
}
