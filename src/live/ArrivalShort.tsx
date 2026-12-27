import { formatInt } from '../lib/format'
import { str } from '../lib/json'
import { translateMaybe, useLocale, useT } from '../lib/i18n'
import { PLAN_SAID_KINDS, planSaid } from './planSaid'
import { goodWordOf, useWorld } from './worldStore'

// THE ARRIVAL CARD'S LINES FOR WHAT HER PLAN DID NOT DO THERE (0603): a planned buy that took fewer ("Bought 118 of 140 Wine · day
// limit") or none, a planned sale the quay refused, a route a refusal stopped. The server's own events of that fleet at that harbour,
// written since she arrived (live/planSaid.ts, the one reading); nothing is worked out here. No such event: nothing is drawn.

export function ArrivalShort({ arrivals }: { arrivals: readonly { id: string; fleet: string | null; to: string | null }[] }) {
  const t = useT()
  const locale = useLocale()
  const events = useWorld((s) => s.events)
  const reason = (code: string | null, sentence: string | null) =>
    (code ? (translateMaybe(locale, 'codes', code) ?? translateMaybe('en', 'codes', code)) : null) ?? sentence ?? ''
  const lines = arrivals.flatMap((a) => {
    const landed = events.find((e) => e.id === a.id)
    if (!landed || a.fleet === null || a.to === null) return []
    const since = Date.parse(landed.at)
    return events
      .filter((e) => PLAN_SAID_KINDS.includes(e.kind) && str(e.payload, 'fleet') === a.fleet && str(e.payload, 'port') === a.to && Date.parse(e.at) >= since)
      .flatMap((e) => {
        const line = planSaid(e, t, goodWordOf, reason, formatInt)
        return line === null ? [] : [{ id: e.id, kind: e.kind, line }]
      })
      .reverse()
  })
  return (
    <>
      {lines.map((l) => (
        <p key={l.id} className="mt-1 break-words text-t-body text-warning" data-testid="arrival-short" data-kind={l.kind}>
          {l.line}
        </p>
      ))}
    </>
  )
}
