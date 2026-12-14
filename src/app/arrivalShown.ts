import { create } from 'zustand'

// THE ARRIVAL CARD STANDS (the play reviews of 2026-12-06, desktop 6 and phone 14: "the level card covers the arrival card, the best
// reward moment"). The arrival card (ArrivalCard.tsx) says here whether it is on the glass; the reward strip (RewardStrip.tsx) waits
// while it is, and has its moment after: the sale first, the level next. One writer (the arrival card), one reader (the reward strip).

export const useArrivalShown = create<{ shown: boolean }>(() => ({ shown: false }))

/** The arrival card's one write: whether it stands now. */
export function setArrivalShown(shown: boolean): void {
  if (useArrivalShown.getState().shown !== shown) useArrivalShown.setState({ shown })
}
