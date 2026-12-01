import { useMemo } from 'react'
import { SignedBars } from '../components/ui'
import { useT } from '../lib/i18n'
import type { LedgerEvent } from '../lib/rpc'
import { saleBars } from './saleOf'

// THE SALES OF THE TIME AWAY AS BARS (owner 2026-12-01: "While away i need records, a visual part too"): one bar a sale since she last
// pressed OK, oldest first, up and green for what the trip left, down and red for a loss. ONE drawing for HQ's While away block and its
// Records sheet. Every bar is the sale event's own `trip_net` (live/saleOf.ts); nothing is added up here.

/** About forty bars is the most that reads at 390 px (SignedBars.tsx). */
const BARS = 40

/** The bars of `events` (world.ledger's, newest first) newer than `sinceMs`. No sale: nothing is drawn, and no room is kept. */
export function SaleBars({ events, sinceMs, height, className = '', ...rest }: { events: readonly LedgerEvent[]; sinceMs: number | null; height: string; className?: string } & { 'data-testid'?: string }) {
  const t = useT()
  const bars = useMemo(() => saleBars(events, sinceMs, BARS), [events, sinceMs])
  if (bars.length === 0) return null
  return (
    <div className={className} data-values={bars.map((b) => b.value).join(' ')} {...rest}>
      <SignedBars bars={bars} label={t('history.saleBars')} height={height} />
    </div>
  )
}
