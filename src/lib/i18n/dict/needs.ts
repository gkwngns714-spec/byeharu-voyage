import { defineDict } from '../define'

// NEEDS YOU (owner row 406, Leg 5; docs/design/ux-convenience-2026-12-07/PLAN.md): the words of the tab badges, of the "Needs you"
// lines on the While away card, of a job's one-line confirmation and of the notification switch. Their own file, so the shell's and
// HQ's words and these never fight over one file. Short English words; a line names its fleet whole.
export const needsDict = defineDict({
  en: {
    title: 'Needs you',
    // a badge, said to assistive tech (the glass shows the count)
    badge: { one: '{n} needs you', other: '{n} need you' },
    // one line an item: what, then where or why under it
    stopped: 'Job stopped',
    waiting: 'Job waits',
    stale: 'Prices low',
    // a job waiting on prices too long, one plain sentence: "Gaivota: prices low for 7 h"
    staleFor: '{name}: {why} for {time}',
    stalePrices: 'prices low',
    wrecked: 'Cannot sail',
    route: 'Route paused',
    idle: 'Idle',
    cargo: 'Cargo landed',
    choice: 'Sea choice',
    collect: 'Party waits',
    shed: 'Party: no room',
    storage: 'Storage full',
    holdEmpty: 'hold empty',
    goods: { one: '{n} good in hold', other: '{n} goods in hold' },
    capReached: 'away too long',
    lastHome: 'last trip home',
    // the press at a line's end: where it lands
    goAssign: 'Assign',
    goSell: 'Sell',
    goOpen: 'Open',
    goChoose: 'Choose',
    goCollect: 'Collect',
    goBest: 'Best run',
    goChange: 'Change',
    // While away, with how long
    awayFor: 'While away · {time}',
    done: 'Done',
    runs: { one: '{n} run', other: '{n} runs' },
    records: 'History',
    // a job set, changed or stopped, said in one line
    jobStarted: '{name}: job started',
    jobChanged: '{name}: job changed',
    jobStopped: '{name}: job stopped',
    jobWhat: '{line} · {what}',
    perHour: '{coin} an hour',
    // Assign's bill: what the job spends by itself first
    firstBuy: 'First buy: {coin}',
    // the notification switch (Account)
    notify: 'Notifications',
    notifyOn: 'On',
    notifyOff: 'Off',
    notifyNote: 'When a fleet arrives or a job stops, while the game is in the background.',
    notifyBlocked: 'The browser blocks them. Allow them for this site first.',
    notifyNone: 'This browser has none.',
    // a notification's own words
    noteStopped: '{name}: job stopped',
    noteCargo: '{name} arrived with cargo',
    noteIdle: '{name} is idle',
  },
  ko: {},
})
