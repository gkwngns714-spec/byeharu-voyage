import { useState } from 'react'
import { Note, Row } from '../../components/ui'
import type { FleetView } from '../../lib/rpc'
import { inBattle } from '../../domain/fleet'
import { FleetMore } from './FleetMore'
import { FleetShips } from './FleetShips'
import { RenameFleet } from './RenameFleet'
import { useT } from '../../lib/i18n'
import { shown } from '../../app/launchList'

// THE FLEET'S TRAY: HER SHIPS (name, hull, hold) AND RENAME — UX plan 2026-12-15, slice B8 (PLAN section 7, Fleets).
//
// Before B8 this page was the first of four levels (fleet, whole fleet, ship, Stats). Now it is the one: her ships, one row each, and
// Rename under them. The whole-fleet page (FleetMore.tsx: totals, Command, places) and a ship's page (FleetShipPage.tsx: cargo,
// supplies, Stats, Move) stand behind the launch list's `fleetPages`; hidden, there is no row to press and the page stops here.
//
// Rows 6, 15, 25, 28, 45: pressing a control SELECTS; nothing at or above the press moves. This region stands on the `DetailPage`
// FleetsScreen mounts (`fleet-page`), in the card's own slot. tests/fleets.design.spec.ts measures it.

export function FleetFold({ fleet, openShipId, onOpenShip }: { fleet: FleetView; openShipId: string | null; onOpenShip: (shipId: string) => void }) {
  const t = useT()
  const [more, setMore] = useState(false)

  return (
    // `flex flex-col` so the first row's margin cannot collapse through this box.
    <div role="region" aria-label={t('fleets.unfolded', { name: fleet.name })} className="flex flex-col pb-4" data-testid="fleet-fold">
      {fleet.ships.length === 0 ? (
        <>
          <Row label={t('fleets.noShips')} tone="muted" hairline={false} data-testid="fleet-no-ships" />
          {/* F5: the server leaves an empty fleet unable to sail; say so, and say how a ship comes to it */}
          <Note tone="neutral" data-testid="fleet-empty-how">
            {t('fleets.emptyFleet')}
          </Note>
          {/* 0354: an empty fleet keeps her name, and may take a new one */}
          <RenameFleet fleet={fleet} className="mt-4 w-full" />
        </>
      ) : (
        <>
          <FleetShips fleet={fleet} openShipId={openShipId} onOpenShip={onOpenShip} />
          {/* THE ONE DOOR to everything that is the fleet's as a whole (FleetMore.tsx), while the launch list shows it */}
          {shown('fleetPages') && (
            <Row
              label={t('fleets.wholeFleet')}
              value={inBattle(fleet) ? <span className="text-t-caption text-warning">{t('fight.battle')}</span> : undefined}
              chevron
              tone={more ? 'accent' : 'muted'}
              onClick={() => setMore(true)}
              hairline={false}
              className="mt-2 border-t border-edge"
              data-testid="fleet-more"
            />
          )}
          {more && <FleetMore fleet={fleet} onClose={() => setMore(false)} />}
          {/* RENAME stands here, once (it was on this page and on the whole-fleet page) */}
          <RenameFleet fleet={fleet} className="mt-4 w-full" />
        </>
      )}
    </div>
  )
}
