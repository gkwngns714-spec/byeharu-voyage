import { useMemo, useState } from 'react'
import { Button, Clip, FOLD, FoldMark, Row, SheetSection } from '../../../components/ui'
import { openHq } from '../../../app/hqPlace'
import { useShellState } from '../../../app/shellState'
import { fleetCrew, whereabouts, whereLine } from '../../../domain/fleet'
import { formatInt } from '../../../lib/format'
import { useT } from '../../../lib/i18n'
import type { FleetView, YourCaptain } from '../../../lib/rpc'
import { FleetShipSheet } from '../../../live/FleetShipSheet'
import { portNameOf, useWorld } from '../../../live/worldStore'
import { FigureLine } from './assignParts'

// THE SHIPS OF HER COMPANY, ON THE COMPANY PAGE (docs/design/hq-board-2026-12-01.md slice 1; the owner, 2026-12-01: "your captains at
// hand, your idle ships, crews etc. - so that i can assign them"). One line a fleet: where she lies, her hands, her wages a day; under
// it one row a ship, naming who sits in her cabins. EVERY FIGURE IS SERVED: `fleetCrew` is the one reading of her hands, `totals.
// wages_day` the wage authority's figure (0354), `seats` the cabins (0157). Two doors, both the game's own and neither re-made here:
// the Inn (crew is hired and let go there, a captain signed there sits in her at once) and a ship's sheet (its Cabins seat a captain
// he keeps, or put one ashore). A fleet at sea keeps her line and her rows at the same height: Inn is drawn off, the ship's sheet
// opens to read.

export function ShipList({ captains }: { captains: readonly YourCaptain[] }) {
  const t = useT()
  const fleets = useWorld((s) => s.fleets)
  const portByCode = useWorld((s) => s.portByCode)
  const { nowMs } = useShellState()
  const [open, setOpen] = useState<{ fleet: string; ship: string } | null>(null)
  const shown = useMemo(() => fleets.find((f) => f.id === open?.fleet) ?? null, [fleets, open])
  // AT HAND: in no ship AND not away leading the land party (the roster reads her "Land party", so no row may offer her a seat)
  const ashore = captains.some((c) => c.ship === null && c.party == null)
  if (fleets.length === 0) return null
  return (
    <SheetSection heading={t('hq.ships')} data-testid="company-ships">
      <ul className="flex flex-col gap-3">
        {fleets.map((f) => (
          <li key={f.id}>
            <FleetLine fleet={f} where={whereLine(whereabouts(f), (c) => portNameOf(portByCode, c), nowMs)} ashore={ashore} onShip={(ship) => setOpen({ fleet: f.id, ship })} />
          </li>
        ))}
      </ul>
      {shown !== null && open !== null && <FleetShipSheet fleet={shown} shipId={open.ship} onClose={() => setOpen(null)} />}
    </SheetSection>
  )
}

function FleetLine({ fleet, where, ashore, onShip }: { fleet: FleetView; where: string; ashore: boolean; onShip: (ship: string) => void }) {
  const t = useT()
  const crew = fleetCrew(fleet)
  const docked = fleet.status === 'DOCKED' && fleet.port !== null
  return (
    <div className="rounded-card bg-surface px-3 py-2" data-testid="company-fleet" data-fleet={fleet.id} data-docked={docked}>
      <div className="flex min-h-11 items-center gap-2">
        <span className="min-w-0 flex-1 text-t-body">
          <Clip>{`${fleet.name} · ${where}`}</Clip>
        </span>
        <Button
          variant="secondary"
          disabled={!docked}
          onClick={() => fleet.port !== null && openHq({ sheet: 'inn', port: fleet.port, fleet: fleet.id })}
          {...(docked ? FOLD : {})}
          data-testid="company-inn"
        >
          {t('city.inn')}
          {docked && <FoldMark />}
        </Button>
      </div>
      <FigureLine testid="company-fleet-facts">
        <span className={crew.short > 0 ? 'text-danger' : ''} data-testid="company-crew" data-aboard={crew.aboard} data-max={crew.max} data-short={crew.short}>
          {t('hq.shipCrew', { a: formatInt(crew.aboard), b: formatInt(crew.max) })}
        </span>
        {fleet.totals !== undefined && (
          <span data-testid="company-wages" data-wages={fleet.totals.wages_day}>
            {t('hq.shipWages', { n: formatInt(Math.round(fleet.totals.wages_day)) })}
          </span>
        )}
      </FigureLine>
      {fleet.ships.map((s, i) => {
        const seated = (s.seats?.list ?? []).flatMap((x) => (x.captain ? [x.captain.name] : []))
        const empty = (s.seats?.list ?? []).some((x) => x.captain === null)
        const seat = docked && empty && ashore
        return (
          <Row
            key={s.id}
            label={<Clip>{s.name}</Clip>}
            value={
              <span className={seat ? 'text-accent' : 'text-ink-muted'} data-testid="company-ship-seat">
                {seat ? t('hq.seat') : seated.length > 0 ? seated.join(', ') : t('hq.noCaptain')}
              </span>
            }
            chevron
            hairline={i < fleet.ships.length - 1}
            onClick={() => onShip(s.id)}
            data-testid="company-ship"
            data-seat={seat}
          />
        )
      })}
    </div>
  )
}
