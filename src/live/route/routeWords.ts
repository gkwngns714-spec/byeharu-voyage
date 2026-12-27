import { seaName, seaWallWords } from '../../components/ui'
import { getLocale, type useT } from '../../lib/i18n'
import { seaWallOf, type RouteLeg } from '../../lib/rpc'
import type { RouteHold } from './useRouteBuilder'

// A shut leg's word and Confirm's word, shared by the Map's route bar (RouteBar.tsx) and the one Send tray
// (app/SendBody.tsx).

/** A shut leg's reason in one or two words, from the server's code. */
export function shutWord(t: ReturnType<typeof useT>, leg: RouteLeg): string {
  switch (leg.shut?.code) {
    case 'E_LEG_TOO_FAR':
      return t('map.routeTooFar')
    case 'E_ENDURANCE':
      return t('map.routeSupplies')
    case 'E_NO_COURSE':
      return t('map.routeNoWater')
    default:
      return t('map.routeShut')
  }
}

/** WHY A LEG IS SHUT, IN ONE SENTENCE, where one word says nothing (the play-test of 2026-12-28: a harbour of a square she had paid
 *  for read "Shut" and nothing said why). A closed square of the map is named: "Crosses The Sahara coast, not open", or "The Sahara
 *  coast is not open" when the harbour itself lies in it (`destSquare`: the id of the square the leg's harbour lies in, where the
 *  chart knows it). WHICH square is the server's word on the leg (`shut.figures.square`, public.square_refusal); ITS NAME is read off
 *  her chart by that id (`nameOf`), for the door says "A map square on the way to Las Palmas" of a square on the course of a company
 *  that holds one (0591: two squares then bore one name; since 0604 and 0608 each has its own). A sea closed by her level or her
 *  hull is said in the one wording of the sea wall. Null: the word (`shutWord`) is the whole of it. */
export function shutSentence(t: ReturnType<typeof useT>, leg: RouteLeg, destSquare: string | null = null, nameOf: (square: string) => string | null = () => null): string | null {
  const wall = seaWallOf(leg.shut)
  if (!wall) return null
  if (!wall.closedForNow) return seaWallWords(getLocale(), wall)
  const charted = nameOf(wall.zone)
  const square = charted !== null ? seaName(getLocale(), { zoneName: charted }) : seaName(getLocale(), wall)
  return wall.zone === destSquare ? t('map.routeSquareShut', { square }) : t('map.routeCrosses', { square })
}

/** What Confirm reads: its own word when the next stop may be kept, else why not. */
export function confirmWord(t: ReturnType<typeof useT>, hold: RouteHold): string {
  switch (hold.kind) {
    case 'open':
    case 'none':
      return t('map.routeConfirm')
    case 'checking':
      return t('map.routeChecking')
    case 'same':
      return t('map.routeSame')
    case 'max':
      return t('map.routeMax', { n: hold.n })
    case 'noWater':
      return t('map.routeNoWater')
    case 'via':
      return t('map.routeVia', { n: hold.stops.length })
    case 'shut':
      return shutWord(t, hold.leg)
  }
}
