import { Icon } from '../../../components/ui'
import { useShellState } from '../../../app/shellState'
import { useT } from '../../../lib/i18n'
import type { WorldEvent } from '../../../lib/rpc'
import { PortFlag } from '../../../live/PortFlag'
import { useWeekNews, useWeekRumours } from '../../../live/useWeek'
import { useWorldEvents } from '../../../live/useWorldEvents'
import { WeekLineRow } from '../../../live/WeekNewsLine'
import { eventEffectWords, eventLeftWords, eventWhenWords, leadEvent } from '../../../live/worldEventWords'
import { portNameOf, useWorld } from '../../../live/worldStore'

// ═══════════════════════════════════════════════════════════════════════════════════════
// WHAT HQ'S WEEK PAPER TELLS (worthy plan 2026-12-27, slices 3 and 5; migration 0599)
// ═══════════════════════════════════════════════════════════════════════════════════════
// The paper stays calm on a phone: AT MOST ONE EVENT, ONE RUMOUR, and the room of three rows in all, held from the first frame.
//   1. THE EVENT (two rows): the one running, else the next one named (live/worldEventWords.ts `leadEvent`). Where, when and for how
//      long; which goods and how much more they pay; while it runs, the time left and how much of the city's want is still open.
//      Only events in cities she can reach are served (world.world_events).
//   2. THE RUMOUR (one row): Saturday's rumour about next week's list, or early in a week how last week's turned out. With two, the
//      first stands here and each stands on Trade at its own city.
//   3. THE WEEK'S NEWS fills what room is left: both lines with nothing above them (as before), one beside an event or a rumour, none
//      beside both. A line that gives way here still stands on Trade at its city.
// Information only: no line names where to buy or what is best (owner row 411). Everything printed is served.

/** How many rows the paper keeps for its lines: an event takes two. */
const ROWS = 3

function EventRows({ e, nowMs }: { e: WorldEvent; nowMs: number }) {
  const t = useT()
  const portByCode = useWorld((s) => s.portByCode)
  const left = eventLeftWords(e, t)
  const tone = e.code === 'FAMINE' ? 'text-warning' : e.code === 'FESTIVAL' ? 'text-accent' : 'text-danger'
  return (
    <li className="flex min-w-0 gap-2 text-t-caption text-ink" data-testid="hq-week-event" data-code={e.code} data-port={e.port_code} data-live={e.live || undefined}>
      <Icon name="wreath" size={14} className="mt-0.5 shrink-0" />
      <span className="flex min-w-0 flex-col">
        <span className="flex min-w-0 flex-wrap items-center gap-x-2">
          <span className={`font-medium ${tone}`} data-testid="hq-week-event-name">
            {t('events.inCity', { kind: t(`events.${e.code}`), city: portNameOf(portByCode, e.port_code) })}
          </span>
          <PortFlag code={e.port_code} />
          <span className="tabular-nums text-ink-muted" data-testid="hq-week-event-when">
            {eventWhenWords(e, nowMs, t)}
          </span>
        </span>
        <span className="flex min-w-0 flex-wrap gap-x-2 tabular-nums">
          <span data-testid="hq-week-event-effect">{eventEffectWords(e, t)}</span>
          {left !== null && (
            <span className="text-ink-muted" data-testid="hq-week-event-left">
              {left}
            </span>
          )}
        </span>
      </span>
    </li>
  )
}

export function WeekPaperLines() {
  const t = useT()
  const { nowMs } = useShellState()
  const event = leadEvent(useWorldEvents())
  const rumour = useWeekRumours()[0] ?? null
  const room = ROWS - (event ? 2 : 0) - (rumour ? 1 : 0)
  const news = useWeekNews().slice(0, Math.min(2, room))
  const none = event === null && rumour === null && news.length === 0
  return (
    // three rows' room from the first frame: the reads fill it and move nothing
    <div className="flex min-h-[4.25rem] flex-col justify-center" data-testid="hq-week-lines">
      {none ? (
        <span className="text-t-caption text-ink-muted" data-testid="hq-week-nonews">
          {t('week.noNews')}
        </span>
      ) : (
        <ul className="flex min-w-0 flex-col gap-1" aria-label={t('week.news')} data-testid="week-news">
          {event && <EventRows e={event} nowMs={nowMs} />}
          {rumour && <WeekLineRow item={rumour} />}
          {news.map((i) => (
            <WeekLineRow key={i.id} item={i} />
          ))}
        </ul>
      )}
    </div>
  )
}
