import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Bar, Button, HarbourScene, Icon, Paper, fleetHullsOf, glassBesideRailClass } from '../components/ui'
import { useFirstCargoPaid } from '../live/useFirstCargo'
import { useSecondShipGoal } from '../live/useSecondShipGoal'
import { gameTimeOfDayMs, gameToday } from '../lib/format'
import { useT } from '../lib/i18n'
import { portNameOf, useWorld } from '../live/worldStore'
import { useShellState } from './shellState'
import { HOME_TAB } from './navTabs'

// THE FIRST-RUN WELCOME (2026-11-22, P0 of docs/design/playable-2026-11-22.md: "No welcome, no goal"). A new player met about
// 20 s of loading and then the Trade desk with 40,000 coins and nothing saying who she is or what to do. One short card says it,
// once: who you are (a trading house in the city her fleet lies in, in the world's year), the goal (the second ship, the goal
// card's own line), and the first press (a good's green line, then Buy & sell, which buys, sails and sells; 2026-11-22 second play-test: "press Buy" bought here and stopped, a dead end).
//
// WHO SEES IT, decided by default: a company that has NEVER TRADED, read from the served `fame.turnover` (the ledger's turnover
// on completed buys and sells; 0 until her first trade), on the Trade tab, where the first press is. Her first trade ends it.
// HER FIRST CARGO (0569, lit on production 2026-12-08): a company founded with one good aboard has one BUY on her ledger at her
// founding, so her turnover is that buy's sum, not 0. She has still never traded herself: while her turnover is exactly what the
// served first cargo cost (`useFirstCargoPaid`), she is fresh, and the first press the card names is the one Trade opens on for her,
// Sail & sell. Her first sale ends it, as before. (Found by the daily new-company run, tests/newplayer.daily.spec.ts.)
// CLOSED ONCE, KEPT: Start writes a mark in this browser (localStorage, wrapped: blocked storage only means the card may come back
// on the next load). The year is the top bar's own clock (`gameToday`), the city the one her fleet lies at; nothing is invented.
//
// An overlay at the glass's foot, as the arrival card (which a company that never traded has not had yet): fixed, never in the
// flow, nothing under it moves, and nothing scrolls sideways. The browser specs start with the mark set (playwright.config.ts);
// tests/welcome.card.spec.ts clears it.
//
// FEWER WORDS, A PICTURE (2026-11-23, the visual overhaul's slice 10). The card was a title and three sentences. Now it opens on a
// picture of where she is: her city's skyline (`Skyline`, the regional picture `skylineOf` picks from the served culture, the Map
// tray's own) with her ship on its water (the battle stage's and the Codex key's drawing, `ShipArtIcon`, at her flagship's served
// tier, seen from above as on the chart). Under it one short line (her house, the city, the year), the goal as a RING around a ship (how far along the second ship is:
// her purse against the Order's price while the yard takes orders, else the materials stored; `useSecondShipGoal`, the very reading
// the goal card prints, so the two never disagree), and the one instruction the card exists to give, the first press. The word
// "Welcome" went: the picture says it.
//
// THE PORT'S LANGUAGE (the renewal, 2026-12-04, docs/design/renewal-2026-12-03/b-port.md). The picture is the harbour at the game's
// hour with her own ships at anchor (`HarbourScene`, the roadstead a fleet's card is drawn on), and under it ONE paper: who she is
// as its name, the goal as a thick bar under its line (it was a ring), the first press, and the one brass button.
//
// ON HQ TOO (2026-12-06, the phone review 24: a new player who opened HQ never saw it). It stands on the two tabs a new player opens
// first, Trade and HQ (the app's landing screen, outside AppShell: CityScreen.tsx mounts it in its own frame), once, under the same
// mark. On HQ its Start also takes her to Trade, where the first press it names is.

/** The tabs it stands on: Trade (where the first press is) and HQ (the first tab a player may open instead). */
const WELCOME_TABS: readonly string[] = [HOME_TAB, '/city']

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
  const navigate = useNavigate()
  const { nowMs } = useShellState()
  const [closed, setClosed] = useState(seen)
  const ready = useWorld((s) => s.phase === 'ready')
  const turnover = useWorld((s) => s.player?.fame?.turnover ?? null)
  const cargoPaid = useFirstCargoPaid()
  const cargo = cargoPaid !== null && turnover !== null && turnover > 0 && Math.round(turnover) === Math.round(cargoPaid)
  const fresh = turnover === 0 || cargo
  const fleet = useWorld((s) => s.fleets.find((f) => f.port) ?? null)
  const portByCode = useWorld((s) => s.portByCode)
  const goal = useSecondShipGoal(nowMs)

  if (closed || !ready || !fresh || !WELCOME_TABS.includes(pathname)) return null
  const year = gameToday(nowMs).year
  const at = fleet?.port ?? null
  const kinds = fleet ? fleetHullsOf(fleet.ships) : []
  const goalWords = goal?.words ?? t('feed.welcomeGoal')
  return (
    <div className={`pointer-events-none ${glassBesideRailClass()} bottom-24 z-60 flex justify-center px-4 lg:bottom-10`} data-testid="welcome-card-wrap">
      <div role="dialog" aria-labelledby="welcome-who" data-testid="welcome-card" className="bv-fade-in pointer-events-auto flex w-full max-w-sm flex-col shadow-float">
        {/* the picture: her harbour at this hour, her ships at anchor (decoration: the paper under it says where) */}
        <HarbourScene
          hour={Math.floor(gameTimeOfDayMs(nowMs) / 3_600_000)}
          kinds={kinds}
          size="strip"
          label={t('shell.frontPicture')}
          className="rounded-t-sheet ring-1 ring-plate-edge"
          data-testid="welcome-picture"
        />
        <Paper
          name={
            <span id="welcome-who" data-testid="welcome-who">
              {at ? t('feed.welcomeWho', { city: portNameOf(portByCode, at), year }) : t('feed.welcomeWhoAt', { year })}
            </span>
          }
          foot={
            <Button
              variant="primary"
              className="w-full"
              size="lg"
              data-testid="welcome-start"
              onClick={() => {
                keep()
                setClosed(true)
                // on HQ, Start goes where the first press is
                if (pathname !== HOME_TAB) navigate(HOME_TAB)
              }}
            >
              {t('feed.welcomeStart')}
            </Button>
          }
        >
          {/* the goal: its line, and a thick bar you can feel fill */}
          <div className="flex min-w-0 flex-col gap-1.5" data-testid="welcome-bar">
            <p className="flex min-w-0 items-center gap-2 text-t-body font-semibold break-words" data-testid="welcome-goal" data-pct={goal ? Math.round(goal.pct) : undefined}>
              <Icon name="ship" size={20} className="shrink-0" />
              <span className="min-w-0">{goalWords}</span>
            </p>
            <Bar pct={goal?.pct ?? 0} label={goalWords} />
          </div>
          <p className="break-words text-t-label" data-testid="welcome-first" data-first={cargo ? 'cargo' : 'pick'}>
            {cargo ? t('feed.welcomeFirstCargo', { press: t('desk.sailSell') }) : t('feed.welcomeFirst')}
          </p>
        </Paper>
      </div>
    </div>
  )
}
