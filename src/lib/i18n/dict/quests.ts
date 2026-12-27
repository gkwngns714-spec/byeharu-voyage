import { defineDict } from '../define'

// THE GUIDED FIRST WEEK (0571; owner rows 412 slice 5 and 413 R1b): the quest line's words and each step's one line (the plan's own,
// docs/design/ux-review-2026-12-15/PLAN.md §4), keyed by the server's step id. Short English words.
export const questsDict = defineDict({
  en: {
    // the line: "Quest 2/9 · Sail your first cargo to Setubal"
    count: 'Quest {n}/{of}',
    showMe: 'Show me',
    // a step just done: "Done · Buy"
    done: 'Done · {what}',
    // the Menu press: hide the chain, or bring it back
    hide: 'Hide quests',
    show: 'Show quests',
    found: 'Pick your country',
    sail: 'Sail your first cargo',
    // the sail step while the server names the city (0581)
    sailTo: 'Sail your first cargo to {city}',
    prices: 'Read the prices',
    buy: 'Buy',
    plan_route: 'Plan two stops',
    cargo: 'Store goods',
    // the same step while it cannot be done yet (2026-12-27: it stood on the line with every hold empty): what has to be true first.
    // Goods go into storage from a fleet that lies in port with them aboard (domain/quests `storeReady`)
    cargoFirst: 'Store goods: needs cargo in port',
    // done when one fleet has been sent the same plan twice (0574): Repeat's second trip, or the same plan sent again by hand
    repeat_route: 'Sail a route twice: turn Repeat on',
    week_end: "Week's end",
    // the last step while the week runs (0587): the time left to the week's turn, the one week clock
    resultsIn: 'Results in {t}',
    fleet2: 'Second fleet',
    // THE STANDING GOAL (owner 2026-12-27; domain/squares): the next square of the map. "Open the next square · 31,000 / 50,000";
    // with the coins in her purse "You can open the next square · 50,000"; when no ship she owns could sail there yet (0592), that.
    square: 'Open the next square',
    squareCoins: '{have} / {price}',
    squareReady: 'You can open the next square',
    squareHull: 'Next square needs a stronger ship',
  },
  ko: {
    cargoFirst: '상품 보관: 항구에 화물이 있어야 함',
  },
})
