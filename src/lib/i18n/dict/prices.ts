import { defineDict } from '../define'

// PRICES (owner row 406, the convenience plan's Leg 3): one good across the cities she knows a price of, the pin, and the city name's
// own presses (src/components/place/). Short plain words; English only for now (docs/KOREAN_LATER.md).
export const pricesDict = defineDict({
  en: {
    title: 'Prices',
    pin: 'Pin',
    pinned: 'Pinned',
    city: 'City',
    buy: 'Buy',
    sell: 'Sell',
    profit: 'Profit',
    near: 'Near',
    price: 'Price',
    best: 'Best',
    live: 'live',
    seen: 'seen {t}',
    away: '{t} away',
    sail: 'Send',
    onMap: 'Show on map',
    none: 'No prices seen yet',
    noneWhy: 'Your fleets note a price where they call.',
    sortBy: 'Sort',
    cheap: 'Cheap',
    dear: 'Dear',
    mapOf: 'Prices: {good}',
    // what a LOT of the good sells for (the listed Sell is one unit's price): the column's head, and the figure a unit
    lotN: 'Sell ×{n}',
    each: '{n} each',
    // under a good she can buy where she lies: "Tangier pays 97.8 · 6m" (the city of its Prices table that pays most a unit); none known
    pays: 'pays',
    noBuyer: 'No buyer you know',
  },
  ko: {},
})
