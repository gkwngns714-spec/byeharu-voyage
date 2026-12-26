// THE REGISTRY: every dictionary, under the section name its keys start with (`auth.title`).
// One file per screen or domain, so two changes never fight over one file.
import { battleDict } from './battle'
import { booksDict } from './books'
import { bountyDict } from './bounty'
import { cargoDict } from './cargo'
import { chartDict } from './chart'
import { cityDict } from './city'
import { codesDict } from './codes'
import { codexDict } from './codex'
import { commandDict } from './command'
import { commonDict } from './common'
import { corpDict } from './corp'
import { deskDict } from './desk'
import { domainDict } from './domain'
import { eventsDict } from './events'
import { feedDict } from './feed'
import { fightDict } from './fight'
import { fleetsDict } from './fleets'
import { formatDict } from './format'
import { foundDict } from './found'
import { frontDict } from './front'
import { historyDict } from './history'
import { hqDict } from './hq'
import { innDict } from './inn'
import { joinDict } from './join'
import { landDict } from './land'
import { logbookDict } from './logbook'
import { masteryDict } from './mastery'
import { jobsDict } from './jobs'
import { mapDict } from './map'
import { marketsDict } from './markets'
import { needsDict } from './needs'
import { questsDict } from './quests'
import { newsDict } from './news'
import { portDict } from './port'
import { pricesDict } from './prices'
import { profileDict } from './profile'
import { supportDict } from './support'
import { rankDict } from './rank'
import { routesDict } from './routes'
import { seasDict } from './seas'
import { shellDict } from './shell'
import { shipDict } from './ship'
import { statsDict } from './stats'
import { townDict } from './town'
import { tradeDict } from './trade'
import { uiDict } from './ui'
import { watchDict } from './watch'
import { weekDict } from './week'
import { yardDict } from './yard'
import { youDict } from './you'

export const DICT = {
  battle: battleDict,
  books: booksDict,
  bounty: bountyDict,
  cargo: cargoDict,
  chart: chartDict,
  city: cityDict,
  codes: codesDict,
  codex: codexDict,
  command: commandDict,
  common: commonDict,
  corp: corpDict,
  desk: deskDict,
  domain: domainDict,
  events: eventsDict,
  feed: feedDict,
  fight: fightDict,
  fleets: fleetsDict,
  format: formatDict,
  found: foundDict,
  front: frontDict,
  history: historyDict,
  hq: hqDict,
  inn: innDict,
  join: joinDict,
  land: landDict,
  logbook: logbookDict,
  mastery: masteryDict,
  jobs: jobsDict,
  map: mapDict,
  markets: marketsDict,
  needs: needsDict,
  quests: questsDict,
  news: newsDict,
  port: portDict,
  prices: pricesDict,
  profile: profileDict,
  support: supportDict,
  rank: rankDict,
  routes: routesDict,
  seas: seasDict,
  shell: shellDict,
  ship: shipDict,
  stats: statsDict,
  town: townDict,
  trade: tradeDict,
  ui: uiDict,
  watch: watchDict,
  week: weekDict,
  yard: yardDict,
  you: youDict,
} as const
