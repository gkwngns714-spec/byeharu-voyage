import { worldHousesWeek, type HousesWeek } from '../lib/rpc'
import { useServedRead, type ServedRead } from './useServedRead'

// THE HOUSES' WEEK, ASKED IN ONE PLACE (0467, 0594): `world.houses_week()`, the trading houses ranked by the week's profit (the figure
// HQ prints as Earned, over the same week). Rank's Week board and HQ's place both read THIS, so a place is told one way.
//   no options          the world's beat (Rank's board, while it is open).
//   question, trigger   the caller's own edge: HQ asks again when her Earned moves (the question) and once a minute (the trigger),
//                       never on the beat. Her last answer is kept, so HQ's line stands at once on the way back.

export function useHousesWeek({ question, trigger }: { question?: string; trigger?: number } = {}): ServedRead<HousesWeek> {
  return useServedRead<HousesWeek>('houses-week', () => worldHousesWeek(), {
    name: 'worldHousesWeek',
    ...(question === undefined ? {} : { question }),
    ...(trigger === undefined ? {} : { trigger, keep: true }),
  })
}
