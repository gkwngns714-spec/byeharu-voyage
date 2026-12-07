import { CargoRows } from '../../components/goods'
import { useWorld } from '../../live/worldStore'
import { fleetCargo, type Hulls } from '../../domain/fleet'
import { FleetHold } from './FleetHold'
// WHAT SHE CARRIES, AS ROWS.
//
// It was a three-column table (Good · Units · Bulk) with the name as a link and a `stowed` total
// row. A `Row` is the whole 52px band now.
//
// ── A ROW READS; IT NO LONGER SELLS (2026-09-09) ───────────────────────────────────────────────
// Each row used to hand a SELL intent to COMMAND's composer. The owner: *"Buy and sell should be
// in port - market … they should be located accordingly at different locations."* Selling happens
// on the quay she is lying at, and PORT's Trade face is that doorway — the same tile, the same
// tray, the same `issue` — so this face is what FLEETS is for: what you own. A second doorway to a
// door that exists was the thing that slice deleted, and COMMAND composes nothing now, so the
// chevron that led there is gone with the hand-off.
//
// THE FIGURE IS A COUNT, NOT A TONNAGE. `FleetShip.cargo` counts a good as the market counts it,
// and bulk (0.2–1.5 t a unit across data/goods.json) is applied by the server into `cargo_tuns`.
// Printing the count with a `t` after it would be wrong by the bulk on 397 of 523 goods, so the
// count rides bare and the hold-space truth — the served tuns — is the one closing row, where it
// agrees with the hold figures the fold prints elsewhere. No average-cost column: the server
// carries what is aboard, not what it cost; the price paid is on the Ledger.

// THE ROWS THEMSELVES are the design system's `CargoRows` since 2026-10-08 (a merchant's sheet
// prints the same rows); the names are resolved here, through the world's goods.
// WHAT THE HOLD IS MADE OF rides UNDER the rows, not beside them (owner row 179). The rows answer
// "which goods"; the breakdown answers "how much of the hold is goods at all" — the question the
// closing tonnage row raises and does not settle, because provisions share that hold and are not a
// cargo line. Mounted here rather than in the Supplies column because it is a reading of the HOLD,
// and the hold is this column's subject; Supplies is about days of endurance.
//
// ── ONE SHIP'S CARGO (owner, 2026-11-14: "when i press the ship, show cargo and supplies") ─────────────────
// The server serves cargo PER SHIP (`FleetShip.cargo`, `cargo_tuns`), so the ship page hands this face `{ ships: [ship] }` and the rows are
// her own goods, not a share worked out here. The same face still folds any number of hulls.
export function FleetCargo({ fleet }: { fleet: Hulls }) {
  const goodByCode = useWorld((s) => s.goodByCode)
  return (
    <>
      <CargoRows
        rows={fleetCargo(fleet).map((line) => ({
          code: line.code,
          name: goodByCode[line.code]?.name ?? line.code,
          category: goodByCode[line.code]?.category ?? '',
          class: goodByCode[line.code]?.class,
          qty: line.qty,
        }))}
        totalTons={fleet.ships.reduce((n, s) => n + s.cargo_tuns, 0)}
      />
      <FleetHold fleet={fleet} />
    </>
  )
}
