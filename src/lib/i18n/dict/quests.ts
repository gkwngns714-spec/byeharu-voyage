import { defineDict } from '../define'

// THE GUIDED FIRST WEEK (0571; owner rows 412 slice 5 and 413 R1b): the quest bar's words and each step's one line (the plan's own,
// docs/design/open-world-start-2026-12-08/PLAN.md §7), keyed by the server's step id. Short English words.
export const questsDict = defineDict({
  en: {
    // the bar: "Quest 3/13 · Read the prices"
    count: 'Quest {n}/{of}',
    showMe: 'Show me',
    skip: 'Skip',
    // a step just done: "Done · Buy your first cargo"
    done: 'Done · {what}',
    // the Menu press: hide the chain, or bring it back
    hide: 'Hide quests',
    show: 'Show quests',
    found: 'Pick your country',
    look_port: 'Look at your port',
    prices: 'Read the prices',
    buy: 'Buy your first cargo',
    plan_route: "Plan this week's route",
    sail: 'Set sail',
    sell: 'Sell at the next city',
    new_city: 'See what your fleet learned',
    cargo: 'Store and move goods',
    trading2: 'Level up Trading',
    repeat_route: 'Repeat the route',
    week_end: "Week's end",
    fleet2: 'Your second fleet',
  },
  ko: {},
})
