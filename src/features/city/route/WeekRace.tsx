import { FigurePair } from '../../../components/ui'
import { formatInt } from '../../../lib/format'
import { useT } from '../../../lib/i18n'
import type { HousesLastWeek, HousesWeek } from '../../../lib/rpc'
import { raceWaitLine } from '../../../live/useHousesWeek'
import { Podium } from '../../../live/Podium'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE WEEK IS A RACE (owner 2026-12-27: "make this game a game"; migration 0594)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
// Her place among the trading houses, on HQ. ONE figure over ONE week: the houses are ranked by the week's profit (the sum of a
// house's sales' trip profit, public.week_profit) over the week of public.week_start, which is the Earned her fleet rows print on
// this screen. Nothing is ranked here: the place, the count, the house ahead and the gap are served (world.houses_week, the read
// Rank's Week board draws; live/useHousesWeek.ts).
//   WeekPlace       under "This week": "412 of 874" and "3,200 behind Casa X". A company that has sold nothing this week reads an
//                   invitation, not the last place; a week the houses were not counted whole in says when the ranking starts, and
//                   the minutes after a turn say the week has begun (live/useHousesWeek.ts `raceWaitLine`), never "1 of 1".
//   LastWeekPlace   the head of the "Last week" tray: her final place, how it moved from the week before, and the top three on
//                   the boards' one podium (live/Podium.tsx).
// A FIXED SHAPE: WeekPlace keeps its two lines' room from the first frame, whatever is served.

/** "412 of 874": a place among the houses, in Rank's own words. */
function usePlaceOf() {
  const t = useT()
  return (place: number, houses: number) => `${formatInt(place)} ${t('rank.ofN', { of: formatInt(houses) })}`
}

export function WeekPlace({ read }: { read: HousesWeek | null }) {
  const t = useT()
  const placeOf = usePlaceOf()
  const you = read?.on ? (read.you ?? null) : null
  let head: string | null = null
  let line: string | null = null
  let state = 'none'
  const wait = raceWaitLine(read, t)
  if (wait !== null) {
    state = read?.starting === true ? 'starting' : 'soon'
    line = wait
  } else if (you !== null && you.net === 0) {
    state = 'invite'
    line = t('week.raceJoin', { n: formatInt(read?.houses ?? 0) })
  } else if (you !== null) {
    state = 'placed'
    head = placeOf(you.position, read?.houses ?? you.position)
    line = you.ahead !== null ? t('week.behind', { gap: formatInt(you.ahead.gap), name: you.ahead.name }) : you.tied ? null : t('rank.leading')
  }
  return (
    <div className="mt-2 flex min-h-11 flex-col justify-center border-t border-hairline pt-2" data-testid="hq-week-place" data-state={state} data-place={state === 'placed' ? you?.position : undefined}>
      {head !== null && (
        <span className="text-t-body font-semibold tabular-nums text-ink" data-testid="hq-week-place-figure">
          {head}
        </span>
      )}
      {line !== null && (
        <span className="text-t-caption break-words text-ink-muted" data-testid="hq-week-place-line">
          {line}
        </span>
      )}
    </div>
  )
}

/** The head of the "Last week" tray; nothing until last week is served (it was counted whole, and its count is final). */
export function LastWeekPlace({ last }: { last: HousesLastWeek | null }) {
  const t = useT()
  const placeOf = usePlaceOf()
  if (last === null) return null
  const you = last.you
  // up is a smaller place: 20th the week before and 8th now is "Up 12"
  const moved = you?.before === undefined ? null : you.before.position - you.position
  return (
    <div className="flex flex-col gap-3 border-b border-hairline pb-3" data-testid="hq-last-race" data-place={you?.position}>
      {you !== null && (
        <div className="flex flex-wrap items-end gap-x-6 gap-y-1">
          <FigurePair label={t('rank.place')} value={placeOf(you.position, last.houses)} size="figure" tone="accent" data-testid="hq-last-place" />
          {moved !== null && (
            <span className="text-t-caption text-ink-muted" data-testid="hq-last-moved">
              {moved > 0 ? t('week.up', { n: formatInt(moved) }) : moved < 0 ? t('week.down', { n: formatInt(-moved) }) : t('week.samePlace')}
            </span>
          )}
          {you.ahead !== null && (
            <span className="min-w-0 text-t-caption break-words text-ink-muted" data-testid="hq-last-ahead">
              {t('week.behind', { gap: formatInt(you.ahead.gap), name: you.ahead.name })}
            </span>
          )}
        </div>
      )}
      <Podium
        label={t('rank.podium')}
        unit={t('rank.profit')}
        steps={last.board.slice(0, 3).map((r) => ({
          key: `${r.position}-${r.company_name}`,
          place: r.position,
          name: r.company_name,
          nation: r.nation,
          value: r.net,
          text: formatInt(r.net),
          mine: r.is_you,
        }))}
      />
    </div>
  )
}
