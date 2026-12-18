// WHAT A GOOD'S TRAY OFFERS (owner row 406, Leg 2; UX plan 2026-12-15, slice B8): in port the same four actions, in the same order,
// wherever a good is pressed; a fleet AT SEA sells nothing and moves nothing (owner row 401), so her good's tray offers Prices only.
// One place says so, and the tray (GoodPanel.tsx) and the specs both read it.

export type GoodAction = 'sell' | 'move' | 'prices' | 'info'

const IN_PORT: readonly GoodAction[] = ['sell', 'move', 'prices', 'info']
const AT_SEA: readonly GoodAction[] = ['prices']

/** The actions a good's tray offers: all four in port (or in a Storage), Prices only on a fleet at sea. */
export function goodActions(fleetAtSea: boolean): readonly GoodAction[] {
  return fleetAtSea ? AT_SEA : IN_PORT
}
