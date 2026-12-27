import { Clip, FigurePair } from '../components/ui'
import { signed } from '../features/city/board/rateLines'
import { useT } from '../lib/i18n'
import { weekSum, type WeekRow } from './useWeek'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// ONE WEEK'S RESULT, A ROW A FLEET (UX plan 2026-12-15, step A1; migration 0584: the week is kept on the server)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
// Her fleet's name, EARNED (the server's figure for the week: her sales' profit) and, where she sent a plan in that week, PLANNED beside
// it (her plan's figure, kept by the server). HQ's "Last week" tray and History's two periods both draw THIS, from the same rows
// (live/useWeek.ts `weekResult`), so the two cannot disagree. A FIXED SHAPE: a row a fleet from the first frame, Earned "…" until the
// week answers; no plan, no Planned (an absent figure is an absence, never a dash), and the row keeps its height either way.
// `WeekSum` is the same rows' Earned in all, in the same signed figure.

export function WeekRows({ rows, rowTestId }: { rows: readonly WeekRow[]; rowTestId: string }) {
  const t = useT()
  return (
    <ul className="flex flex-col">
      {rows.map((r) => (
        <li key={r.fleet.id} className="flex flex-col gap-1 border-t border-hairline py-3 first:border-t-0" data-testid={rowTestId} data-fleet={r.fleet.id} data-planned={r.plan ? (r.plan.week ?? r.plan.planned) : undefined} data-earned={r.earned ?? undefined}>
          <Clip className="font-name text-t-body font-bold text-ink">{r.fleet.name}</Clip>
          <div className="flex flex-wrap items-end gap-x-6 gap-y-1">
            <FigurePair label={t('week.earned')} value={r.earned === null ? '…' : signed(r.earned)} size="figure" tone={(r.earned ?? 0) > 0 ? 'success' : undefined} />
            {r.plan && <FigurePair label={t('week.planned')} value={signed(r.plan.week ?? r.plan.planned)} />}
          </div>
        </li>
      ))}
    </ul>
  )
}

/** A week's Earned over all her fleets (`weekSum` of the same rows), "…" until the week answers. */
export function WeekSum({ rows, className = '', ...rest }: { rows: readonly WeekRow[]; className?: string } & { 'data-testid'?: string; 'data-period'?: string }) {
  const sum = weekSum(rows)
  return (
    <span className={`tabular-nums ${className}`} {...rest}>
      {sum === null ? '…' : signed(sum)}
    </span>
  )
}
