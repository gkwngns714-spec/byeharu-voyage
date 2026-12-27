import { goTo } from '../chart'
import { Button } from '../components/ui'
import { hasBuilding } from '../domain/port'
import { anyGoodsAboard, QUEST_FACES, storeReady } from '../domain/quests'
import type { SquareGoal } from '../domain/squares'
import { formatInt } from '../lib/format'
import { translateMaybe, useLocale, useT } from '../lib/i18n'
import { useRingButton } from '../live/questRing'
import { passQuest } from '../live/useQuests'
import { useWeekLeft } from '../live/useWeek'
import { portNameOf, useWorld } from '../live/worldStore'
import type { QuestLine } from './questLine'
import { useShellState } from './shellState'

// THE QUEST LINE (0571; owner's UX plan 2026-12-15 §4: "one guide"): the top bar's second line on every screen of the shell,
// `Quest 2/9 · Sail your first cargo to Setubal` and Show me. It is part of the bar, so it covers no button; its words are never cut
// (they turn onto a second line inside the row). Beside the rail and on a phone on its side it stands on the bar's own line instead
// (questPlace.ts). WHAT it says is questLine.ts's.
//   Show me   goes to the step's tab and rings its button (live/questRing.ts). It presses nothing. Pressing the ringed button of a
//             LOOK step passes it (she looked); an act step waits for the server to say she did it.
// There is no Skip: the Menu's "Hide quests" does that job.
// THE STANDING GOAL (owner 2026-12-27; domain/squares) stands on the same line once the chain has nothing left for her to do:
// `Open the next square · 31,000 / 50,000`, and Show me takes the Map to that square with its tray up (the chart's one go-to).

/** Under the bar's line: one row of 44 px, whatever it says. */
const ROW = 'flex h-11 items-center gap-2 px-gutter text-t-label'
/** On the bar's line: it gives way before the date and the purse (its words turn onto a second line). */
const IN_BAR = 'flex h-full min-w-0 shrink items-center gap-2 text-t-label'
/** The bar's own line is 36 px: there the press keeps its 44 px and draws no plate, so nothing of it stands out over the page. */
const IN_BAR_BUTTON = 'border-transparent! bg-transparent!'
const WORDS = 'min-w-0 leading-tight break-words'

export function QuestBar({ line, inBar = false }: { line: QuestLine; inBar?: boolean }) {
  const t = useT()
  const locale = useLocale()
  const portByCode = useWorld((s) => s.portByCode)
  const fleets = useWorld((s) => s.fleets)
  const show = useRingButton()
  // "STORE GOODS" IS SAID WITH WHAT IT NEEDS while it cannot be done (2026-12-27: it stood on the line with nothing to store): goods
  // are stored from a fleet in port. Until one lies there with goods aboard the line says so, and with no goods anywhere Show me goes
  // to Trade's Buy, not to an empty Cargo.
  const canStore = storeReady(fleets, (code) => hasBuilding(portByCode[code], 'warehouse'))
  // THE LAST STEP IS A COUNTDOWN (0587): Week's end is done when the week turns, so its line is the time left on the one week clock
  // (the top bar's own, `useWeekLeft`); until the week is served it says the step's name
  const { nowMs } = useShellState()
  const weekLeft = useWeekLeft(nowMs)
  /** A step's one line, by the server's id (QUEST_FACES lists only ids the words know). */
  const title = (id: string) => translateMaybe(locale, 'quests', id) ?? translateMaybe('en', 'quests', id) ?? id

  if (line.kind === 'room') return inBar ? null : <div className={ROW} data-testid="quest-bar-room" aria-hidden />
  if (line.kind === 'square') return <SquareGoalLine goal={line.goal} inBar={inBar} />
  const id = line.kind === 'done' ? line.id : line.step.id
  return (
    <div className={inBar ? IN_BAR : ROW} data-testid="quest-bar" data-place={inBar ? 'bar' : 'row'} data-quest={id} role="status">
      {line.kind === 'done' ? (
        <span className={`${WORDS} font-bold`} data-testid="quest-done">
          {t('quests.done', { what: title(id) })}
        </span>
      ) : (
        <>
          <span className={`${WORDS} ${inBar ? '' : 'flex-1'}`} data-testid="quest-words">
            <span className="text-ink-faint" data-testid="quest-count">
              {t('quests.count', { n: line.n, of: line.of })}
            </span>
            {' · '}
            <span className="font-bold" data-testid="quest-title" data-city={line.step.city} data-ready={id === 'cargo' ? canStore : undefined}>
              {/* the one free answer in the game: the server names the city her first cargo sells at */}
              {line.step.city
                ? t('quests.sailTo', { city: portNameOf(portByCode, line.step.city) })
                : id === 'week_end' && weekLeft !== null
                  ? t('quests.resultsIn', { t: weekLeft })
                  : id === 'cargo' && !canStore
                    ? t('quests.cargoFirst')
                    : title(id)}
            </span>
          </span>
          <Button
            variant="tonal"
            size="sm"
            className={`shrink-0 whitespace-nowrap ${inBar ? IN_BAR_BUTTON : ''}`}
            data-testid="quest-show"
            onClick={() => {
              const step = QUEST_FACES[id]
              // the thing to do first, where the step has one and nothing she holds leads to the step itself
              const face = id === 'cargo' && step.first && !anyGoodsAboard(fleets) ? step.first : step
              show(face.to, face.ring, line.step.kind === 'look' ? () => passQuest(id) : undefined)
            }}
          >
            {t('quests.showMe')}
          </Button>
        </>
      )}
    </div>
  )
}

/** The next square of the map as the line's goal: her coins against its price; said plainly once she has them; and, when no ship
 *  she owns could sail there yet, that instead of a price (she is not sent to pay for a square she cannot use). Show me opens the
 *  square's tray on the Map, and rings its Open when the coins are hers. It presses nothing. */
function SquareGoalLine({ goal, inBar }: { goal: SquareGoal; inBar: boolean }) {
  const t = useT()
  const ducats = useWorld((s) => s.ducats)
  const show = useRingButton()
  const state = goal.hull ? 'hull' : ducats !== null && ducats >= goal.price ? 'ready' : 'saving'
  return (
    <div className={inBar ? IN_BAR : ROW} data-testid="quest-bar" data-place={inBar ? 'bar' : 'row'} data-quest="square" data-square={goal.square.id} data-state={state} role="status">
      <span className={`${WORDS} ${inBar ? '' : 'flex-1'}`} data-testid="quest-words">
        <span className="font-bold" data-testid="quest-title">
          {state === 'hull' ? t('quests.squareHull') : state === 'ready' ? t('quests.squareReady') : t('quests.square')}
        </span>
        {state !== 'hull' && (
          <>
            {' · '}
            <span className="whitespace-nowrap tabular-nums text-ink-muted" data-testid="quest-coins">
              {state === 'saving' && ducats !== null ? t('quests.squareCoins', { have: formatInt(Math.floor(ducats)), price: formatInt(goal.price) }) : formatInt(goal.price)}
            </span>
          </>
        )}
      </span>
      <Button
        variant="tonal"
        size="sm"
        className={`shrink-0 whitespace-nowrap ${inBar ? IN_BAR_BUTTON : ''}`}
        data-testid="quest-show"
        onClick={() => {
          goTo({ kind: 'square', id: goal.square.id, at: goal.at })
          if (state === 'ready') show('/map', 'map-square-open')
        }}
      >
        {t('quests.showMe')}
      </Button>
    </div>
  )
}
