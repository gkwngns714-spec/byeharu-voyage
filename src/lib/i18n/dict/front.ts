import { defineDict } from '../define'

// The front page (src/features/front): what a signed-out visitor reads at the game's address before there is an account.
// Plain everyday words, and only what a new player meets in the live game: each line's proof is named in
// docs/dev-log/2026-12-24-front-page.md. English only for now (owner 2026-11-24: docs/KOREAN_LATER.md).
export const frontDict = defineDict({
  en: {
    lead: 'A trading game. Buy goods where they are cheap, sail them to another port and sell them for more.',
    play: 'Play',
    where: 'Plays in your browser, on a phone or a computer.',
    startTitle: 'Start with one ship',
    startBody: 'Name your company and pick a country. Its capital is your HQ. You get one ship and coin to trade with.',
    startPicture: 'The HQ screen: a harbour town with one ship at the pier',
    tradeTitle: 'Buy and sell',
    tradeBody: 'Each port has its own prices. Fill your hold, then choose where to sell.',
    tradePicture: 'The Trade screen: goods and their prices in a port',
    mapTitle: 'Sail the map',
    mapBody: 'Send your fleet from port to port. The map shows where your ships are.',
    mapPicture: 'The Map screen: ports along a coast, with a ship in harbour',
    questsTitle: 'Quests',
    questsBody: 'Quests show you what to do first.',
    weekTitle: 'Each week',
    weekBody: 'HQ shows what your fleets earned this week.',
    // 0591: a closed square next to her open map is pressed and opened for coin (features/map/SquareTray.tsx)
    openTitle: 'Open the map',
    openBody: 'Start with part of the map. Open the next square with coins.',
    endTitle: 'Start your company',
  },
  ko: {},
})
