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
} as const satisfies Record<string, boolean>

export type LaunchPart = keyof typeof LAUNCH

/** Is this part of the game shown to a player? The one question every door asks. */
export function shown(part: LaunchPart): boolean {
  return LAUNCH[part]
}

/** Where the address of a hidden part opens: HQ (owner row 410: "its routes redirect to HQ"). */
export const LAUNCH_HOME = '/city'
