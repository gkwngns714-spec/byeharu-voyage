import { defineDict } from '../define'

// THE WORLD EVENTS (0469; docs/design/playable-2026-11-22.md P2): a famine, a festival or a blockade the server names at a harbour for a
// few real hours (world.world_events). Their headlines in the News are the server's (public.news_kinds EVENT_*); these are the labels the
// Trade line, the quay and the map put around them. Each kind's effect is one short line: what to carry there, or what it costs.
export const eventsDict = defineDict({
  en: {
    heading: 'Events',
    FAMINE: 'Famine',
    FESTIVAL: 'Festival',
    BLOCKADE: 'Blockade',
    // what it does, said once, with the served figures: the goods' kinds and what the city pays for them. The event's price is for
    // what is brought in: a good the city sells itself is paid its plain price (0599, public.event_want), and the line says so
    pays: '{goods} it does not sell: ×{mult}',
    toll: 'Fees +{pct}%',
    // when (0599: named a day ahead): the reader's own day and hour, and how long it lasts; running, the time left
    today: 'Today {at}',
    tomorrow: 'Tomorrow {at}',
    inTime: 'in {t}',
    ahead: '{day} · {t}',
    left: '{t} left',
    // what is left of the city's want while it runs
    wanted: '{pct}% still wanted',
    filled: 'Filled',
    filledUntil: 'Filled until {at}',
    // the kind and the city as one name on HQ's paper: "Famine in Seville"
    inCity: '{kind} in {city}',
    here: 'Here',
  },
  ko: {
    heading: '사건',
    FAMINE: '기근',
    FESTIVAL: '축제',
    BLOCKADE: '봉쇄',
    toll: '수수료 +{pct}%',
    here: '여기',
  },
})
