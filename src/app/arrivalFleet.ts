// WHICH FLEET AN ARRIVAL CARD IS ABOUT (the play-test of 2026-12-27: the card's Trade press opened the fleet in hand, not the one that
// arrived, twice). The card knows a fleet by the NAME her events carry. Pure: the card hands its arrivals and her fleets.

/** The fleet Trade opens for: the first arrival on the card that sold something, else the first arrival; her fleet of that name that
 *  has ships. Null: the card names none, or no fleet of hers has that name (the fleet in hand then stays). */
export function arrivedFleetId(arrivals: readonly { fleet: string | null; sales: readonly unknown[] }[], fleets: readonly { id: string; name: string; ships: readonly unknown[] }[]): string | null {
  const name = (arrivals.find((a) => a.sales.length > 0 && a.fleet !== null) ?? arrivals.find((a) => a.fleet !== null))?.fleet ?? null
  if (name === null) return null
  return fleets.find((f) => f.name === name && f.ships.length > 0)?.id ?? null
}
