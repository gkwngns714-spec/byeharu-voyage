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
    // the job's sheet: where its good is sold, as far as she knows (the nearest city of its Prices table that sells it)
    soldIn: 'Sold in',
    soldNowhere: 'No city you know',
    youGet: 'You get',
    notHere: 'Bring it to {city}',
    // Sell, where she lies with a job's good on board
    here: '{city} wants {n} {good}',
    // the Send tray's stop (0605): what her choice to deliver brings in her plan, and a job that ends before she lands
    planBonus: 'Bonus +{n} · the rest is sold',
    planLate: '{good}: job ends before arrival, sold without bonus',
    planRepeat: 'Repeat sells without the bonus',
  },
  ko: {
    deliver: '납품',
    wants: '{n}개 필요',
    here: '{city}: {good} {n}개 필요',
    none: '지금 의뢰 없음',
    loading: '의뢰 확인 중…',
    rules: '납품하면 지급. 일부만 가져와도 그만큼 지급. 늦으면 보너스 없음.',
    planBonus: '보너스 +{n} · 나머지는 판매',
    planLate: '{good}: 도착 전에 의뢰 종료, 보너스 없이 판매',
    planRepeat: '반복은 보너스 없이 판매',
  },
})
