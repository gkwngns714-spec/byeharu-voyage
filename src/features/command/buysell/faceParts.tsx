import type { ReactNode } from 'react'
import { Bar, Segmented, Skeleton } from '../../../components/ui'
import { fleetHoldTotal, fleetHoldUsed } from '../../../domain/fleet'
import { formatInt, formatTons } from '../../../lib/format'
import type { FleetView, ManifestReceipt } from '../../../lib/rpc'
import { useT } from '../../../lib/i18n'

// THE PARTS BOTH OF TRADE'S FACES STAND ON (owner row 406, Leg 1 "Trade in one visit"; docs/design/ux-convenience-2026-12-07/PLAN.md):
// the Buy | Sell switch, her hold as it will stand after the press, and a line of the one bill.

export type TradeFace = 'buy' | 'sell'

/** BUY | SELL: the tab's two faces. A press only changes the face; the city in hand stays. */
export function FaceTabs({ face, onFace }: { face: TradeFace; onFace: (f: TradeFace) => void }) {
  const t = useT()
  return (
    <div data-testid="trade-face" data-face={face}>
      <Segmented<TradeFace>
        fill
        label={t('desk.faces')}
        value={face}
        onChange={onFace}
        segments={[
          { id: 'buy', label: t('desk.buy'), testid: 'trade-face-buy' },
          { id: 'sell', label: t('desk.sell') },
        ]}
      />
    </div>
  )
}

/** HER HOLD AFTER THE PRESS: the tons aboard now, solid, and what the lines on the bill add or take, as the bar's wash. Both figures are
 *  served: what she carries (the fleet's own read) and what the lines move it by (the dry run's `hold.tuns_delta`). With no bill yet
 *  the bar is her hold as it is. */
export function HoldAfter({ fleet, receipt, dim }: { fleet: FleetView; receipt: ManifestReceipt | null; dim: boolean }) {
  const t = useT()
  const used = fleetHoldUsed(fleet)
  const total = fleetHoldTotal(fleet)
  const delta = receipt?.hold.tuns_delta ?? 0
  const after = Math.max(0, Math.min(total, Math.round(used + delta)))
  const pct = (n: number) => (total > 0 ? (n / total) * 100 : 0)
  return (
    <div className="flex min-w-0 flex-col gap-1" data-testid="trade-hold" data-after={after} data-total={total} data-now={Math.round(used)}>
      <span className="flex items-baseline justify-between gap-2 text-t-caption text-ink-muted">
        <span>{t('desk.holdAfter')}</span>
        <b className={`text-t-label font-bold tabular-nums text-ink transition-opacity ${dim ? 'opacity-60' : ''}`} data-testid="trade-hold-figure">
          {t('desk.holdOf', { n: formatInt(after), total: formatTons(total) })}
        </b>
      </span>
      <Bar pct={pct(used)} pending={pct(after) - pct(used)} label={t('desk.holdRoom')} />
    </div>
  )
}

/** ONE LINE OF THE BILL: its word and its figure. The line always stands and is always as high (its place is held, so the press under
 *  the bill never moves); a figure not served yet is a pulse of its own size, never a dash. */
export function BillLine({
  label,
  value,
  tone = 'ink',
  total = false,
  waiting = false,
  dim = false,
  ...rest
}: {
  label: ReactNode
  /** The figure, written; null: none to show (the line keeps its place). */
  value: string | null
  tone?: 'ink' | 'success' | 'danger'
  /** The bill's last line: heavier, under a rule. */
  total?: boolean
  waiting?: boolean
  dim?: boolean
} & { 'data-testid'?: string }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 ${total ? 'h-9 border-t border-paper-ink/25 pt-2' : 'h-6'}`} {...rest}>
      <span className={total ? 'text-t-label font-semibold text-ink' : 'text-t-label text-ink-muted'}>{label}</span>
      {waiting ? (
        <Skeleton className="h-4 w-16" />
      ) : (
        <b
          className={`tabular-nums transition-opacity ${total ? 'text-t-body' : 'text-t-label'} font-bold ${tone === 'success' ? 'text-success' : tone === 'danger' ? 'text-danger' : 'text-ink'} ${dim ? 'opacity-60' : ''}`}
          data-figure=""
        >
          {value ?? ' '}
        </b>
      )}
    </div>
  )
}
