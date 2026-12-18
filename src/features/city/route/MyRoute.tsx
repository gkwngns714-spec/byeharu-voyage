import { useState } from 'react'
import { Button, Chip, Clip, FigurePair, Note, Paper, Row, Tray, useBackLayer, type TrayDetent } from '../../../components/ui'
import { useShellState } from '../../../app/shellState'
import { whereabouts, whereLine } from '../../../domain/fleet'
import { instantMs } from '../../../lib/format'
import { useT } from '../../../lib/i18n'
import type { FleetView } from '../../../lib/rpc'
import { clearFleetJob, litAway, useAwayReport } from '../../../live/useAwayReport'
import { useWeek, useWeekLeft, useWeekNewsAt, useWeekPlans, type SentPlan } from '../../../live/useWeek'
import { portNameOf, useWorld } from '../../../live/worldStore'
import { WeekNewsLine } from '../../../live/WeekNewsLine'
import { openSend } from '../../../live/openSend'
import { signed } from '../board/rateLines'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// HQ IS THE WEEK (UX plan 2026-12-15, slice B6: docs/design/ux-review-2026-12-15/PLAN.md sections 5 and 7; owner row 411, 2026-12-08:
// "1주일동안 어떤 루트로 너가 짜는지가 중요한걸로")
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// THE GAME NEVER GIVES THE ANSWER. Under HQ's picture stand only the week and what she chose:
//   THIS WEEK    one paper: the time left to the week's turn (the one week clock, live/useWeek.ts `useWeekLeft`: the top bar prints
//                the same) and the week's two news lines (world.week_news)
//   HER FLEETS   ONE ROW A FLEET, the only fleet list on HQ: her name, where she is and when she arrives (the one where-rule,
//                domain/fleet `whereLine`), her stops, EARNED (big: the server's figure for this week, world.week_prices) with PLANNED
//                beside it (her plan's figure at the prices she knew, kept on this device), and Send (the one Send, live/openSend.ts)
//   LAST WEEK    one row with last week's Earned; a press opens the result in a tray (each fleet, Planned against Earned), any time.
//                It replaced the week-end card, which stood once and was gone when closed.
// A FIXED SHAPE: every row and figure has its place from the first frame; a read only fills it (tests/pages.standStill.spec.ts).
// The quest line rings `hq-route` (the rows), `hq-route-plan` (Send), `hq-route-row` and `hq-route-last` (domain/quests).

const WEEK_MS = 7 * 86_400_000

function stopsLine(stops: readonly string[], name: (c: string) => string): string {
  return stops.map(name).join(' → ')
}

function FleetRoute({ fleet, plan, earned, repeating, nowMs }: {
  fleet: FleetView
  /** Her plan for this week, or null. */
  plan: SentPlan | null
  /** Her Earned this week as served; null until the week has answered. */
  earned: number | null
  /** Her fleet's standing job repeats a route (0481 `fixed`). */
  repeating: boolean
  nowMs: number
}) {
  const t = useT()
  const portByCode = useWorld((s) => s.portByCode)
  const name = (c: string) => portNameOf(portByCode, c)
  return (
    <li className="flex flex-col gap-2 border-t border-hairline py-3 first:border-t-0 first:pt-0" data-testid="hq-route-row" data-fleet={fleet.id} data-planned={plan?.planned} data-earned={earned ?? undefined}>
      <div className="flex min-w-0 items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <Clip className="font-name text-t-heading font-bold text-ink">{fleet.name}</Clip>
          {/* where she is and, at sea, when she arrives: the one where-rule on the shell's one clock */}
          <span className="min-h-5 text-t-label text-ink-muted" data-testid="hq-route-where">
            {whereLine(whereabouts(fleet), name, nowMs)}
          </span>
        </div>
        <Button size="sm" variant={plan ? 'secondary' : 'primary'} className="shrink-0" onClick={() => openSend({ fleetId: fleet.id })} data-testid="hq-route-plan">
          {t('map.sendTitle')}
        </Button>
      </div>
      {plan ? (
        <p className="text-t-body break-words text-ink" data-testid="hq-route-stops">
          {stopsLine(plan.stops, name)}
        </p>
      ) : (
        <p className="text-t-body text-ink-muted">{t('week.noPlan')}</p>
      )}
      <div className="flex flex-wrap items-end gap-x-6 gap-y-1">
        <FigurePair label={t('week.earned')} value={earned === null ? '…' : signed(earned)} size="figure" tone={(earned ?? 0) > 0 ? 'success' : undefined} />
        {/* no plan, no Planned: an absent figure is an absence, never a dash (the line above says "No plan") */}
        {plan && <FigurePair label={t('week.planned')} value={signed(plan.planned)} />}
        {repeating && (
          <Chip on onClick={() => void clearFleetJob(fleet.id)} data-testid="hq-route-repeat">
            {t('week.repeatOn')}
          </Chip>
        )}
      </div>
    </li>
  )
}

/** One fleet's last week: the plan she made then (kept on this device; none: no figure) against what she earned (as served). */
interface LastRow {
  fleet: FleetView
  plan: SentPlan | null
  earned: number | null
}

/** LAST WEEK'S RESULT, in the kit's tray over the page (opening it moves nothing): one row a fleet, Earned beside Planned. Back,
 *  Escape and its close are one step (useBackLayer). */
function LastWeekTray({ rows, onClose }: { rows: readonly LastRow[]; onClose: () => void }) {
  const t = useT()
  const [detent, setDetent] = useState<TrayDetent>('half')
  const back = useBackLayer(onClose)
  return (
    <Tray detent={detent} onDetentChange={(next) => (next === 'closed' ? back() : setDetent(next))} title={t('week.lastWeek')} mode="docked" data-testid="hq-last-tray">
      <ul className="flex flex-col">
        {rows.map((r) => (
          <li key={r.fleet.id} className="flex flex-col gap-1 border-t border-hairline py-3 first:border-t-0" data-testid="hq-route-last-row" data-fleet={r.fleet.id} data-planned={r.plan?.planned} data-earned={r.earned ?? undefined}>
            <Clip className="font-name text-t-body font-bold text-ink">{r.fleet.name}</Clip>
            <div className="flex flex-wrap items-end gap-x-6 gap-y-1">
              <FigurePair label={t('week.earned')} value={r.earned === null ? '…' : signed(r.earned)} size="figure" tone={(r.earned ?? 0) > 0 ? 'success' : undefined} />
              {r.plan && <FigurePair label={t('week.planned')} value={signed(r.plan.planned)} />}
            </div>
          </li>
        ))}
      </ul>
    </Tray>
  )
}

export function HqWeek() {
  const t = useT()
  const { nowMs } = useShellState()
  const fleets = useWorld((s) => s.fleets)
  const week = useWeek()
  const left = useWeekLeft(nowMs)
  const news = useWeekNewsAt(null)
  const plans = useWeekPlans((s) => s.plans)
  const before = useWeekPlans((s) => s.before)
  // the Repeat chip: the Send tray's own Repeat is a standing job of hers (0481 `fixed`), read from the one report of them
  const away = litAway(useAwayReport().view ?? null)
  const [lastOpen, setLastOpen] = useState(false)
  const thisWeek = week?.week ?? null
  // last week, per fleet: the plan she made in it (the one still standing from it, or the one this week's plan replaced)
  const last: LastRow[] = fleets.map((f) => {
    const p = plans[f.id] ?? null
    const prior = thisWeek ? (p && p.week !== thisWeek ? p : (before[f.id] ?? null)) : null
    const ofLastWeek = prior !== null && (instantMs(thisWeek) ?? 0) - (instantMs(prior.week) ?? 0) <= WEEK_MS
    return { fleet: f, plan: ofLastWeek ? prior : null, earned: week ? (week.last[f.id] ?? 0) : null }
  })
  const lastSum = week ? last.reduce((n, r) => n + (r.earned ?? 0), 0) : null
  return (
    <section
      className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-8 lg:gap-y-4"
      data-testid="hq-week"
      data-week={thisWeek ?? undefined}
    >
      <Paper
        name={t('week.news')}
        trailing={
          <span className="text-t-label whitespace-nowrap text-ink-muted" data-testid="hq-route-clock">
            {left ? t('week.left', { t: left }) : ''}
          </span>
        }
        label={t('week.news')}
        className="lg:col-start-1 lg:row-start-1"
        data-testid="hq-week-paper"
      >
        {/* two lines' room from the first frame: the news read fills it and moves nothing */}
        <div className="flex min-h-11 flex-col justify-center">
          {news.length > 0 ? <WeekNewsLine /> : <span className="text-t-caption text-ink-muted" data-testid="hq-week-nonews">{t('week.noNews')}</span>}
        </div>
      </Paper>
      <div className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1" data-testid="hq-route">
        {/* her rows stand from the first frame (her fleets are the world's): the week's read only fills places already there */}
        {fleets.length === 0 ? (
          <Note tone="neutral">{t('week.noFleet')}</Note>
        ) : (
          <ul className="flex flex-col" data-testid="hq-route-fleets">
            {fleets.map((f) => {
              const p = plans[f.id] ?? null
              return (
                <FleetRoute
                  key={f.id}
                  fleet={f}
                  plan={p && thisWeek && p.week === thisWeek ? p : null}
                  earned={week ? (week.earned[f.id] ?? 0) : null}
                  repeating={away?.jobs.some((j) => j.fleet === f.id && j.kind === 'fixed') ?? false}
                  nowMs={nowMs}
                />
              )
            })}
          </ul>
        )}
      </div>
      {fleets.length > 0 && (
        <div className="min-w-0 border-t border-hairline lg:col-start-1 lg:row-start-2">
          <Row
            label={t('week.lastWeek')}
            value={<span className="tabular-nums" data-testid="hq-route-last-sum">{lastSum === null ? '…' : signed(lastSum)}</span>}
            chevron
            hairline={false}
            onClick={() => setLastOpen(true)}
            data-testid="hq-route-last"
          />
        </div>
      )}
      {lastOpen && <LastWeekTray rows={last} onClose={() => setLastOpen(false)} />}
    </section>
  )
}
