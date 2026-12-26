import { defineDict } from '../define'

// SHIP JOBS (0466, 0473, 0598; the worthy plan 2026-12-27, slice 2; launch part `shipJobs`): Trade's third face. A city wants a cargo,
// pays the sale and a bonus, and the offer has a clock. Few words: the row is the good, how many, the time left and what it pays.
export const jobsDict = defineDict({
  en: {
    face: 'Jobs',
    // the one line under the faces: what happens with part of a lot and after the clock, said before she buys a unit for it
    rules: 'Paid on delivery. Part is paid as part. Late: no bonus.',
    wants: '{n} wanted',
    left: '{time} left',
    onBoard: '{n} on board',
    pays: 'Pays',
    deliver: 'Deliver',
    delivering: 'Delivering…',
    delivered: 'Delivered {n} {good} · +{total}',
    // the city's purse does not cover the sale now (0598 `city_short`)
    cityShort: 'City is short of coin',
    none: 'No jobs here now',
    loading: 'Reading the jobs…',
    // the job's tray
    lot: 'Wanted',
    lotValue: '{n} units · {tons}',
    bonus: 'Bonus',
    bonusEach: '{price} a unit',
    clock: 'Time left',
    partRule: 'Part of it',
    partSays: 'Paid for what you bring',
    lateRule: 'Late',
    lateSays: 'No bonus. The goods stay yours.',
    youGet: 'You get',
    notHere: 'Bring it to {city}',
    // Sell, where she lies with a job's good on board
    here: '{city} wants {n} {good}',
  },
  ko: {},
})
