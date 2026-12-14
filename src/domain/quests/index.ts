import type { QuestStep } from '../../lib/rpc'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE GUIDED FIRST WEEK (0571; owner rows 412 slice 5 and 413 R1b; docs/design/open-world-start-2026-12-08/PLAN.md §7)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
//   CONCEPT   The server serves the chain and each step's done (`world.quests()`), read from what she did. WHICH steps, their ORDER and
//             whether each is DONE are the server's, whole: nothing here keeps her progress.
//   THIS FILE The one table of how a step is SHOWN: the tab it lives on and the button "Show me" rings (by test id), and the words.
//             No tab builds its own guide: the quest bar (app/QuestBar.tsx) reads this table, and the ring (live/questRing.ts) rings
//             the test id it names.
//   A STEP THE SERVER SERVES AND THIS TABLE DOES NOT KNOW (a newer server) is left out of the bar and its count, never guessed at.
//   PASSED    A look step has no fact on the server (nothing is written when she looks), and Skip passes any step: what she passed is
//             kept on this device (`passed`, live/useQuests.ts). It is how the bar is SHOWN, never her progress: a passed act step is
//             still not done, and the server's done always wins.

/** How one step is shown: the route of its tab and the test id of the button "Show me" rings there. */
export interface QuestFace {
  to: '/city' | '/command' | '/cargo' | '/fleets' | '/map'
  /** The test id of the button to ring. A list is tried in order and the first one SHOWN is rung (a step whose button is only there
   *  once a fold is open lists the press that opens it last). */
  ring: string | readonly string[]
}

/** THE ONE TABLE, by the server's step id. The words are `quests.<id>` (lib/i18n/dict/quests.ts). */
export const QUEST_FACES: Readonly<Record<string, QuestFace>> = {
  // 1: done for every company (the founding page is its own guide); listed so the count is the chain's
  found: { to: '/city', ring: 'city-buildings' },
  // 2: HQ's plates: the Market's brass plate first
  look_port: { to: '/city', ring: 'city-building-market' },
  // 3: Trade's goods with their prices
  prices: { to: '/command', ring: 'trade-goods' },
  // 4: a good on Trade opens its Buy
  buy: { to: '/command', ring: 'trade-good' },
  // 5 (0574): HQ's My route card, a fleet's Plan press (opens the plan in place)
  plan_route: { to: '/city', ring: 'hq-route-plan' },
  // 6: a fleet's Send on Fleets
  sail: { to: '/fleets', ring: 'fleet-send-open' },
  // 7: Trade's act (Sell, docked with cargo)
  sell: { to: '/command', ring: 'trade-act' },
  // 8: the Prices press on Trade's bill: what her fleets have seen
  new_city: { to: '/command', ring: 'bill-prices' },
  // 9: a good on Cargo opens Store and Move
  cargo: { to: '/cargo', ring: 'cargo-good' },
  // 10: the goal card on Trade: her levels
  trading2: { to: '/command', ring: 'goal-card' },
  // 11 (0574): the plan's Repeat press when the plan is open, else the press that opens it
  repeat_route: { to: '/city', ring: ['week-repeat', 'hq-route-plan'] },
  // 12 (0574, 0576): the week-end card (last week's planned against earned: shown once the week has turned, until she closes it), else the card
  week_end: { to: '/city', ring: ['hq-route-last', 'hq-route'] },
  // goal: a second fleet bought on Fleets
  fleet2: { to: '/fleets', ring: 'fleet-new-buy' },
}

/** The steps the bar shows: the server's, in its order, that this table knows. */
export function shownSteps(steps: readonly QuestStep[]): QuestStep[] {
  return steps.filter((s) => QUEST_FACES[s.id] !== undefined).sort((a, b) => a.ord - b.ord)
}

/** The quest the bar shows: the first step not done and not passed; null when every step is (the chain is over). Its number is its
 *  place among `shownSteps`, from 1. */
export function currentQuest(steps: readonly QuestStep[], passed: ReadonlySet<string>): { step: QuestStep; n: number; of: number } | null {
  const shown = shownSteps(steps)
  const i = shown.findIndex((s) => !s.done && !passed.has(s.id))
  return i === -1 ? null : { step: shown[i], n: i + 1, of: shown.length }
}
