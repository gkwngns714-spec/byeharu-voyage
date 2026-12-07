import { fleetCargo } from '../domain/fleet'
import { worldFleetHold, type FleetHold, type FleetView } from '../lib/rpc'
import { useServedRead, type ServedRead } from './useServedRead'

// WHAT HER HOLD SELLS FOR (0560 `world.fleet_hold`, owner row 404): every good aboard her fleet with what she paid and what it fetches
// now at the harbour it is bound for. HOW OFTEN: once when her sheet opens, and once more when what the answer is of changes (her hold,
// where she lies, where she is bound, her queue: her fleet's version). NEVER ON THE BEAT (`trigger` 0): a sheet that stands asks nothing.
// A kept answer is good for a minute. Before 0560 is on the server the read is refused: `view` is null and the sheet says no sale.

const KEPT_MS = 60_000

export function useFleetHold(fleet: FleetView | null): ServedRead<FleetHold> {
  const question = fleet
    ? `${fleet.version}:${fleet.port ?? ''}:${fleet.voyage?.to ?? ''}:${fleetCargo(fleet).map((c) => `${c.code}=${c.qty}`).join(',')}`
    : null
  return useServedRead<FleetHold>(fleet?.id ?? null, () => worldFleetHold(fleet?.id ?? ''), { question, trigger: 0, name: 'fleetHold', freshMs: KEPT_MS })
}
