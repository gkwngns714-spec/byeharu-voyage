import { Hint, Skeleton } from '../../../components/ui'
import { boundForLabel, fleetCargo, paidPerTun, whereabouts, whereLine } from '../../../domain/fleet'
import { useShellState } from '../../../app/shellState'
import { formatRealShort } from '../../../lib/format'
import { useT } from '../../../lib/i18n'
import type { FleetView } from '../../../lib/rpc'
import { useFleetHold } from '../../../live/useFleetHold'
import { portNameOf, useWorld } from '../../../live/worldStore'
import { RunBill } from './RunBill'
import { billOfAboard, billOfHold } from './billOf'

// WHERE SHE IS, AND WHAT SHE CARRIES (owner row 404, 2026-12-07: "when i press gaviota, my fleet in hq below party, i want to see what
// i have in ship (quantity), how much it bought, and how much it will sell. where it is and where it is heading.")
//
//     At sea   Lisbon → Seville   arrives in 12m
//     Cargo
//     Raw Silk  80 units          Each    Total
//     Bought                       493   39,440
//     Sell    Seville              602   48,160
//     Tax                                 1,200
//     Profit                             +7,520
//
// WHERE: her fleet as world.fleets serves it (the one rule, domain/fleet `whereabouts`), the harbour she left as world.workers serves it,
// and the bar's own arrival instant. CARGO: one bill a good aboard (RunBill, the block every run on HQ is said in). The units are her
// ships' own; what she paid, the harbour of the sale, the sale, the tax and the profit are world.fleet_hold's (0560: world.quote at that
// harbour's price now, asked once when the sheet opens). Nothing is worked out here. A figure not served is left out: goods of unknown
// cost say no Bought line and no profit; goods that were not bought say so; a harbour that does not trade a good says no Sell line.
// A server before 0560 refuses the read: the bills then say the good, its units and what she paid a unit, as before.

/** Where she lies, or where she sails from and to and when she arrives. `from`: the harbour she left (a CODE), `etaMs`: her arrival. */
export function FleetWhere({ fleet, from, etaMs }: { fleet: FleetView; from: string | null; etaMs: number | null }) {
  const t = useT()
  const { nowMs } = useShellState()
  const portByCode = useWorld((s) => s.portByCode)
  const name = (code: string) => portNameOf(portByCode, code)
  const w = whereabouts(fleet)
  const sailing = w.kind === 'sailing'
  const eta = sailing ? (etaMs ?? w.etaMs) : null
  const place = sailing ? `${from ? name(from) : ''} → ${boundForLabel(w, name)}`.trim() : whereLine(w, name)
  return (
    <div
      className="flex flex-wrap items-baseline gap-x-2 border-b border-hairline py-2 text-t-body"
      data-testid="corp-sheet-where"
      data-kind={w.kind}
      data-at={w.kind === 'docked' ? w.port : undefined}
      data-from={sailing ? (from ?? undefined) : undefined}
      data-to={sailing ? (w.to ?? undefined) : undefined}
    >
      <span className="whitespace-nowrap text-ink-muted">{t(sailing ? 'corp.atSea' : 'corp.at')}</span>
      <span className="min-w-0 break-words text-ink" data-testid="corp-sheet-place">{place}</span>
      {eta !== null && eta > nowMs && (
        <span className="whitespace-nowrap tabular-nums text-ink-muted" data-testid="corp-sheet-arrives">{t('corp.arrivesIn', { t: formatRealShort(eta - nowMs) })}</span>
      )}
    </div>
  )
}

/** Her cargo: one bill a good aboard, by the good's code. */
export function HoldBills({ fleet }: { fleet: FleetView }) {
  const t = useT()
  const read = useFleetHold(fleet)
  const aboard = fleetCargo(fleet)
  const served = read.view && read.view.fleet === fleet.id ? read.view.cargo : null
  return (
    <section className="mb-2" data-testid="corp-sheet-cargo" data-goods={aboard.length} data-served={served !== null}>
      <h2 className="pb-1 pt-2 text-t-caption text-ink-faint">{t('hq.cargo')}</h2>
      {aboard.length === 0 ? (
        <Hint className="mt-0" data-testid="corp-sheet-hold-empty">{t('desk.holdEmpty')}</Hint>
      ) : read.view === null && read.loading ? (
        aboard.map((c) => <Skeleton key={c.code} className="mb-2 h-28 w-full" />)
      ) : (
        aboard.map((c) => {
          // the served row of this good, while it is of the units she carries now (an older answer's row is not drawn against new units)
          const row = served?.find((r) => r.good === c.code && r.units === c.qty)
          return <RunBill key={c.code} bill={row ? billOfHold(row) : billOfAboard(c.code, c.qty, paidPerTun(fleet, c.code))} className="border-b border-hairline py-2" testid="corp-sheet-hold" />
        })
      )}
    </section>
  )
}
