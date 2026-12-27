import type { ReactNode } from 'react'
import { shown } from '../../../app/launchList'
import { Button, FOLD, Figure, FoldMark, Unfolded } from '../../../components/ui'
import { formatInt } from '../../../lib/format'
import { useT } from '../../../lib/i18n'
import type { WorldEvent } from '../../../lib/rpc'
import { FirstVoyageLine } from '../../../live/FirstVoyageLine'
import { firstVoyageShown, useFirstVoyage } from '../../../live/useFirstVoyage'
import { useWeekToldAt } from '../../../live/useWeek'
import { useWorldEvents } from '../../../live/useWorldEvents'
import { WeekNewsLine } from '../../../live/WeekNewsLine'
import { WorldEventsLine } from '../../../live/WorldEventLine'
import { GoalCard } from '../GoalCard'
import { stripOrder, type Strip } from './stripOrder'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE TRADE DESK'S STATUS STRIPS: AT MOST TWO LINES ABOVE THE GOODS' END (owner 2026-12-14, before launch).
// Orders, Famine, Trading level, Voyage, the quest, the prices' countdown and three bars stood in a stack on a phone and in the laptop's
// left column. One line says what to act on and one row ("More") holds the rest. At launch (UX plan 2026-12-15, slice B5) the week's news
// at this city is the only line left, and More is not drawn while every part in it is hidden (`moreShown`).
//
// ONE AUTHORITY: `stripOrder` below is the only place that says which strip stands and which go to More, for the phone and the laptop
// alike. The strips themselves (WorldEventsLine, FirstVoyageLine, GoalCard) are unchanged and each draws itself.
//   1. A WORLD EVENT near her (famine, festival, blockade): it changes what she buys, so it comes first. One event stands; the rest go to More.
//   2. Else the week's line at this city (0599: Saturday's rumour about it; 0576: the turn's own news of it; none at most cities).
//   3. Else the first-voyage step (it pays and tells her what to do next).
//   4. Else the goal card (the next title, or the second ship).
// 3 and 4 are guides of their own, and at launch there is ONE guide, the quest line (owner's UX plan 2026-12-15 §4): both are hidden with
// the levels (`levels`, app/launchList.ts), and their reads are not asked. With nothing to say no strip stands.
// The quest strip is the shell's, not Trade's (it is not here). HQ keeps the week-end card and My route; the standing route and the
// orders, with the ship's own bars, are behind More.
//
// THE PRESS LAW: More is a fold that opens under itself (nothing above it moves, nothing sideways); it is always one row tall.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

/** Has More anything to show a player? Each of its parts is one the launch list hides: then the fold is not drawn at all. */
const moreShown = shown('jobs') || shown('insurance') || shown('skills')

export function TradeStrips({
  city,
  onCity,
  near,
  more,
  orders,
  open,
  onToggle,
}: {
  city: string | null
  onCity: (code: string) => void
  near: (e: WorldEvent) => boolean
  /** what More opens onto, above the strips that gave way (her orders, her route, her bars) */
  more: ReactNode
  /** how many orders she has: the figure on the More row */
  orders: number
  /** Is More open: held by Trade, so it stays open when the desk changes shape (a phone turned, a window widened past 1024 px) */
  open: boolean
  onToggle: () => void
}) {
  const t = useT()
  const events = useWorldEvents().filter(near)
  const news = useWeekToldAt(city ?? '').length > 0
  const guides = shown('levels')
  const voyage = firstVoyageShown(useFirstVoyage(guides))
  const { first, rest } = stripOrder({ event: events.length > 0, news, voyage, goal: guides })
  const lead = events[0]?.id
  // one event stands; with the first strip an event, the others are behind More
  const onlyLead = (e: WorldEvent) => near(e) && e.id === lead
  const notLead = (e: WorldEvent) => near(e) && (first !== 'event' || e.id !== lead)
  const draw = (s: Strip, leadOnly: boolean) =>
    s === 'event' ? (
      <WorldEventsLine key={s} city={city} onCity={onCity} near={leadOnly ? onlyLead : notLead} className="" />
    ) : s === 'news' ? (
      <WeekNewsLine key={s} port={city ?? ''} />
    ) : s === 'voyage' ? (
      <FirstVoyageLine key={s} />
    ) : (
      <GoalCard key={s} />
    )
  // the events behind More: the lead's followers (an event lead) stand there too, before the strips that gave way
  const followers = first === 'event' && events.length > 1 ? draw('event', false) : null
  return (
    <div className="flex min-w-0 flex-col gap-3" data-testid="trade-foot">
      <div className="flex min-w-0 flex-col" data-testid="trade-strip">
        {first && draw(first, true)}
      </div>
      {moreShown && (
      <div className="flex flex-col gap-2">
        <Button {...FOLD} aria-expanded={open} onClick={onToggle} data-testid="command-queue">
          <span className="flex-1 text-left">{t('ui.more')}</span>
          {orders > 0 && <Figure value={formatInt(orders)} />}
          <FoldMark />
        </Button>
        {open && (
          <Unfolded className="flex min-w-0 flex-col gap-3 border-l-2 border-accent pl-3" data-testid="command-queue-page">
            {more}
            {followers}
            {rest.map((s) => draw(s, false))}
          </Unfolded>
        )}
      </div>
      )}
    </div>
  )
}
