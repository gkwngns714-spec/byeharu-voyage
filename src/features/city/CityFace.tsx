import { useCallback, useState, type ReactNode } from 'react'
import { Chip, Icon, InFold, Note, useBackLayer } from '../../components/ui'
import { buildingTier, hasBuilding } from '../../domain/port'
import { fleetCrew, worstHullFraction } from '../../domain/fleet'
import { PortInn } from '../../live/PortInn'
import { PORT_FACES } from '../../live/cityFaces'
import { PortGear } from '../../live/PortGear'
import { PortShipyard } from '../../live/PortShipyard'
import { PortYard } from '../../live/PortYard'
import { useInn } from '../../live/useInn'
import type { FleetView, SnapshotPort } from '../../lib/rpc'
import { formatInt, formatOfTotal, formatPct } from '../../lib/format'
import { useT } from '../../lib/i18n'
import { CityPanel } from './CityPanel'
import { MarketFace } from './MarketFace'

// A DOOR'S FACE, IN HQ'S FOLD (renewal slice 2, docs/design/renewal-2026-12-03/b-port.md "HQ: a door opens a fold under the picture").
//
//   market    the goods of this quay (MarketFace), under the chart of the good in hand (PlaceFace)
//   port      Build · Repair · Gear as chips; a chip lights and its face unfolds in place under the door's fold (HQ's DetailFolds)
//   inn       Crew and Captains here as chips, each with its one figure; either unfolds the inn
// A chip pressed again, Back or Escape folds its face; nothing above it moves. The faces themselves are the ones the rest of the game
// composes (PortYard, PortShipyard, PortGear, PortInn); this file adds only the chips. The hall's five figures are the hall's alone.

export type CityBuilding = 'market' | 'port' | 'inn'

/** A face's own player word, read off the one face table (live/cityFaces.ts) — never restated. */
function faceWord(id: 'building_yard' | 'shipyard' | 'gear'): string {
  return PORT_FACES.find((f) => f.id === id)!.label
}

/** And its glyph, off the same table (visual pass 2): each door on the Port and Inn panels wears its face's mark. */
function faceIcon(id: 'building_yard' | 'shipyard' | 'gear' | 'inn') {
  return PORT_FACES.find((f) => f.id === id)!.icon
}

/** A FACE, OPEN UNDER ITS CHIPS: in place, its left edge the fold's brass line, no box and no second title (the lit chip names it);
 *  packed to a readable column on a wide glass. Its chip pressed again, Back or Escape folds it (`data-closed-by-opener`). */
function Face({ testId, children }: { testId: string; children: ReactNode }) {
  return (
    <InFold className="mt-3 max-w-3xl" data-testid={testId} data-closed-by-opener="">
      {children}
    </InFold>
  )
}

export function CityFacePanel({
  building,
  port,
  fleet,
}: {
  building: CityBuilding
  port: SnapshotPort
  /** A fleet of yours lying HERE (the city's acting fleet), or null — read-only city. */
  fleet: FleetView | null
}) {
  // THE FACE STANDS IN A PAGE CARD (2026-11-04, the HQ on the page pattern): its title is the building's word, its rows keep
  // Row's own 52-px rhythm (the 44-px compaction of 2026-11-01 is gone: row 267, "too packed") and the page scrolls.
  return (
    <CityPanel testId="city-face-panel" building={building}>
      {building === 'market' && <MarketFace port={port} fleet={fleet} />}
      {building === 'port' && <PortFace port={port} fleet={fleet} />}
      {building === 'inn' && <InnFace port={port} fleet={fleet} />}
    </CityPanel>
  )
}

/** THE PORT — the yard and the shipwright as two rows; each opens its own face. The rows are the
 *  buildings PRESENT here (the same `hasBuilding` rule the desk reads), and their words are the
 *  face table's, never a second map. */
function PortFace({ port, fleet }: { port: SnapshotPort; fleet: FleetView | null }) {
  const t = useT()
  const yard = hasBuilding(port, 'building_yard')
  const repair = hasBuilding(port, 'shipyard')
  const [open, setOpen] = useState<'yard' | 'repair' | 'gear' | null>(null)
  // a face open is one step on the history: Back, Escape and its chip pressed again fold it
  const back = useBackLayer(useCallback(() => setOpen(null), []), open !== null)
  const buildWord = faceWord('building_yard')
  const repairWord = faceWord('shipyard')
  // 0424: the starter gear is sold at EVERY harbour (no building), so the Port always has this row
  const gearWord = faceWord('gear')
  // 2026-11-15: "Repair 0%" read as "0% repaired"; the figure shows only when there is damage to repair
  const hurt = fleet ? 1 - worstHullFraction(fleet) : 0
  const damage = hurt >= 0.005 ? formatPct(hurt, 0) : undefined
  return (
    <>
      {!yard && !repair && <Note tone="neutral" className="mb-2">{t('city.noYard')}</Note>}
      {/* THE PORT'S THREE FACES AS CHIPS (renewal slice 2): a press lights its chip and its face unfolds under the door's fold; the chips
          wrap and never move (b-port.md "Chip: a 44 px pill; rows of chips wrap") */}
      <div className="flex flex-wrap gap-2" role="group" aria-label={t('city.port')}>
        {yard && (
          <Chip on={open === 'yard'} onClick={() => (open === 'yard' ? back() : setOpen('yard'))} data-testid="city-port-yard">
            <Icon name={faceIcon('building_yard')} size={18} className="text-accent" />
            {buildWord}
          </Chip>
        )}
        {repair && (
          <Chip on={open === 'repair'} onClick={() => (open === 'repair' ? back() : setOpen('repair'))} data-testid="city-port-repair">
            <Icon name={faceIcon('shipyard')} size={18} className="text-accent" />
            {repairWord}
            {damage !== undefined && <span className="tabular-nums text-danger">{damage}</span>}
          </Chip>
        )}
        <Chip on={open === 'gear'} onClick={() => (open === 'gear' ? back() : setOpen('gear'))} data-testid="city-port-gear">
          <Icon name={faceIcon('gear')} size={18} className="text-accent" />
          {gearWord}
        </Chip>
      </div>
      {open !== null && (
        <Face key={open} testId={`city-port-${open}-page`}>
          {open === 'gear' ? (
            <PortGear fleet={fleet} />
          ) : open === 'yard' ? (
            <PortYard portId={port.id} fleet={fleet} tier={buildingTier(port, 'building_yard')} />
          ) : (
            <PortShipyard port={port} fleet={fleet} />
          )}
        </Face>
      )}
    </>
  )
}

/** THE INN — the crew you have and the captains drinking here, as two rows; both open the inn's
 *  one face as a packed page. The rows exist because the whole face overflowed the panel at both
 *  glasses (measured 873/548 at 390 and 633/504 at 1280, 2026-10-31). */
function InnFace({ port, fleet }: { port: SnapshotPort; fleet: FleetView | null }) {
  const t = useT()
  const room = useInn(port.id)
  const [open, setOpen] = useState(false)
  const back = useBackLayer(useCallback(() => setOpen(false), []), open)
  if (!hasBuilding(port, 'inn')) return <Note tone="neutral">{t('city.noInn')}</Note>
  const crew = fleet ? fleetCrew(fleet) : null
  return (
    <>
      {/* THE INN'S TWO FIGURES AS CHIPS (renewal slice 2): the crew aboard and the captains drinking here; either opens the inn under the
          door's fold, and lights while it stands */}
      <div className="flex flex-wrap gap-2" role="group" aria-label={t('city.inn')}>
        <Chip on={open} onClick={() => (open ? back() : setOpen(true))} data-testid="city-inn-crew">
          <Icon name={faceIcon('inn')} size={18} className="text-accent" />
          {t('inn.crew')}
          {crew && <span className="font-semibold tabular-nums text-ink">{formatOfTotal(crew.aboard, crew.max)}</span>}
        </Chip>
        <Chip on={open} onClick={() => (open ? back() : setOpen(true))} data-testid="city-inn-captains">
          <Icon name="captain" size={18} className="text-accent" />
          {t('inn.captainsHere')}
          {room.view && <span className="font-semibold tabular-nums text-ink">{formatInt(room.view.present.length)}</span>}
        </Chip>
      </div>
      {open && (
        <Face testId="city-inn-page">
          <PortInn port={port} alongside={fleet} trayMode="fold" />
        </Face>
      )}
    </>
  )
}
