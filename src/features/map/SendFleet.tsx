import type { ReactNode } from 'react'
import { Button, Tray, TrayTitle, seaName } from '../../components/ui'
import { PortFlag } from '../../live/PortFlag'
import { CHART_CHROME, GoToLink } from '../../chart'
import { destName, type SailDest } from './sendRules'
import { openSend } from '../../live/openSend'
import { useLocale, useT } from '../../lib/i18n'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE CITY STRIP — a tapped city: its name and flag, one line, and Send (UX plan 2026-12-15, slice B3).
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
//     Lisbon                                              [Send]  ✕
//     Portugal · 2 fleets here
//
// It was a sheet that covered the whole map on a phone. It is a short strip over it now, so the map stays in sight; Send opens the one
// Send tray (src/app/RouteSheet.tsx) with this city as its first stop. A double tap on land or in a closed square stands here too, with
// its reason and nothing to send; on open sea it opens the Send by itself (MapScreen.tsx).
//
// `CHART_CHROME` for the two reasons every piece of chrome on this chart carries it: a press here never pans, and the label planner
// keeps a harbour's name from under it.
export function SendFleet({
  dest,
  sea = null,
  line,
  harbour,
  unseen = false,
  sendable = true,
  onClose,
}: {
  dest: SailDest
  /** The sea this place is in, named on the title's line while the Map's Seas filter is on; null otherwise. */
  sea?: { name: string } | null
  /** The one line under the name — its flag, whose ships lie there; or why nothing can be sent. */
  line: ReactNode
  /** The ships in port and incoming (CityHarbour), while the launch list shows other companies' ships; null: none. */
  harbour: ReactNode
  /** 0526 — a city she knows but does not have in sight (src/chart/fog.ts): its name and the sending, and nothing about it. */
  unseen?: boolean
  /** False for a double press on land or in a closed square. */
  sendable?: boolean
  onClose: () => void
}) {
  const t = useT()
  const locale = useLocale()
  return (
    <Tray
      mode="strip"
      detent="peek"
      onDetentChange={(next) => next === 'closed' && onClose()}
      title={
        <TrayTitle
          name={
            // 2026-10-18 (the owner): the flag of the nation that holds the city, beside its name.
            <span className="inline-flex max-w-full items-center gap-1.5">
              {dest.kind === 'port' && !unseen && <PortFlag code={dest.code} size="title" />}
              <GoToLink to={dest.kind === 'port' ? { kind: 'port', code: dest.code } : { kind: 'point', at: dest.at }}>{destName(dest)}</GoToLink>
            </span>
          }
          line={
            sea ? (
              <span data-testid="map-place-sea">
                {line} · {seaName(locale, { zoneName: sea.name })}
              </span>
            ) : (
              line
            )
          }
          testId="map-place-name"
          trailing={
            sendable && (
              <Button variant="primary" size="sm" onClick={() => openSend(dest.kind === 'port' ? { port: dest.code } : { at: dest.at })} data-testid="map-send-fleet">
                {t('map.sendTitle')}
              </Button>
            )
          }
        />
      }
      data-testid="map-detail-tray"
      data-unseen={unseen || undefined}
      {...CHART_CHROME}
    >
      {harbour && <div className="max-h-[30dvh]">{harbour}</div>}
    </Tray>
  )
}
