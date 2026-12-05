import { FoldArea } from '../../components/ui'
import { alongsideAt } from '../../domain/fleet'
import { useCommandDraft } from '../../domain/order'
import { regardBandWord } from '../../domain/port'
import type { HqPlaceId } from '../../app/hqPlace'
import { MarketLeft } from '../../live/MarketLeft'
import { PortProduction } from '../../live/PortProduction'
import { useTownHall } from '../../live/useTownHall'
import { portNationOf, useWorld } from '../../live/worldStore'
import type { SnapshotPort } from '../../lib/rpc'
import { useT, type TKey } from '../../lib/i18n'
import { CityFacePanel } from './CityFace'
import { CityHallPanel } from './CityHallPanel'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// A DOOR OF THE QUAY, OPENED (2026-12-03, docs/design/renewal-2026-12-03/b-port.md "HQ: a door opens a fold directly under the picture")
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// The five doors of HQ's picture (CityScreen.tsx) open their place IN THE PAGE, under the picture, as one of HQ's folds (app/HqSheet.tsx
// `place`): one history step, Back closes it, the door pressed again closes it. This is what stands in the fold:
//   hall        the city hall: the five figures, the influence book, the investors (each a fold of its own, never a drawer)
//   market      the price chart of the good in hand over the goods (Buy / Sell / Requests)
//   production  the city's production: storage, cargo, recipes
//   port        the yard, the shipwright, the gear
//   inn         the crew, the captains here
// Each reads its own served reads (the hall's one read is cached: the picture's plate reads the same answer).

/** The served stances and the plain facts left when the dues block is not served: never a guessed ally or war. */
type Relation = 'home' | 'ally' | 'peace' | 'rival' | 'war' | 'different' | 'free' | 'none'
const RELATION_WORDS: Record<Relation, TKey> = {
  home: 'city.relationHome',
  ally: 'city.relationAlly',
  peace: 'city.relationPeace',
  rival: 'city.relationRival',
  war: 'city.relationWar',
  different: 'city.relationDifferent',
  free: 'city.relationFree',
  none: 'city.relationNone',
}

export function PlaceFace({ place, port }: { place: HqPlaceId; port: SnapshotPort }) {
  const fleets = useWorld((s) => s.fleets)
  const draft = useCommandDraft((s) => s.fleetId)
  // the fleets of hers lying here: the first acts for the city (none: a read-only city); Production picks among them
  const { docked } = alongsideAt(fleets, port.code, draft)
  const fleet = docked[0] ?? null
  return (
    <div data-testid="city-open-panel" data-place={place}>
      <FoldArea>
        {place === 'hall' ? (
          <Hall port={port} />
        ) : place === 'production' ? (
          <div data-testid="city-face-panel" data-building={place}>
            <PortProduction key={port.id} port={port} docked={docked} />
          </div>
        ) : place === 'market' ? (
          <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start lg:gap-8">
            {/* the chart of the good in hand: a span pressed (1 week, All) keeps it drawn until the new span answers (MarketLeft.tsx) */}
            <div className="min-w-0" data-testid="city-info-image">
              <MarketLeft port={port} />
            </div>
            <CityFacePanel building="market" port={port} fleet={fleet} />
          </div>
        ) : (
          <CityFacePanel building={place} port={port} fleet={fleet} />
        )}
      </FoldArea>
    </div>
  )
}

/** THE CITY HALL: its one served read (`world.town_hall`), and the relationship worded from the server's stance. */
function Hall({ port }: { port: SnapshotPort }) {
  const t = useT()
  const read = useTownHall(port.id)
  const hall = read.view?.view ?? null
  const refusal = read.view?.refusal ?? null
  const fleets = useWorld((s) => s.fleets)
  const allegiance = useWorld((s) => s.allegiance)
  const houseNation = useWorld((s) => s.player?.nation ?? null)
  const employees = fleets.reduce((n, f) => n + f.ships.reduce((m, s) => m + s.crew, 0), 0)
  const portNation = portNationOf(allegiance, port.code)?.nation ?? null
  const stance = hall?.dues?.stance ?? null
  // 0319: lit, the Relationship reads what this country thinks of YOUR company, which the stance only starts
  const regard = hall?.dues?.regard ?? null
  const relation: Relation = stance ?? (houseNation === null ? 'none' : portNation === null ? 'free' : houseNation === portNation ? 'home' : 'different')
  return (
    <CityHallPanel
      port={port}
      hall={hall}
      refusal={refusal}
      employees={employees}
      relation={{ word: regard ? regardBandWord(regard.band) : t(RELATION_WORDS[relation]), stance, nation: portNation, band: regard?.band ?? null }}
    />
  )
}
