import { defineDict } from '../define'

// HER WEEK (owner row 411; docs/design/week-route-2026-12-08/PLAN.md; UX plan 2026-12-15, slice B6): HQ's week and the Send tray's stop lines.
// One or two words each (docs/WORDS.md). English only for now (owner 2026-11-24: docs/KOREAN_LATER.md).
export const weekDict = defineDict({
  en: {
    noPlan: 'No plan',
    left: '{t} left',
    planned: 'Planned',
    // under a Repeat her plan is one run of it, while Earned counts every run of the week: the label says so (0609)
    plannedRun: 'Planned, one run',
    earned: 'Earned',
    lastWeek: 'Last week',
    news: 'This week',
    // History's two periods (UX plan step A1): the week running and the one before it, and the name of the choice
    thisWeek: 'This week',
    week: 'Week',
    noNews: 'No news',
    repeat: 'Repeat',
    // WHAT A REPEAT BUYS A RUN (0601), in the fewest words: her units of the good, or all her hold takes of it. HQ's chip says it
    // beside the word Repeat (a press still stops the job); the arrival card says it in the line of the trip it offers to repeat
    loadUnits: '{n} {good}',
    loadFull: 'Full hold',
    loadFullOf: 'Full hold, {good}',
    repeatLoad: 'Repeat · {load}',
    // the Send tray's status line while Repeat is on over a plan the server cannot run again (0481 `fixed`)
    repeatNeeds: 'Repeat: buy one good, sell it at a later stop',
    buy: 'Buy',
    sell: 'Sell',
    sellAll: 'Sell all',
    sellN: 'Sell {n}',
    buyN: 'Buy {n}',
    notSold: 'Not bought here: {goods}',
    // the Send tray's status line: what her buys cost at the prices she knows
    cost: 'Cost {n}',
    hold: 'Hold',
    time: 'Time',
    noPrice: 'No price',
    seen: '{age} ago',
    now: 'Now',
    unknown: { one: '{n} sale unpriced', other: '{n} sales unpriced' },
    orders: { one: '{n} order', other: '{n} orders' },
    noFleet: 'No fleet',
    units: 'Units',
    // THE WEEK IS A RACE (0594): her place among the trading houses, under "This week" and at the head of "Last week"
    behind: '{gap} behind {name}',
    raceJoin: 'Sell a cargo to race {n} houses',
    raceSoon: 'Ranking starts next week',
    // just after the week's turn, until the houses are counted into the new week (minutes)
    raceStarting: 'New week. Places in a few minutes',
    up: 'Up {n}',
    down: 'Down {n}',
    samePlace: 'Same place',
  },
  ko: {},
})
