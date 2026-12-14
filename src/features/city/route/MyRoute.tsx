import { Button, Chip, FOLD, FigurePair, FoldMark, Note, Paper, TEXT_HEAD_CLASS } from '../../../components/ui'
import { formatRealShort, instantMs } from '../../../lib/format'
import { useT } from '../../../lib/i18n'
import type { FleetView } from '../../../lib/rpc'
import { clearFleetJob, litAway, useAwayReport } from '../../../live/useAwayReport'
import { useWeek, useWeekPlans, type SentPlan } from '../../../live/useWeek'
import { portNameOf, useWorld } from '../../../live/worldStore'
import { WeekNewsLine } from '../../../live/WeekNewsLine'
import { toggleHq } from '../../../app/hqPlace'
import { signed } from '../board/rateLines'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// MY ROUTE, IN BEST MOVE'S SLOT ON HQ (owner row 411, 2026-12-08: "아니 없애야해 ... 1주일동안 어떤 루트로 너가 짜는지가 중요한걸로";
// docs/design/week-route-2026-12-08/PLAN.md §2)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// THE GAME NEVER GIVES THE ANSWER. The card shows only what she chose: one row a fleet,
//   A  no plan this week   "No plan" and Plan week (the plan opens in place: HQ's fold, features/city/route/WeekPlan.tsx)
//   B  planning            the fold, under the card
//   C  running             her stops, Planned (her plan's figure at the prices she knew, kept on this device: live/useWeek.ts) against
//                          Earned (her ledger by fleet this week, world.week_prices, 0572); Repeat on while the plan is her fleet's job
//   D  the week turned     last week's Planned against Earned, and "New prices": keep the plan (Repeat runs on) or plan again
// The week's clock stands in the head while the owner's weekly prices are lit (week_prices_enabled): the time left to the turn.

const WEEK_MS = 7 * 86_400_000

/** THE WEEK-END CARD (owner row 413 R2): when a week has turned, once, her route of the week just ended, planned against earned, one row
 *  a fleet that had a plan. Planned is her own figure kept on this device (live/useWeek.ts); Earned is her ledger by fleet last week
 *  (world.week_prices `last`, the same figure the card's Earned has all week). Closed, it does not come back for that week. */
function WeekEndCard({ rows, named, onClose }: {
  rows: { fleet: FleetView; plan: SentPlan; earned: number | null }[]
  named: boolean
  onClose: () => void
}) {
  const t = useT()
  return (
    <div className="flex flex-col gap-2 rounded-control bg-surface-sunk px-3 py-3" data-testid="hq-route-last">
      <div className={`min-h-6 ${TEXT_HEAD_CLASS}`}>
        <span className="flex-1 text-t-label font-semibold text-ink">{t('week.lastWeek')}</span>
        <Button size="sm" variant="secondary" onClick={onClose} data-testid="hq-route-last-close">
          {t('common.close')}
        </Button>
      </div>
      {rows.map((r) => (
        <div key={r.fleet.id} className="flex flex-wrap items-baseline gap-x-6 gap-y-1" data-testid="hq-route-last-row" data-fleet={r.fleet.id} data-planned={r.plan.planned} data-earned={r.earned ?? undefined}>
          {named && <span className="font-name text-t-body font-bold text-ink">{r.fleet.name}</span>}
          <FigurePair label={t('week.planned')} value={signed(r.plan.planned)} />
          <FigurePair label={t('week.earned')} value={r.earned === null ? '…' : signed(r.earned)} tone={(r.earned ?? 0) > 0 ? 'success' : undefined} />
        </div>
      ))}
      <span className="text-t-caption text-ink-muted">{t('week.newWeek')}</span>
    </div>
  )
}

function stopsLine(stops: readonly string[], name: (c: string) => string): string {
  return stops.map(name).join(' → ')
}

function FleetRoute({ fleet, named, plan, earned, repeating }: {
  fleet: FleetView
  /** Her name on the row: only for a company of two fleets or more (one fleet's name stands once on HQ, in her worker row). */
  named: boolean
  /** Her plan for this week, or null. */
  plan: SentPlan | null
  earned: number | null
  /** Her fleet's standing job repeats a route (0481 `fixed`). */
  repeating: boolean
}) {
  const t = useT()
  const portByCode = useWorld((s) => s.portByCode)
  const name = (c: string) => portNameOf(portByCode, c)
  const orders = fleet.queue.length
  return (
    <li className="flex flex-col gap-2 border-t border-hairline pt-3 first:border-t-0 first:pt-0" data-testid="hq-route-row" data-fleet={fleet.id} data-planned={plan?.planned} data-earned={earned ?? undefined}>
      <div className={`min-h-6 ${TEXT_HEAD_CLASS}`}>
        {named && <span className="font-name text-t-heading font-bold text-ink">{fleet.name}</span>}
        <span className="text-t-caption text-ink-muted">
          {fleet.status !== 'DOCKED' ? t('week.sailing') : orders > 0 ? t('week.orders', { n: orders }) : ''}
        </span>
      </div>
      {plan ? (
        <>
          <p className="text-t-body text-ink" data-testid="hq-route-stops">
            {stopsLine(plan.stops, name)}
          </p>
          <div className="flex flex-wrap gap-x-6 gap-y-1">
            <FigurePair label={t('week.planned')} value={signed(plan.planned)} size="figure" />
            <FigurePair label={t('week.earned')} value={earned === null ? '…' : signed(earned)} size="figure" tone={(earned ?? 0) > 0 ? 'success' : undefined} />
          </div>
        </>
      ) : (
        <p className="text-t-body text-ink-muted">{t('week.noPlan')}</p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant={plan ? 'secondary' : 'primary'} onClick={() => toggleHq({ sheet: 'route', fleet: fleet.id })} {...FOLD} data-testid="hq-route-plan">
          {plan ? t('week.edit') : t('week.plan')}
          <FoldMark size={14} />
        </Button>
        {repeating && (
          <Chip on onClick={() => void clearFleetJob(fleet.id)} data-testid="hq-route-repeat">
            {t('week.repeatOn')}
          </Chip>
        )}
      </div>
    </li>
  )
}

export function MyRoute() {
  const t = useT()
  const fleets = useWorld((s) => s.fleets)
  const week = useWeek()
  const plans = useWeekPlans((s) => s.plans)
  const before = useWeekPlans((s) => s.before)
  const seen = useWeekPlans((s) => s.seen)
  const closeCard = useWeekPlans((s) => s.close)
  const away = litAway(useAwayReport().view ?? null)
  const nextMs = instantMs(week?.next)
  const nowMs = instantMs(week?.now)
  const left = week?.on && nextMs !== null && nowMs !== null ? t('week.left', { t: formatRealShort(nextMs - nowMs) }) : null
  const thisWeek = week?.week ?? null
  // the week-end card: the plan she made last week (the one standing from it, or the one a new plan replaced), per fleet
  const ended = fleets.flatMap((f) => {
    const p = plans[f.id] ?? null
    const prior = thisWeek ? (p && p.week !== thisWeek ? p : (before[f.id] ?? null)) : null
    return prior && (instantMs(thisWeek) ?? 0) - (instantMs(prior.week) ?? 0) <= WEEK_MS
      ? [{ fleet: f, plan: prior, earned: week ? (week.last[f.id] ?? 0) : null }]
      : []
  })
  return (
    <Paper name={t('week.title')} trailing={left ? <span className="text-t-label text-ink-muted" data-testid="hq-route-clock">{left}</span> : undefined} data-testid="hq-route" data-week={thisWeek ?? undefined} label={t('week.title')}>
      {thisWeek && ended.length > 0 && seen !== thisWeek && <WeekEndCard rows={ended} named={fleets.length > 1} onClose={() => closeCard(thisWeek)} />}
      {/* her rows stand from the first frame (her fleets are the world's): the week's read only fills places already there
          (tests/pages.standStill.spec.ts) */}
      {fleets.length === 0 ? (
        <Note tone="neutral">{t('week.noFleet')}</Note>
      ) : (
        <ul className="flex flex-col gap-3" data-testid="hq-route-fleets">
          {fleets.map((f) => {
            const p = plans[f.id] ?? null
            const current = p && thisWeek && p.week === thisWeek ? p : null
            return (
              <FleetRoute
                key={f.id}
                fleet={f}
                named={fleets.length > 1}
                plan={current}
                earned={week ? (week.earned[f.id] ?? 0) : null}
                repeating={away?.jobs.some((j) => j.fleet === f.id && j.kind === 'fixed') ?? false}
              />
            )
          })}
        </ul>
      )}
      <WeekNewsLine className="border-t border-hairline pt-3" />
    </Paper>
  )
}
