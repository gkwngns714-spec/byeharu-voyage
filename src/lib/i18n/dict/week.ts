import { defineDict } from '../define'

// HER WEEK'S ROUTE (owner row 411; docs/design/week-route-2026-12-08/PLAN.md): the My route card on HQ and its plan, opened in place.
// One or two words each (docs/WORDS.md). English only for now (owner 2026-11-24: docs/KOREAN_LATER.md).
export const weekDict = defineDict({
  en: {
    title: 'My route',
    plan: 'Plan week',
    edit: 'Edit',
    noPlan: 'No plan',
    left: '{t} left',
    planned: 'Planned',
    earned: 'Earned',
    lastWeek: 'Last week',
    newWeek: 'New prices',
    news: 'This week',
    repeat: 'Repeat',
    repeatOn: 'Repeat on',
    buy: 'Buy',
    sell: 'Sell',
    sellAll: 'Sell all',
    sellN: 'Sell {n}',
    buyN: 'Buy {n}',
    notSold: 'Not bought here: {goods}',
    hold: 'Hold',
    time: 'Time',
    noPrice: 'No price',
    seen: '{age} ago',
    now: 'Now',
    unknown: { one: '{n} sale unpriced', other: '{n} sales unpriced' },
    sailing: 'Sailing',
    orders: { one: '{n} order', other: '{n} orders' },
    noFleet: 'No fleet',
    units: 'Units',
  },
  ko: {},
})
