import { useEffect, useRef, useState } from 'react'
import { currentQuest } from '../domain/quests'
import type { QuestStep } from '../lib/rpc'
import type { SquareGoal } from '../domain/squares'
import { stopRing } from '../live/questRing'
import { useQuests, useQuestsWatch } from '../live/useQuests'
import { useSquareGoal } from '../live/useSquareGoal'
import { useWorld } from '../live/worldStore'

// WHAT THE QUEST LINE SAYS NOW (0571; owner's UX plan 2026-12-15 §4), read once by the shell's frame (ShellFrame): the frame needs to
// know whether the line has a row, because the row is part of the top bar's height (`--bar-h`); app/QuestBar.tsx only draws it.
//
//   quest   the step she stands at: its place in the chain and the step
//   done    a step that was on the line has just come back done: said for TICK_MS, then the next
//   square  THE STANDING GOAL (owner 2026-12-27; domain/squares): the next square of the map, her coins against its price. It
//           stands once her quests are done, and ALSO while only the week's countdown is left: the top bar's own line and HQ
//           already print the week left, so the line is not spent on a third copy of it (decided by default). When the week
//           turns, "Done · Week's end" is still said here, as for any step. "Hide quests" hides it with the chain. Where no
//           square is for sale to her (the squares dark, a merchant) the countdown stands as before.
//   room    nothing to say, the row kept empty (under the bar only; inside the bar it takes no room)
//   null    no row
//
// ITS ROOM NEVER MOVES THE PAGE ON A PRESS (the owner's law: a press never re-flows the page). The row is held from the first frame
// of the shell, while the world is still opening, and on until the read answers; once a quest has stood on it this visit it stays
// (empty when she hides the chain or the chain ends) until the next visit. Only a FIRST answer with nothing to show (a merchant, a
// world without the read, the chain already over or hidden) takes the room back, once, as the game opens.

const TICK_MS = 4_000

export type QuestLine =
  | { kind: 'quest'; n: number; of: number; step: QuestStep }
  | { kind: 'done'; id: string }
  | { kind: 'square'; goal: SquareGoal }
  | { kind: 'room' }

export function useQuestLine(): QuestLine | null {
  useQuestsWatch()
  const { ready, served, hidden, steps, passed, company } = useQuests()
  // the world still opening: her company is not known yet, and the room is already held for it; then her company, as the world says
  // it (the read's own `company` joins an effect later, and the room must not blink out for that one frame)
  const opening = useWorld((s) => s.phase === 'idle' || s.phase === 'opening')
  const known = useWorld((s) => (s.phase === 'ready' ? (s.player?.id ?? null) : null))
  const quest = ready && !hidden ? currentQuest(steps, passed) : null
  const id = quest?.step.id ?? null
  // the goal is asked for only once the chain has nothing left for her to DO (domain/squares; live/useSquareGoal.ts)
  const { goal, pending } = useSquareGoal(ready && served && !hidden && (quest === null || id === 'week_end'))
  const [held, setHeld] = useState(false)
  if ((quest !== null || goal !== null) && !held) setHeld(true)
  const [tick, setTick] = useState<string | null>(null)
  const shownId = useRef<string | null>(null)

  // a step that was on the line and is now done on the server: say so once, then the next. Its ring goes with it.
  useEffect(() => {
    const was = shownId.current
    shownId.current = id
    if (was !== null && was !== id) stopRing()
    if (was !== null && steps.some((s) => s.id === was && s.done)) setTick(was)
  }, [steps, id])
  // its own effect: the read answering again inside TICK_MS must not stop the clock that takes the words away
  useEffect(() => {
    if (tick === null) return
    const timer = window.setTimeout(() => setTick(null), TICK_MS)
    return () => window.clearTimeout(timer)
  }, [tick])

  if (tick !== null) return { kind: 'done', id: tick }
  if (goal !== null) return { kind: 'square', goal }
  if (quest !== null) return { kind: 'quest', ...quest }
  // the goal's first answer is on its way: its room is held, so the line does not leave and come back
  if (pending) return { kind: 'room' }
  return opening || (known !== null && (company !== known || !ready || held)) ? { kind: 'room' } : null
}
