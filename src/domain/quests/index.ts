import type { FleetView, QuestStep } from '../../lib/rpc'
import { fleetCargoByCode } from '../fleet'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE GUIDED FIRST WEEK (0571, 0581; owner rows 412 slice 5 and 413 R1b; docs/design/ux-review-2026-12-15/PLAN.md §4)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
//   CONCEPT   The server serves the chain and each step's done (`world.quests()`), read from what she did. WHICH steps, their ORDER and
//             whether each is DONE are the server's, whole: nothing here keeps her progress, and no step asks WHICH button she pressed.
//   THIS FILE The one table of how a step is SHOWN: the tab it lives on and the button "Show me" rings (by test id), and the words.
//             No tab builds its own guide: the quest line (app/QuestBar.tsx) reads this table, and the ring (live/questRing.ts) rings
//             the test id it names.
//   A STEP THE SERVER SERVES AND THIS TABLE DOES NOT KNOW (a newer server) is left out of the line and its count, never guessed at.
//   PASSED    A look step has no fact on the server (nothing is written when she looks): that she looked is kept on this device
//             (`passed`, live/useQuests.ts). It is how the line is SHOWN, never her progress: the server's done always wins. Until
//             2026-12-15 a Skip kept any step there too; what she skipped then stays passed, so she is not sent back to it.

/** How one step is shown: the route of its tab and the test id of the button "Show me" rings there. */
export interface QuestFace {
  to: '/city' | '/command' | '/cargo' | '/fleets' | '/map'
  /** The test id of ONE button or ONE row to ring (never a whole list). Several are tried in order and the first one SHOWN is rung (a
   *  step whose button is only there once another is pressed lists that other one after it). */
  ring: string | readonly string[]
  /** The step whose fact this one is read from: while that is not done (she skipped it, before Skip went) this one cannot be, so the
   *  line shows that one. */
  needs?: string
  /** Where "Show me" goes while the step cannot be done yet and nothing she has leads to it (QuestBar asks `storeReady` for the one
   *  step that has such a state): the thing to do first. */
  first?: { to: QuestFace['to']; ring: string | readonly string[] }
}

/** THE ONE TABLE, by the server's step id. The words are `quests.<id>` (lib/i18n/dict/quests.ts). */
export const QUEST_FACES: Readonly<Record<string, QuestFace>> = {
  // done for every company (the founding page is its own guide); listed so the count is the chain's
  found: { to: '/city', ring: 'hq-route' },
  // a fleet's Send on Fleets: then the city the line names, and Sail
  sail: { to: '/fleets', ring: 'fleet-send-open' },
  // the Prices press of Trade's first good (live/prices/PricesCell.tsx: one press opens the good's table of every city she knows);
  // while prices are dark, the good's own row; with none on the Sell face (an empty hold), the Buy | Sell switch's Buy
  prices: { to: '/command', ring: ['row-prices', 'trade-good', 'trade-face-buy'] },
  // Add on the first good (docked, on Buy); else the switch's Buy
  buy: { to: '/command', ring: ['basket-add', 'trade-face-buy'] },
  // HQ's My route card, a fleet's Send press (opens the Send tray on the Map)
  plan_route: { to: '/city', ring: 'hq-route-plan' },
  // the second fleet's offer: the New fleet row on Fleets, the one door to it (UX plan B8). Right after her first route (0595): it is
  // what she can do while her only ship sails
  fleet2: { to: '/fleets', ring: 'starter-fleet-buy' },
  // a good's row on Cargo (opens Store and Move); in the By good view, one place it lies; with nothing aboard, the By place blocks' own fleet
  // WITH NO GOODS ON ANY FLEET there is nothing to store and nothing on Cargo to press (2026-12-27, the play-test: the step stood on
  // the line with every hold empty, and Show me rang a fleet's empty block): Show me then goes where goods come from, Trade's Buy
  cargo: { to: '/cargo', ring: ['cargo-line', 'cargo-lie', 'cargo-fleet'], first: { to: '/command', ring: ['basket-add', 'trade-face-buy'] } },
  // the same press: Repeat is in the Send tray it opens
  repeat_route: { to: '/city', ring: 'hq-route-plan' },
  // THE LAST STEP (0587): done only when the week turns, so the line prints it as a countdown ("Results in 6d 13h", QuestBar). Rings
  // HQ's "Last week" row (last week's planned against earned), else her fleet's week
  week_end: { to: '/city', ring: ['hq-route-last', 'hq-route-row'], needs: 'plan_route' },
}

/** GOODS ARE ABOARD SOME FLEET: there is a row on Cargo for "Store goods" to ring. */
export function anyGoodsAboard(fleets: readonly Pick<FleetView, 'ships'>[]): boolean {
  return fleets.some((f) => Object.keys(fleetCargoByCode(f)).length > 0)
}

/** "STORE GOODS" CAN BE DONE NOW: a fleet lies in a port that keeps a Storage, with goods aboard. Read off what the world already
 *  serves (where each fleet lies, what she carries, what the city keeps: the same three facts the good's own Move reads,
 *  live/GoodPanel.tsx); the server alone says the step is DONE. False: the line says what has to be true first (`quests.cargoFirst`). */
export function storeReady(fleets: readonly Pick<FleetView, 'status' | 'port' | 'ships'>[], keepsStorage: (port: string) => boolean): boolean {
  return fleets.some((f) => f.status === 'DOCKED' && f.port !== null && keepsStorage(f.port) && anyGoodsAboard([f]))
}

/** The steps the line shows: the server's, in its order, that this table knows. */
export function shownSteps(steps: readonly QuestStep[]): QuestStep[] {
  return steps.filter((s) => QUEST_FACES[s.id] !== undefined).sort((a, b) => a.ord - b.ord)
}

/** The quest the line shows: the first step not done and not passed (or the step that one needs, QuestFace.needs); null when every step
 *  is (the chain is over). Its number is the steps she has done or passed, and one: for a company that does the steps in order that is
 *  the step's place, and it never falls when a step changes its place in the chain (0587 moved Week's end to the end: a company
 *  that stood at 9/9 with the week turned still reads 9/9). */
export function currentQuest(steps: readonly QuestStep[], passed: ReadonlySet<string>): { step: QuestStep; n: number; of: number } | null {
  const shown = shownSteps(steps)
  const open = shown.findIndex((s) => !s.done && !passed.has(s.id))
  if (open === -1) return null
  const needs = QUEST_FACES[shown[open].id].needs
  const before = shown.findIndex((s) => s.id === needs && !s.done)
  const i = before === -1 ? open : before
  return { step: shown[i], n: shown.filter((s) => s.done || passed.has(s.id)).length + 1, of: shown.length }
}
