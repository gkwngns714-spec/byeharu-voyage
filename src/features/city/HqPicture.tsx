import { useSyncExternalStore, type ReactNode } from 'react'
import { Bar, Countdown, FoldArea, Icon, Plate, PortScene, skylineOf, type IconName, type PortBerth, type PortDoor } from '../../components/ui'
import { useShellState } from '../../app/shellState'
import { askKey, toggleHq, useHqPlace, type HqAsk, type HqPlaceId } from '../../app/hqPlace'
import { alongsideAt } from '../../domain/fleet'
import { useCommandDraft } from '../../domain/order'
import { formatInt, gameSunInstantMs } from '../../lib/format'
import { useT } from '../../lib/i18n'
import type { SnapshotPort } from '../../lib/rpc'
import { usePortMarket } from '../../live/usePortMarket'
import { useTownHall } from '../../live/useTownHall'
import { portNameOf, useWorld } from '../../live/worldStore'
import { barFill, barTone, useWorkers, workerAsk, type WorkerRow } from './corp/workerRows'
import { PLACE_WORD } from './placeWords'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// HQ'S PICTURE: THE CITY'S QUAY (2026-12-03, docs/design/renewal-2026-12-03/b-port.md "the port is a place")
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// The harbour drawn (components/ui/art/PortScene.tsx, the city's own region of houses, the sky at the game's hour over THIS city):
//   THE DOORS    the five places of the city, each with a brass plate carrying its word and ONE live figure, a fact already served
//                (the hall's one read, the market's one read, her fleets): the hall your influence here, the market its goods, production
//                the free hold of your fleets here, the port your fleets here of all of them, the inn their crew.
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

/** The most fleets the jetty holds; the rest are rows of the desk. A phone's picture holds three, as the mock draws it: each plate stands under her fleet in her berth's width, a name
 *  turns at its spaces, and a word longer than the berth widens its plate inward (FleetPicture `edge`): never cut. */
const BERTHS = 4
const PHONE_BERTHS = 3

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

/** A voyage's time to go, and (on a long glass) where she is bound: her row's served stamps and her action's harbour. */
function SeaDetail({ row, nowMs, dest }: { row: WorkerRow; nowMs: number; dest: boolean }) {
  const portByCode = useWorld((s) => s.portByCode)
  const to = row.action.kind === 'sail' ? row.action.to : row.action.kind === 'fixed' ? row.action.sell : null
  return (
    <>
      {dest && to ? `${portNameOf(portByCode, to)} · ` : ''}
      {row.bar && <Countdown untilMs={row.bar.toMs} nowMs={nowMs} />}
    </>
  )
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
  const hall = useTownHall(port.id).view?.view ?? null
  const market = usePortMarket(port.kind === 'HARBOUR' ? port.id : null).market

  // THE PLATES' FIGURES: each a served fact already read for this page
  const { docked } = alongsideAt(fleets, port.code, draft)
  const figure: Record<HqPlaceId, ReactNode> = {
    hall: hall?.influence.you ? formatInt(hall.influence.you.points) : '—',
    market: market ? formatInt(market.goods.length) : '—',
    production: docked.length > 0 ? formatInt(docked.reduce((n, f) => n + f.free_hold, 0)) : '—',
    port: `${formatInt(docked.length)} / ${formatInt(fleets.length)}`,
    inn: formatInt(docked.reduce((n, f) => n + f.ships.reduce((m, s) => m + s.crew, 0), 0)),
  }
  const doors: PortDoor[] = DOORS.map((d) => {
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
          className={`${long ? 'w-max' : 'w-[calc(100%-4px)]'} items-center! whitespace-nowrap px-1! text-center sm:px-1.5!`}
          data-testid={`city-building-${d.id}`}
        >
          <span className="inline-flex items-center gap-1 whitespace-nowrap" data-plate-figure="">
            <Icon name={d.icon} size={14} className="text-accent" aria-hidden />
            {figure[d.id]}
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
  const berths: PortBerth[] = (ready ? fleets.slice(0, long ? BERTHS : PHONE_BERTHS) : []).map((f) => {
    const row = byId.get(f.id)
    const a = row ? workerAsk(row) : ({ sheet: 'fleet', fleet: f.id } as const)
    return {
      id: f.id,
      name: f.name,
      ships: f.ships,
      state: row?.berth ?? (f.status === 'DOCKED' ? 'idle' : 'sea'),
      on: open === askKey(a),
      // her bar on her plate, as the mock draws it: her load while she loads, her voyage at sea (the served stamps of her row's bar); the
      // track stands empty when she has none, so every plate is one height in every state
      detail: row?.bar ? (row.berth === 'sea' ? <SeaDetail row={row} nowMs={nowMs} dest={long} /> : `${Math.round(barFill(row.bar, nowMs))}%`) : undefined,
      foot: row ? <Bar pct={barFill(row.bar, nowMs)} tone={barTone(row)} size="thin" label={f.name} /> : undefined,
      onClick: () => {
        selectFleet(f.id)
        toggleHq(a)
      },
    }
  })

  return (
    // THE PICTURE IS A FOLD AREA: what a door or a berth opens unfolds at its foot (components/ui/foldPlace.ts)
    <FoldArea name="quay">
      {/* full-bleed on a phone, as the mock draws it: the picture's edges are the glass's; each plate stands inside its own berth or door (names whole) */}
      <div className="relative -mx-gutter" data-testid="city-buildings" aria-label={t('city.buildings')}>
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
