import { useBackLayer } from './useBackLayer'

/** A TRAY STANDING OVER A POP-UP PAGE IS THE LAYER OPENED LAST (useBackLayer.ts; the ship sheet over a fleet's page is the first of
 *  these, live/FleetShipSheet.tsx): mounted beside such a tray, Escape and the browser's back close the tray first and the page under
 *  it second. Without it Escape closed the page and took the tray with it. Draws nothing. */
export function BackLayer({ onClose }: { onClose: () => void }) {
  useBackLayer(onClose)
  return null
}
