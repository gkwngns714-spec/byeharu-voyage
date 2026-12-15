import { useBackLayer } from '../components/ui'
import type { SendRoute } from '../features/map/useSendRoute'
import { SendBody, SendEmpty } from './SendBody'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE SEND TRAY (UX plan 2026-12-15 §3, slice B3): THE ONE PLACE A FLEET GETS A ROUTE.
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// It stands over the live Map, at the foot on a phone and at the side on a wide glass, and the Map stays in sight: a tap on a city adds it
// as a stop, a double tap on open sea ends the route there. Every door (HQ, Fleets, a city's strip, the sea) calls `openSend`
// (src/live/openSend.ts) and says "Send". The Map (features/map/useSendRoute.ts) holds the route and the chart draws it; ./SendBody.tsx
// is what stands in the tray. Back, Escape and the ✕ close it and send nothing.

export function RouteSheet({ send }: { send: SendRoute }) {
  // a new asking is a new tray: what she chose at the last one's stops goes with it
  return send.ask ? <SendLayer key={send.ask.n} send={send} /> : null
}

function SendLayer({ send }: { send: SendRoute }) {
  const close = useBackLayer(send.close)
  // another fleet, her own hold: the choices at the stops start over with it
  return send.fleet ? (
    <SendBody key={send.fleet.id} fleet={send.fleet} route={send.route} onPick={send.pick} onClose={close} />
  ) : (
    <SendEmpty onClose={close} />
  )
}
