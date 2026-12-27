// THE LAUNCH LIST (owner rows 410 and 413, 2026-12-08 / 2026-12-11: "five screens: HQ, Trade, Cargo, Map, Fleets. Everything else is
// hidden, NOT deleted, until a map square brings it back"; docs/design/remaster-2026-12-11/PLAN.md §3, slice R1).
//
// ONE TABLE DECIDES WHAT A PLAYER SEES. Every part of the game a player can reach is named here once, shown or hidden:
//   · the tab table (navTabs.ts) names the part each tab is, so a hidden part has no cell, no Menu tile and no rail cell;
//   · the route table (App.tsx) reads the tab table, so a hidden part's address opens HQ (LAUNCH_HOME);
//   · a door to a hidden part inside one of the five screens asks `shown(part)` (the level gate asks it for the three it holds,
//     live/levelGate.ts), and is not drawn.
// Nothing is deleted: putting a part back is one `true` here. No screen keeps its own list of what is hidden.
//
// THIS HIDES THE CLIENT'S DOORS ONLY. A part whose verb is a server action (an attack, an armada, an investment, ...) can still be
// called directly; those are the server's switches (`world_config`), the owner's to set.

export const LAUNCH = {
  // THE FIVE SCREENS, and the Menu's own (History, Account, Log out).
  hq: true,
  trade: true,
  cargo: true,
  map: true,
  fleets: true,
  history: true,
  account: true,
  // BACK SINCE LAUNCH (worthy plan 2026-12-27, slice 3): the world events, named a day ahead: one line on HQ's week paper and on
  // Trade, a ring on the Map (0599)
  events: true,
  // HIDDEN AT LAUNCH (each comes back on its own, after launch: docs/design/launch-2w-2026-12-08/PLAN.md "After launch").
  stats: false,
  lanes: false,
  rank: false,
  codex: false,
  you: false,
  levels: false,
  logbook: false,
  land: false,
  combat: false,
  armadas: false,
  invest: false,
  expeditions: false,
  academy: false,
  crafting: false,
  gear: false,
  requests: false,
  // PARTS OF THE FIVE SCREENS, NAMED SO THEY CAN BE HIDDEN (UX plan 2026-12-15, slice B1: docs/design/ux-review-2026-12-15/PLAN.md).
  // Each is a piece drawn today inside HQ, Trade, Cargo, Map or Fleets; its door asks `shown()` BEFORE its read.
  jobs: false, // standing jobs: Assign, the worker sheet and rows, standing-route row and editor, the Map's route bar (hidden by B4)
  answers: false, // every place the game names the best sale / profit / run (PLAN section 6; true puts all eight back)
  insurance: false, // Insure (Trade bill, Send, Map send, insured-voyages list) and its reads
  bargain: false, // Trade's Bargain press
  seaOrders: true, // STORM AHEAD (0597, worthy-2026-12-27 slice 1): the storm line on Send (live/StormOrder.tsx) and the storm strip on a fleet's row at sea (live/StormAhead.tsx), with their one read; false hides both and asks nothing
  wreckDive: true, // A WRECK IS DIVED (0613): the wreck strip on a fleet's row at sea (live/WreckAhead.tsx) with its one read; false hides it and asks nothing. The server's own switch (wreck_dive_enabled) is the owner's
  townHall: false, // HQ's City hall plate and sheet (the nation race and its reads)
  room: false, // Fleets' room card ("Buy Fleets", "Ships each", level lines)
  shipStats: false, // Attack / Accuracy / Reach, the Stats tray, "Lv N" on a ship
  otherShips: false, // other players' ships' SHEETS (merchant, cargo, navy, pirate) and the city tray's list of them; the ships stay drawn on the chart
  fleetPages: false, // Fleets' whole-fleet page and a ship's page (cargo, supplies, Stats, Move): the fleet's tray is her ships and Rename (UX plan B8)
  perHour: false, // income, XP and goods per hour
  plates: false, // HQ's building plates on the picture (Market, Production, Port, Inn; City hall is `townHall`) and the press on a moored ship (UX plan B6); hidden, `/city?place=` opens HQ itself
  hqBooks: false, // HQ's old desk and books: the worker rows, sea choice cards, the While away block, Storage, Ledger and Report, HQ cities (UX plan B6)
  skills: false, // skill lines inside Trade's good tray
  language: false, // the language switch (Korean is parked); hidden, the game is English to every browser (launchLocale.ts)
  mapTools: false, // the Map's filter menu (Prices stays as one press), the minimap and the pointer coordinates
  fog: false, // the black fog drawn over a square's open water
  // BROUGHT BACK, SMALLER (the worthy plan 2026-12-27, docs/design/worthy-2026-12-27.md: one hidden part at a time, on a screen that exists).
  mastery: true, // a good's level (0479): the ring on a good she has sold (Trade, Cargo), the line when a level is won, her specialty on Account. Not the Levels page, the logbook or You: those stay with `levels`, `logbook`, `you`
  shipJobs: true, // Trade's third face, Jobs: the hold-sized jobs a city posts (0466, 0598), and Deliver where her fleet lies. Not `requests`: the city-sized requests, her own orders and the courier contracts stay hidden
} as const satisfies Record<string, boolean>

export type LaunchPart = keyof typeof LAUNCH

/** Is this part of the game shown to a player? The one question every door asks. */
export function shown(part: LaunchPart): boolean {
  return LAUNCH[part]
}

/** Where the address of a hidden part opens: HQ (owner row 410: "its routes redirect to HQ"). */
export const LAUNCH_HOME = '/city'
