import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Button, FigurePair, FleetPicture, Hairline, Icon, Ring } from '../components/ui'
import { useSecondShipGoal } from '../live/useSecondShipGoal'
import { gameTimeOfDayMs, gameToday } from '../lib/format'
import { useT } from '../lib/i18n'
import { portNameOf, useWorld } from '../live/worldStore'
import { useShellState } from './shellState'
import { NoticeCard, NoticeHead } from './NoticeCard'

// THE FIRST-RUN WELCOME (2026-11-22, P0 of docs/design/playable-2026-11-22.md: "No welcome, no goal"). A new player met the Trade desk
// with 40,000 coins and nothing saying who she is or what to do. One card says it, once: who she is, the goal, the first press.
//
// WHO SEES IT, decided by default: a company that has NEVER TRADED, read from the served `fame.turnover` (0 until her first completed
// trade), on the Trade tab, where the first press is. Her first trade ends it. CLOSED ONCE, KEPT: Start (or Escape) writes a mark in
// this browser (localStorage, wrapped: blocked storage only means the card may come back on the next load). The browser specs start
// with the mark set (playwright.config.ts); tests/welcome.card.spec.ts clears it.
//
// IN THE PORT'S LANGUAGE (renewal slice 2, 2026-12-04; b-port.md): a picture, figures, one brass button, no sentence.
//   the picture   her FLEET at its roadstead, drawn for the game's hour (`FleetPicture`, the one way a fleet is drawn: her flagship in
//                 front, the rest astern, her count and state on her plate). A company that never traded lies Idle in port.
//   the head      "Your house" over her city (the name face) and the world's year (the top bar's own clock, `gameToday`)
//   the goal      a ring around a ship (how far along the second ship is: `useSecondShipGoal`, the very reading the goal card prints)
//   the first     "First" over the act's own word, Buy & sell (the Trade desk's word, desk.buySell): no instruction sentence
//   Start         the one brass button
// An overlay (NoticeCard, at the glass's foot): fixed, never in the flow; the goal's line holds its height while its read is out.

/** The mark, one per browser: the card says the same thing to every company. */
export const WELCOME_KEY = 'bv:welcome-seen'

function seen(): boolean {
  try {
    return localStorage.getItem(WELCOME_KEY) === '1'
  } catch {
    return false
  }
}

function keep() {
  try {
    localStorage.setItem(WELCOME_KEY, '1')
  } catch {
    // a blocked or full storage: the card simply may show again on the next load
  }
}

export function WelcomeCard() {
  const t = useT()
  const { pathname } = useLocation()
  const { nowMs } = useShellState()
  const [closed, setClosed] = useState(seen)
  const ready = useWorld((s) => s.phase === 'ready')
  const fresh = useWorld((s) => s.player?.fame?.turnover === 0)
  const fleet = useWorld((s) => s.fleets.find((f) => f.port) ?? null)
  const portByCode = useWorld((s) => s.portByCode)
  const goal = useSecondShipGoal(nowMs)

  if (closed || !ready || !fresh || pathname !== '/command') return null
  const year = gameToday(nowMs).year
  const hour = Math.floor(gameTimeOfDayMs(nowMs) / 3_600_000)
  const at = fleet?.port ?? null
  const goalWords = goal?.words ?? t('feed.welcomeGoal')
  const start = () => {
    keep()
    setClosed(true)
  }
  return (
    <NoticeCard at="foot" role="dialog" aria-labelledby="welcome-who" wrapTestId="welcome-card-wrap" data-testid="welcome-card" onClose={start}>
      {/* the picture: her fleet at its roadstead (a fleet is never drawn as one ship) */}
      {fleet && (
        <div className="-mx-4 -mt-4 overflow-hidden rounded-t-sheet" data-testid="welcome-picture">
          <FleetPicture place="card" size="band" hour={hour} name={fleet.name} ships={fleet.ships} state="idle" />
        </div>
      )}
      <NoticeHead
        id="welcome-who"
        data-testid="welcome-who"
        word={t('feed.welcomeHouse')}
        name={at ? portNameOf(portByCode, at) : undefined}
        trailing={<FigurePair label={t('feed.welcomeYear')} value={<span data-testid="welcome-year">{year}</span>} align="end" />}
      />
      <Hairline />
      {/* the goal as a ring you can feel fill, its line beside it: one line's height whatever the read says */}
      <div className="flex min-h-11 items-center gap-3">
        <Ring pct={goal?.pct ?? 0} size={44} label={goalWords} data-testid="welcome-ring">
          <Icon name="ship" size={20} className="text-accent" />
        </Ring>
        <span className="flex min-w-0 flex-col">
          <span className="text-t-caption text-ink-muted">{t('feed.welcomeGoalWord')}</span>
          <span className="min-w-0 break-words text-t-body font-semibold text-accent" data-testid="welcome-goal" data-pct={goal ? Math.round(goal.pct) : undefined}>
            {goalWords}
          </span>
        </span>
      </div>
      <div className="flex items-end justify-between gap-3">
        <FigurePair label={t('feed.welcomeFirst')} value={<span data-testid="welcome-first">{t('desk.buySell')}</span>} />
        <Button variant="primary" size="lg" className="min-w-32" data-testid="welcome-start" onClick={start}>
          {t('feed.welcomeStart')}
        </Button>
      </div>
    </NoticeCard>
  )
}
