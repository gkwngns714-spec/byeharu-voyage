import { useEffect, useRef, useState } from 'react'
import { Button } from '../components/ui'
import { QUEST_FACES, currentQuest } from '../domain/quests'
import { translateMaybe, useLocale, useT } from '../lib/i18n'
import { useRingButton } from '../live/questRing'
import { passQuest, useQuests, useQuestsWatch } from '../live/useQuests'
import { useWorld } from '../live/worldStore'

// THE QUEST BAR (0571; owner rows 412 slice 5 and 413 R1b; docs/design/open-world-start-2026-12-08/PLAN.md §7). A slim line above the
// tab bar on every screen of the shell (ShellFrame draws it): `Quest 3/10 · Read the prices` with Show me and Skip.
//   Show me   goes to the step's tab and rings its button (live/questRing.ts). It presses nothing. Pressing the ringed button of a
//             LOOK step passes it (she looked); an act step waits for the server to say she did it.
//   Skip      passes the step on this device; the next one shows.
//   Done      when the step on the bar comes back done from the server, the bar says "Done · <step>" for TICK_MS, then the next.
// ITS ROOM NEVER MOVES THE PAGE ON A PRESS (the owner's law: a press never re-flows the page). The strip is held from the first frame
// of the shell, while the world is still opening (main red 2026-12-11: held only once her company was known, it arrived AFTER the
// map's loading meter and the first frame of every tab, and moved the chart by 44 px and the Cargo blocks by 22), and on until the
// read answers; once a quest has stood on it this visit it stays (empty when she hides the chain or the chain ends) until the next
// visit. Only a FIRST answer with nothing to show (a merchant, a world without the read, the chain already over or hidden) takes the
// room back, once, as the game opens.

// WHERE IT STANDS: ./questPlace.ts (above the tab bar on an upright phone; in the top bar beside the rail or on a phone on its side).

const TICK_MS = 4_000
const STRIP = 'flex h-11 shrink-0 items-center gap-2 border-t border-hairline bg-surface px-gutter text-t-label'
/** In the top bar: it gives way before the date and the purse (its step's words are cut first), and takes no room when empty. */
const IN_BAR = 'flex min-w-0 shrink items-center gap-2 text-t-label'

export function QuestBar({ inBar = false }: { inBar?: boolean }) {
  useQuestsWatch()
  const t = useT()
  const locale = useLocale()
  /** A step's one line, by the server's id (QUEST_FACES lists only ids the words know). */
  const title = (id: string) => translateMaybe(locale, 'quests', id) ?? translateMaybe('en', 'quests', id) ?? id
  const show = useRingButton()
  const { ready, hidden, steps, passed, company } = useQuests()
  // the world still opening: her company is not known yet, and the room is already held for it; then her company, as the world says
  // it (the read's own `company` joins an effect later, and the room must not blink out for that one frame)
  const opening = useWorld((s) => s.phase === 'idle' || s.phase === 'opening')
  const known = useWorld((s) => (s.phase === 'ready' ? (s.player?.id ?? null) : null))
  const quest = ready && !hidden ? currentQuest(steps, passed) : null
  const [held, setHeld] = useState(false)
  if (quest !== null && !held) setHeld(true)
  const [tick, setTick] = useState<string | null>(null)
  const shownId = useRef<string | null>(null)

  // a step that was on the bar and is now done on the server: say so once, then the next
  useEffect(() => {
    const was = shownId.current
    if (was !== null && steps.some((s) => s.id === was && s.done)) {
      setTick(was)
      const id = window.setTimeout(() => setTick(null), TICK_MS)
      shownId.current = quest?.step.id ?? null
      return () => window.clearTimeout(id)
    }
    shownId.current = quest?.step.id ?? null
    return undefined
  }, [steps, quest?.step.id])

  if (tick === null && quest === null) {
    // while the world opens, before the first answer, and after a quest has stood here this visit, the room stays (empty)
    // (in the top bar there is no room to hold: the line's coming and going moves nothing on the page)
    if (inBar) return null
    return opening || (known !== null && (company !== known || !ready || held)) ? <div className={STRIP} data-testid="quest-bar-room" aria-hidden /> : null
  }
  const face = quest ? QUEST_FACES[quest.step.id] : null

  return (
    <div
      className={inBar ? IN_BAR : STRIP}
      data-testid="quest-bar"
      data-place={inBar ? 'bar' : 'foot'}
      data-quest={tick ?? quest?.step.id}
      role="status"
    >
      {tick !== null ? (
        <span className="min-w-0 flex-1 truncate font-bold" data-testid="quest-done">
          {t('quests.done', { what: title(tick) })}
        </span>
      ) : (
        quest &&
        face && (
          <>
            <span className="min-w-0 flex-1 truncate">
              <span className="text-ink-faint" data-testid="quest-count">
                {t('quests.count', { n: quest.n, of: quest.of })}
              </span>
              {' · '}
              <span className="font-bold" data-testid="quest-title">
                {title(quest.step.id)}
              </span>
            </span>
            <Button
              variant="tonal"
              size="sm"
              className="shrink-0 whitespace-nowrap"
              data-testid="quest-show"
              onClick={() => {
                const id = quest.step.id
                show(face.to, face.ring, quest.step.kind === 'look' ? () => passQuest(id) : undefined)
              }}
            >
              {t('quests.showMe')}
            </Button>
            <Button
              variant="quiet"
              size="sm"
              className="shrink-0 whitespace-nowrap"
              data-testid="quest-skip"
              onClick={() => passQuest(quest.step.id)}
            >
              {t('quests.skip')}
            </Button>
          </>
        )
      )}
    </div>
  )
}
