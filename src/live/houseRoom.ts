import { useState } from 'react'
import { formatDucats } from '../lib/format'
import { cmdBuyRoom, worldHouseRoom } from '../lib/rpc'
import type { HouseRoom, Refusal, RoomLadder, RoomStep } from '../lib/rpc'
import { useServedRead } from './useServedRead'
import { useWorld } from './worldStore'
import type { T, TKey } from '../lib/i18n'

// THE ROOM A COMPANY HAS, READ AND BOUGHT IN ONE PLACE (0354; the Fleets page, F5). Three faces read it: the Room card (FleetRoom), a fleet's locked tiles (FleetShips) and
// the New fleet page (NewFleet). They share this read, this press and these words, so a price, a level and "can she pay" are said one way. Every figure is the server's
// (`world.house_room`); nothing here decides one.

/** THE ANSWER IS KEPT A MINUTE FOR THE NEXT FACE THAT DRAWS IT (2026-11-14, owner row 318). It was kept for none, so a fleet's page opened from the Fleets list drew her ships,
 *  asked again, and its empty and locked places landed a moment later and pushed the page's foot down. The list's Room card has already been answered, so the page now draws
 *  its places with its first frame; the world's beat asks again as before, and a Buy empties the kept answer (store/resourceCache.ts). */
const ROOM_KEPT_MS = 60_000

/** `world.house_room`, asked when a face that draws it opens and again on the world's beat. Null before the first answer. */
export function useHouseRoom(): HouseRoom | null {
  return useHouseRoomRead().view
}

/** The same read with its `loading`: true only while the FIRST answer is on the wire. A face whose block stands INSIDE a list (the New fleet row) holds that block's
 *  room while it is true, so the answer fills a place that is already there and pushes nothing (2026-11-25: main's Acceptance read a Fleets panel 52 px shorter than
 *  the one it stood in a moment later, tests/fleets.you.grow.spec.ts). */
export function useHouseRoomRead(): { view: HouseRoom | null; loading: boolean } {
  const { view, loading } = useServedRead<HouseRoom>('house-room', () => worldHouseRoom(), { name: 'worldHouseRoom', freshMs: ROOM_KEPT_MS })
  return { view, loading }
}

/** The read, narrowed to a company's (a visitor with no company has no room to draw). */
export type CompanyRoom = Extract<HouseRoom, { company: true }>
export function companyRoom(room: HouseRoom | null): CompanyRoom | null {
  return room && room.company ? room : null
}

/** The one Buy press (`cmd.buy_room`): the server takes the price and judges; a refusal is printed by the caller. */
export function useBuyRoom(kind: 'FLEET' | 'SHIP'): { busy: boolean; refusal: Refusal | null; bought: number; buy: () => void } {
  const refresh = useWorld((s) => s.refresh)
  const [busy, setBusy] = useState(false)
  const [refusal, setRefusal] = useState<Refusal | null>(null)
  // how many buys went through on this screen: the caller says "Bought" after each (review 2026-12-06: a 10,000 buy said nothing)
  const [bought, setBought] = useState(0)
  const buy = () => {
    if (busy) return
    setBusy(true)
    setRefusal(null)
    void (async () => {
      const r = await cmdBuyRoom(kind)
      if (r.ok) {
        await refresh()
        setBought((n) => n + 1)
      } else setRefusal(r.refusal)
      setBusy(false)
    })()
  }
  return { busy, refusal, bought, buy }
}

/** How one step opens, in the player's words: a price, or "Trading 3", or "Seamanship or Command 2". */
/** A step in words. `have` (0433: the ladder's served level): a rung still shut reads her level against it, `Trading 2 / 3`. */
export function roomStepWord(t: T, s: RoomStep, have?: number): string {
  if (s.how === 'gold') return t('fleets.roomPrice', { price: formatDucats(s.price) })
  const names = s.tracks.map((k) => t(`fleets.track_${k}` as TKey))
  const track = names.length === 2 ? t('fleets.roomEither', { a: names[0], b: names[1] }) : names.join(', ')
  if (have != null && !s.open) return t('fleets.roomLevelHave', { track, have, need: s.level })
  return t('fleets.roomLevel', { track, level: s.level })
}

type LevelStep = Extract<RoomStep, { how: 'level' }>
type GoldStep = Extract<RoomStep, { how: 'gold' }>

/** The steps of a ladder that are still shut, in the order they open: the level rungs and the prices. The Nth entry of each is one way the Nth locked place opens
 *  (levels and bought steps add up, so a mix opens it sooner; the list is read again after every step). */
export function lockedSteps(ladder: RoomLadder): { levels: LevelStep[]; prices: GoldStep[] } {
  return {
    levels: ladder.steps.filter((s): s is LevelStep => s.how === 'level' && !s.open),
    prices: ladder.steps.filter((s): s is GoldStep => s.how === 'gold' && !s.open),
  }
}
