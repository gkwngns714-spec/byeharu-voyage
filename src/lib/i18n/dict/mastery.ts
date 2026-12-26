import { defineDict } from '../define'

// GOODS MASTERY (0479, roadmap 2026-11-23 slice 11): a good's level as a ring (the logbook's Goods page, You's plate), its name in gold
// at the top, and a chip or toast when a sale raises it. Few words: the ring and the figure say the rest.
export const masteryDict = defineDict({
  en: {
    specialty: 'Specialty',
    ring: '{good} mastery {n} of {top}',
    up: 'Mastery {n}',
    toast: '{good} · Mastery {n}',
    // the row's ring (launch part `mastery`): what a screen reader is told, and the tray's line under the price
    ringNext: '{good} mastery {n}: {units} of {next} sold',
    ringTop: '{good} mastery {n}: the top',
    sold: '{units} / {next} sold',
    soldTop: '{units} sold',
    // what a level gives, as the server applies it (0479): a better sale price, a bigger day limit
    // "up to": the server holds her price under the city's own asking price (0479), which cuts the gain on a good the city trades at a narrow margin
    sells: 'Sells up to +{pct}',
    limit: 'Day limit +{pct}',
  },
  ko: {
    specialty: '특기',
    ring: '{good} 숙련 {top} 중 {n}',
    up: '숙련 {n}',
    toast: '{good} · 숙련 {n}',
  },
})
