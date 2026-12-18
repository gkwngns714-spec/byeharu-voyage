import { useSyncExternalStore, type ReactNode } from 'react'
import { FoldArea, Icon, Plate, PortScene, skylineOf, type IconName, type PortBerth, type PortDoor } from '../../components/ui'
import { useShellState } from '../../app/shellState'
import { askKey, toggleHq, useHqPlace, type HqAsk, type HqPlaceId } from '../../app/hqPlace'
import { alongsideAt } from '../../domain/fleet'
import { useCommandDraft } from '../../domain/order'
import { formatInt, gameSunInstantMs } from '../../lib/format'
import { useT } from '../../lib/i18n'
import type { SnapshotPort } from '../../lib/rpc'
import { usePortMarket } from '../../live/usePortMarket'
import { useTownHall } from '../../live/useTownHall'
import { shown } from '../../app/launchList'
import { useWorld } from '../../live/worldStore'
import { useWorkers, workerAsk } from './corp/workerRows'
import { PLACE_WORD } from './placeWords'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// HQ'S PICTURE: THE CITY'S QUAY (2026-12-03, docs/design/renewal-2026-12-03/b-port.md "the port is a place")
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// The harbour drawn (components/ui/art/PortScene.tsx, the city's own region of houses, the sky at the game's hour over THIS city):
//   THE DOORS    the five places of the city, each with a brass plate carrying its word and ONE live figure, a fact already served
//                (the hall's one read, the market's one read, her fleets), each with its unit under it: the hall your influence here
//                (influence), the market its goods (goods), production the free hold of your fleets here (t free), the port your fleets
//                here of all of them (here), the inn their crew (crew).
//   THE BERTHS   her fleets at the jetty, each her ships moored together at one berth (FleetPicture `quay`: a fleet is never one ship),
//                her plate her state, her count and her name. At most four stand (two on a phone); every fleet is a row of the desk under the picture.
// A PRESS ONLY SELECTS: a door or a berth opens its fold DIRECTLY UNDER THE PICTURE, in the page (the picture is a fold area whose slot
// is its foot: app/HqSheet.tsx draws the fold), one step on the browser's history; Back closes it; the open thing pressed again closes
// it (hqPlace.ts `toggleHq`). A plate's open state is its brass halo (`on`, aria-pressed): a picture's plates wear no chevron. The
// picture itself never moves and never changes size.

/** From 768 px the picture is the long waterfront (the phone's square one would stand 700 px tall on a tablet). */
const LONG = '(min-width: 768px)'
const subscribe = (on: () => void) => {
  const mq = window.matchMedia(LONG)
  mq.addEventListener('change', on)
  return () => mq.removeEventListener('change', on)
}
const useLong = () => useSyncExternalStore(subscribe, () => window.matchMedia(LONG).matches, () => false)

/** The most fleets the jetty holds; the rest are rows of the desk. A phone's square picture holds two: a berth there must be wide
 *  enough for her plate's longest word (a name is never cut: tests/names.whole.spec.ts puts in the longest the data holds). */
const BERTHS = 4
const PHONE_BERTHS = 2

const DOORS: readonly { id: HqPlaceId; icon: IconName }[] = [
  { id: 'hall', icon: 'banner' },
  { id: 'market', icon: 'crate' },
  { id: 'production', icon: 'hold' },
  { id: 'port', icon: 'anchor' },
  { id: 'inn', icon: 'crew' },
]

/** The hour of the day over a city, 0-24, by the game's clock (the sun's: every player sees the same dawn there). */
function hourAt(nowMs: number, lon: number): number {
  const day = 86_400_000
  const utc = (((gameSunInstantMs(nowMs) % day) + day) % day) / 3_600_000
  return (((utc + lon / 15) % 24) + 24) % 24
}

export function HqPicture({ port }: { port: SnapshotPort }) {
  const t = useT()
  const long = useLong()
  const { nowMs } = useShellState()
  const fleets = useWorld((s) => s.fleets)
  const draft = useCommandDraft((s) => s.fleetId)
  const selectFleet = useCommandDraft((s) => s.selectFleet)
  const ask = useHqPlace((s) => s.ask)
  const open = ask ? askKey(ask) : null
  const { rows, ready } = useWorkers()
  // THE LAUNCH LIST FIRST (B1): the Town hall's plate and its read are `townHall`
  const hall = useTownHall(shown('townHall') ? port.id : null).view?.view ?? null
  // THE PLATES ARE HIDDEN AT LAUNCH (`plates`, UX plan B6; PLAN section 12.7: "until a map square brings a building back"): hidden,
  // no plate is drawn, the market is not read for its figure, and a berth is a picture, not a press
  const plates = shown('plates')
  const market = usePortMarket(plates && port.kind === 'HARBOUR' ? port.id : null).market

  // THE PLATES' FIGURES: each a served fact already read for this page
  const { docked } = alongsideAt(fleets, port.code, draft)
  // EACH FIGURE WEARS ITS UNIT, on a line of its own under it (review 2026-12-06, desktop #12: "Market 10", "Inn 8" read as numbers
  // without meaning). Under, not beside: five plates stand across a phone's quay, so a plate may grow no wider than its word.
  const goods = market ? market.goods.length : null
  const crew = docked.reduce((n, f) => n + f.ships.reduce((m, s) => m + s.crew, 0), 0)
  // THE UNIT STANDS FROM THE FIRST FRAME, whether its figure is read yet or not ("—"): a line that came with the read made the plate
  // grow under the player (tests/pages.standStill.spec.ts).
  const figure: Record<HqPlaceId, { n: ReactNode; unit: string }> = {
    hall: { n: hall?.influence.you ? formatInt(hall.influence.you.points) : '—', unit: t('city.plateInfluence') },
    market: { n: goods !== null ? formatInt(goods) : '—', unit: t('city.plateGoods', { count: goods ?? 0 }) },
    production: { n: docked.length > 0 ? formatInt(docked.reduce((n, f) => n + f.free_hold, 0)) : '—', unit: t('city.plateFree') },
    port: { n: `${formatInt(docked.length)} / ${formatInt(fleets.length)}`, unit: t('city.plateFleets') },
    inn: { n: formatInt(crew), unit: t('city.plateCrew', { count: crew }) },
  }
  const doors: PortDoor[] = DOORS.filter((d) => plates && (d.id !== 'hall' || shown('townHall'))).map((d) => {
    const a: HqAsk = { sheet: 'place', place: d.id, port: port.code }
    const on = open === askKey(a)
    return {
      kind: d.id,
      plate: (
        <Plate
          label={t(PLACE_WORD[d.id])}
          on={on}
          aria-pressed={on}
          onClick={() => toggleHq(a)}
          className="w-max items-center! whitespace-nowrap px-1! text-center sm:px-1.5!"
          data-testid={`city-building-${d.id}`}
        >
          <span className="inline-flex items-center gap-1 whitespace-nowrap" data-plate-figure="">
            <Icon name={d.icon} size={14} className="text-accent" aria-hidden />
            {figure[d.id].n}
          </span>
          <span className="block whitespace-nowrap text-t-caption leading-4 font-normal text-ink-muted" data-plate-unit="">
            {figure[d.id].unit}
          </span>
        </Plate>
      ),
    }
  })

  // THE BERTHS: her fleets in the worker list's order (her own first); a fleet's state is her row's (worker_state, the one served state)
  const byId = new Map(rows.map((r) => [r.id, r]))
  // ONE STATE, DRAWN ONCE (law 1, tests/pages.standStill.spec.ts): her berth stands when the workers' read has answered, in its served
  // state; drawn before it from her fleet's status, her plate's word (Idle, Loading, At sea) changed when the read landed and the plate
  // changed width under her. The picture is one size whatever it holds, so a berth coming in moves nothing.
  // A SHIP IS DRAWN ONLY WHEN SHE REALLY LIES HERE (UX plan B6): the fleets alongside this city (domain/fleet `alongsideAt`, the one
  // "alongside here" test). A fleet at sea or in another harbour is a row under the picture, not a ship on this quay.
  const berths: PortBerth[] = (ready ? docked.slice(0, long ? BERTHS : PHONE_BERTHS) : []).map((f) => {
    const row = byId.get(f.id)
    const a = row ? workerAsk(row) : ({ sheet: 'fleet', fleet: f.id } as const)
    return {
      id: f.id,
      name: f.name,
      ships: f.ships,
      state: row?.berth ?? 'idle',
      on: plates && open === askKey(a),
      onClick: plates
        ? () => {
            selectFleet(f.id)
            toggleHq(a)
          }
        : undefined,
    }
  })

  return (
    // THE PICTURE IS A FOLD AREA: what a door or a berth opens unfolds at its foot (components/ui/foldPlace.ts)
    <FoldArea name="quay">
      {/* inside the page's gutter: every plate on it stands inside the page (a bleed to the glass put the end berths' names past it) */}
      <div className="relative" data-testid="city-buildings" aria-label={t('city.buildings')}>
        <PortScene
          kind={skylineOf(port.culture)}
          hour={hourAt(nowMs, port.lon)}
          label={t('hq.port', { city: port.name })}
          doors={doors}
          berths={berths}
          wide={long}
          data-testid="city-picture"
        />
      </div>
    </FoldArea>
  )
}
