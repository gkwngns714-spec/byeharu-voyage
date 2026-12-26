import type { FleetView } from '../lib/rpc'

// THE ARRIVAL CARD WAITS FOR HER (2026-12-27, "make this game a game"; the play test: one ship, a nine-minute sail, and the card that
// said what she earned had closed itself 20 s after she landed, while she looked away).
//
// WHEN IT WAITS: the card carries a sale, and the fleet that made it LIES IDLE at that harbour (docked there, no voyage, nothing
// queued): the game is waiting for her, so its news waits too. The 20 s clock runs as before once
//   - she closes it, or presses anything outside it, or presses a key, or changes tab (she is here, and has moved on), or
//   - the fleet sails again or has orders queued (a fleet that runs by itself is not waiting for her), or
//   - nothing on the card is a sale (an arrival with nothing sold, a bounty, a sighting).
// So for a player at the glass, and for fleets that run by themselves, the card is what it was. Only the read is new: nothing is asked.
//
// IT NEVER PILES UP: a card holds ONE arrival a fleet (her newest; `oneAFleet`), so a waiting card is never longer than her fleets.

/** What the two rules read of an arrival: the fleet's NAME (as the events carry it), the harbour's CODE, how many sales. */
export interface ArrivalFact {
  fleet: string | null
  to: string | null
  sales: readonly unknown[]
}

/** The fleet of this arrival lies idle at the harbour she came in at: nothing sails her on but the player. */
export function liesIdle(fleets: readonly Pick<FleetView, 'name' | 'port' | 'voyage' | 'queue'>[], a: ArrivalFact): boolean {
  return a.to !== null && a.fleet !== null && fleets.some((f) => f.name === a.fleet && f.port === a.to && f.voyage === null && f.queue.length === 0)
}

/** The card waits for her: an arrival on it sold something and its fleet lies idle there. */
export function cardWaits(fleets: readonly Pick<FleetView, 'name' | 'port' | 'voyage' | 'queue'>[], arrivals: readonly ArrivalFact[]): boolean {
  return arrivals.some((a) => a.sales.length > 0 && liesIdle(fleets, a))
}

/** One arrival a fleet: the arrivals that join a card take the place of that fleet's older ones. */
export function oneAFleet<A extends ArrivalFact>(held: readonly A[], joining: readonly A[]): A[] {
  return [...held.filter((a) => a.fleet === null || !joining.some((b) => b.fleet === a.fleet)), ...joining]
}
