import { create } from 'zustand'

// THE MAP HAS PAINTED (2026-12-14, the UI audit: "the arrival card opened over an unloaded black map"). The map screen
// (features/map/MapScreen.tsx) says here whether its chart is up and its loading meter done; the arrival card (ArrivalCard.tsx) waits
// to draw while she stands on the map and it is not. One writer (the map), one reader (the arrival card). It reads true wherever the
// map is not on the glass, so no other screen ever waits on it.

export const useMapReady = create<{ ready: boolean }>(() => ({ ready: true }))

/** The map screen's one write. */
export function setMapReady(ready: boolean): void {
  if (useMapReady.getState().ready !== ready) useMapReady.setState({ ready })
}
