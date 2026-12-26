import type { ReactNode } from 'react'
import { Paper, Segmented, Skeleton, refusalWords } from '../../../components/ui'
import { fleetHoldTotal, fleetHoldUsed } from '../../../domain/fleet'
import { formatOfTotal } from '../../../lib/format'
import type { FleetView, ManifestReceipt, Refusal } from '../../../lib/rpc'
import { useLocale, useT } from '../../../lib/i18n'

// THE PARTS BOTH OF TRADE'S FACES STAND ON (owner row 406, Leg 1 "Trade in one visit"; UX plan 2026-12-15, slice B5): the Buy | Sell
// switch, and the one bill line (her hold as it will stand after the press, the money, the press).

export type TradeFace = 'buy' | 'sell'

type Marks = { 'data-testid'?: string } & Record<`data-${string}`, string | number | boolean | undefined>

/** BUY | SELL (| JOBS): the tab's faces. A press only changes the face; the city in hand stays. `jobs`: the third face, Jobs (the ship
 *  jobs of the city in hand, JobsFace.tsx), where the launch list shows it: whether it is the one open, and its press. Buy and Sell stay
 *  the two sides of a trade (`TradeFace`); Jobs is a face beside them, not a third side. */
export function FaceTabs({ face, onFace, jobs }: { face: TradeFace; onFace: (f: TradeFace) => void; jobs?: { open: boolean; onOpen: () => void } }) {
  const t = useT()
  const shownFace: TradeFace | 'jobs' = jobs?.open ? 'jobs' : face
  return (
    <div data-testid="trade-face" data-face={shownFace}>
      <Segmented<TradeFace | 'jobs'>
        fill
        label={t('desk.faces')}
        value={shownFace}
        onChange={(f) => (f === 'jobs' ? jobs?.onOpen() : onFace(f))}
        segments={[
          { id: 'buy', label: t('desk.buy'), testid: 'trade-face-buy' },
          { id: 'sell', label: t('desk.sell'), testid: 'trade-face-sell' },
          ...(jobs ? [{ id: 'jobs' as const, label: t('jobs.face'), testid: 'trade-face-jobs' }] : []),
        ]}
      />
    </div>
  )
}

/** THE ONE BILL LINE: the figures and the one brass press on one line, under the faces, on both of them. IT IS ALWAYS AS HIGH, empty or
 *  full, waiting or refused, so no press moves the goods under it. `word`: she cannot trade at the city in hand (at sea, or it is another
 *  city's board), and the word stands where the press would. */
export function BillBar({
  label,
  children,
  refusal = null,
  press,
  word,
  ...rest
}: {
  label: string
  children: ReactNode
  /** The server refused the whole press: its reason, in the figures' place. */
  refusal?: Refusal | null
  press?: ReactNode
  word?: string
} & Marks) {
  const locale = useLocale()
  return (
    <Paper label={label} className="h-14 flex-row! items-center gap-3! px-3! py-2!" {...rest}>
      {refusal ? (
        <p role="status" className="line-clamp-2 min-w-0 flex-1 text-t-caption text-danger" title={refusal.sentence} data-testid="bill-refusal" data-code={refusal.code}>
          {refusalWords(locale, refusal.code, refusal.figures, refusal.sentence) || refusal.sentence}
        </p>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-4 max-[374px]:gap-3">{children}</div>
      )}
      {press ?? (
        <span className="shrink-0 text-t-label font-semibold text-ink-muted" data-testid="trade-prices-only">
          {word}
        </span>
      )}
    </Paper>
  )
}

/** ONE FIGURE OF THE BILL LINE: its word over it. A figure not served yet is a pulse of its own size, never a dash. */
export function BillCell({
  label,
  value,
  tone = 'ink',
  waiting = false,
  dim = false,
  className = '',
  ...rest
}: {
  label: string
  /** The figure, written; null: none to show (the cell keeps its place). */
  value: string | null
  tone?: 'ink' | 'success' | 'danger'
  waiting?: boolean
  dim?: boolean
  className?: string
} & Marks) {
  return (
    <span className={`flex shrink-0 flex-col whitespace-nowrap ${className}`} {...rest}>
      <span className="text-t-caption leading-4 text-ink-muted">{label}</span>
      {waiting ? (
        <Skeleton className="my-1 h-4 w-12" />
      ) : (
        <b
          className={`text-t-body leading-6 font-bold tabular-nums transition-opacity ${tone === 'success' ? 'text-success' : tone === 'danger' ? 'text-danger' : 'text-ink'} ${dim ? 'opacity-60' : ''}`}
          data-figure=""
        >
          {value ?? ' '}
        </b>
      )}
    </span>
  )
}

/** HER HOLD AFTER THE PRESS, in tons. Both figures are served: what she carries (the fleet's own read) and what the lines on the bill move
 *  it by (the dry run's `hold.tuns_delta`). With no bill yet it is her hold as it is. */
export function HoldCell({ fleet, receipt = null, dim = false, className }: { fleet: FleetView; receipt?: ManifestReceipt | null; dim?: boolean; className?: string }) {
  const t = useT()
  const total = fleetHoldTotal(fleet)
  const used = fleetHoldUsed(fleet)
  const after = Math.max(0, Math.min(total, Math.round(used + (receipt?.hold.tuns_delta ?? 0))))
  return (
    <BillCell
      label={t('desk.holdAfter')}
      value={formatOfTotal(after, total)}
      dim={dim}
      className={className}
      data-testid="trade-hold"
      data-after={after}
      data-total={total}
      data-now={Math.round(used)}
    />
  )
}
