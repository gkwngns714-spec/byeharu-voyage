import { useState } from 'react'
import { Button, Chip, FigurePair, Note, Paper, Row, Tray, useBackLayer, type TrayDetent } from '../../../components/ui'
import { useShellState } from '../../../app/shellState'
import { fleetLine } from '../../../domain/fleet'
import { FleetNoteText, FleetRow } from '../../../components/fleet'
import { formatInt } from '../../../lib/format'
import { properName, useLocale, useT } from '../../../lib/i18n'
import type { FleetJobRow, FleetView, WeekPlan } from '../../../lib/rpc'
import { stopsAhead } from '../../../domain/order'
import { repeatIdleOfJob, repeatIdleWords } from '../../../domain/fleet'
import { clearFleetJob, litAway, useAwayReport } from '../../../live/useAwayReport'
import type { HousesLastWeek } from '../../../lib/rpc'
import { useHousesWeek } from '../../../live/useHousesWeek'
import { useWeek, useWeekLeft, weekResult, weekSum, type WeekRow } from '../../../live/useWeek'
import { portNameOf, useWorld } from '../../../live/worldStore'
import { WeekRows, WeekSum } from '../../../live/WeekRows'
import { openSend } from '../../../live/openSend'
import { StormAhead } from '../../../live/StormAhead'
import { WreckAhead } from '../../../live/WreckAhead'
import { shown } from '../../../app/launchList'
import { signed } from '../board/rateLines'
import { LastWeekPlace, WeekPlace } from './WeekRace'
import { WeekPaperLines } from './WeekPaperLines'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// HQ IS THE WEEK (UX plan 2026-12-15, slice B6: docs/design/ux-review-2026-12-15/PLAN.md sections 5 and 7; owner row 411, 2026-12-08:
// "1주일동안 어떤 루트로 너가 짜는지가 중요한걸로")
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// THE GAME NEVER GIVES THE ANSWER. Under HQ's picture stand only the week and what she chose:
//   THIS WEEK    one paper: the time left to the week's turn (the one week clock, live/useWeek.ts `useWeekLeft`: the top bar prints
//                the same), its lines (route/WeekPaperLines.tsx: one event named a day ahead, the week's news
//                in the room left), and HER PLACE among the trading houses with the gap to the
//                house just ahead (0594, route/WeekRace.tsx: ranked by the Earned her rows print, over the same week)
//   HER FLEETS   ONE ROW A FLEET, the only fleet list on HQ: her name, where she is and when she arrives (the one where-rule,
//                domain/fleet `whereLine`), her stops, EARNED (big: the server's figure for this week, world.week_prices) with PLANNED
//                beside it (her plan's figure at the prices she knew, kept on the server: 0584), and Send (the one Send, live/openSend.ts)
//   LAST WEEK    one row with last week's Earned; a press opens the result in a tray (each fleet, Planned against Earned), any time,
//                on any device: the week is kept on the server (0584; `weekResult`, the same rows History prints). The tray opens
//                on her final place, how it moved, and the top three (0594), once last week's ranking is served.
//                It replaced the week-end card, which stood once and was gone when closed.
// A FIXED SHAPE: every row and figure has its place from the first frame; a read only fills it (tests/pages.standStill.spec.ts).
// The quest line rings `hq-route` (the rows), `hq-route-plan` (Send), `hq-route-row` and `hq-route-last` (domain/quests).

function stopsLine(stops: readonly string[], name: (c: string) => string): string {
  return stops.map(name).join(' → ')
}

function FleetRoute({ fleet, plan, earned, job, nowMs }: {
  fleet: FleetView
  /** Her plan for this week, or null. */
  plan: WeekPlan | null
  /** Her Earned this week as served; null until the week has answered. */
  earned: number | null
  /** Her fleet's Repeat (0481 `fixed`), as the server keeps it: its row of the away report (what a run buys, 0601 `units`; its state,
   *  why it waits or stopped). Null: none. */
  job: FleetJobRow | null
  nowMs: number
}) {
  const t = useT()
  const locale = useLocale()
  const repeating = job?.params ?? null
  const portByCode = useWorld((s) => s.portByCode)
  const name = (c: string) => portNameOf(portByCode, c)
  const goodByCode = useWorld((s) => s.goodByCode)
  const goodName = (g: string) => properName('good', g, goodByCode[g]?.name ?? g)
  const line = fleetLine(fleet, name, nowMs)
  // WHERE SHE GOES (the play-test of 2026-12-28: after the week turned, two fleets in mid-trip read "No plan"). Her plan of THIS week
  // where she sent one; else the stops still ahead of her by her own orders (domain/order `stopsAhead`: the leg she sails and every
  // SAIL queued: a trip begun last week, a Repeat's run); else her Repeat's two ends. "No plan" is only a fleet with none of them.
  const ahead = stopsAhead(fleet, (c) => portByCode[c] !== undefined)
  const going = plan ? plan.stops : ahead.length > 0 ? ahead : repeating?.buy && repeating.sell ? [repeating.buy, ...(repeating.stops ?? []), repeating.sell] : null
  // 0609: her Repeat is not working, and why (the away report's own word)
  const idle = repeatIdleOfJob(job, nowMs)
  return (
    <li className="flex flex-col gap-2 border-t border-hairline py-3 first:border-t-0 first:pt-0" data-testid="hq-route-row" data-going={going ? going.join('>') : undefined} data-repeat-idle={idle?.kind} data-fleet={fleet.id} data-planned={plan ? (plan.week ?? plan.planned) : undefined} data-earned={earned ?? undefined}>
      {/* THE ONE FLEET ROW (compact): her name, the one line about what she is doing, and this screen's own cell, Send */}
      <FleetRow
        size="compact"
        lead
        fleetId={fleet.id}
        name={fleet.name}
        line={line.text}
        battle={line.battle}
        hairline={false}
        end={
          <Button size="sm" variant={plan ? 'secondary' : 'primary'} onClick={() => openSend({ fleetId: fleet.id })} data-testid="hq-route-plan">
            {t('map.sendTitle')}
          </Button>
        }
      />
      {/* 0597: a storm she met at sea asks here, on her own row (nothing is drawn, and no room taken, while none is met) */}
      {shown('seaOrders') && fleet.voyage != null && <StormAhead fleetId={fleet.id} />}
      {/* 0613: a wreck she can dive, on the same row (never beside a storm) */}
      {shown('wreckDive') && fleet.voyage != null && <WreckAhead fleetId={fleet.id} />}
      {going ? (
        <p className="text-t-body break-words text-ink" data-testid="hq-route-stops">
          {stopsLine(going, name)}
        </p>
      ) : (
        <p className="text-t-body text-ink-muted">{t('week.noPlan')}</p>
      )}
      <div className="flex flex-wrap items-end gap-x-6 gap-y-1">
        <FigurePair label={t('week.earned')} value={earned === null ? '…' : signed(earned)} size="figure" tone={(earned ?? 0) > 0 ? 'success' : undefined} />
        {/* no plan, no Planned: an absent figure is an absence, never a dash (the line above says "No plan") */}
        {/* UNDER A REPEAT THE PLAN IS ONE RUN (the play-test of 2026-12-28: "Planned +49,773" stood beside "Earned +88,368", one run
            against many). The figure is then her last plan's alone, and its label says "one run", so the pair cannot be read as one sum. */}
        {plan && (repeating ? <FigurePair label={t('week.plannedRun')} value={signed(plan.planned)} /> : <FigurePair label={t('week.planned')} value={signed(plan.week ?? plan.planned)} />)}
        {repeating && (
          <Chip on onClick={() => void clearFleetJob(fleet.id)} data-testid="hq-route-repeat" data-units={typeof repeating.units === 'number' ? repeating.units : 'all'}>
            {t('week.repeatLoad', { load: typeof repeating.units === 'number' ? t('week.loadUnits', { n: formatInt(repeating.units), good: goodName(repeating.good ?? '') }) : t('week.loadFull') })}
          </Chip>
        )}
        {/* WHAT ELSE IS COUNTING FOR HER (a battle, the navy, her peace, her port time): the line's notes, at the right of her figures.
            They stand in this row's own height, so the row is one height in every state and HQ keeps its length. */}
        <span className="ml-auto flex min-w-0 flex-col items-end text-t-caption text-ink-muted" data-testid="hq-route-notes">
          <FleetNoteText notes={line.notes} battle={line.battle} />
        </span>
      </div>
      {/* 0609: her Repeat is not working: a line of its own, whole on a phone (drawn only then; Send stands on this row always) */}
      {idle !== null && (
        <p className="break-words text-t-caption text-warning" role="status" data-testid="repeat-idle" data-kind={idle.kind}>
          {repeatIdleWords(t, locale, idle, nowMs)}
        </p>
      )}
    </li>
  )
}

/** LAST WEEK'S RESULT, in the kit's tray over the page (opening it moves nothing): one row a fleet, Earned beside Planned. Back,
 *  Escape and its close are one step (useBackLayer). */
function LastWeekTray({ rows, race, onClose }: { rows: readonly WeekRow[]; race: HousesLastWeek | null; onClose: () => void }) {
  const t = useT()
  const [detent, setDetent] = useState<TrayDetent>('half')
  const back = useBackLayer(onClose)
  return (
    <Tray detent={detent} onDetentChange={(next) => (next === 'closed' ? back() : setDetent(next))} title={t('week.lastWeek')} mode="docked" data-testid="hq-last-tray">
      <LastWeekPlace last={race} />
      <WeekRows rows={rows} rowTestId="hq-route-last-row" />
    </Tray>
  )
}

export function HqWeek() {
  const t = useT()
  const { nowMs } = useShellState()
  const fleets = useWorld((s) => s.fleets)
  const week = useWeek()
  const left = useWeekLeft(nowMs)
  // the Repeat chip: the Send tray's own Repeat is a standing job of hers (0481 `fixed`), read from the one report of them
  const away = litAway(useAwayReport().view ?? null)
  const [lastOpen, setLastOpen] = useState(false)
  const thisWeek = week?.week ?? null
  // this week and last, a row a fleet: her plan and her Earned, both as the server keeps them (the one week read)
  const rows = weekResult(week, fleets, 'this')
  const last = weekResult(week, fleets, 'last')
  // THE RACE (0594): asked again when her Earned moves and once a minute, never on the beat (live/useHousesWeek.ts)
  const earned = weekSum(rows)
  const race = useHousesWeek({ question: `earned:${earned ?? ''}`, trigger: Math.floor(nowMs / 60_000) }).view ?? null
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
        {/* its lines: at most one event, and the week's news in the room left (route/WeekPaperLines.tsx) */}
        <WeekPaperLines />
        <WeekPlace read={race} />
      </Paper>
      <div className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1" data-testid="hq-route">
        {/* her rows stand from the first frame (her fleets are the world's): the week's read only fills places already there */}
        {fleets.length === 0 ? (
          <Note tone="neutral">{t('week.noFleet')}</Note>
        ) : (
          <ul className="flex flex-col" data-testid="hq-route-fleets">
            {rows.map((r) => (
              <FleetRoute
                key={r.fleet.id}
                fleet={r.fleet}
                plan={r.plan}
                earned={r.earned}
                job={away?.jobs.find((j) => j.fleet === r.fleet.id && j.kind === 'fixed') ?? null}
                nowMs={nowMs}
              />
            ))}
          </ul>
        )}
      </div>
      {fleets.length > 0 && (
        <div className="min-w-0 border-t border-hairline lg:col-start-1 lg:row-start-2">
          <Row
            label={t('week.lastWeek')}
            value={<WeekSum rows={last} data-testid="hq-route-last-sum" />}
            chevron
            hairline={false}
            onClick={() => setLastOpen(true)}
            data-testid="hq-route-last"
          />
        </div>
      )}
      {lastOpen && <LastWeekTray rows={last} race={race?.on ? (race.last ?? null) : null} onClose={() => setLastOpen(false)} />}
    </section>
  )
}
