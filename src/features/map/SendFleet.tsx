import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Skyline, skylineOf, Tray, TrayTitle, seaName, type TrayDetent } from '../../components/ui'
import { useWorld } from '../../live/worldStore'
import { PortFlag } from '../../live/PortFlag'
import { CHART_CHROME, GoToLink } from '../../chart'
import { destName, type SailDest } from './sendRules'
import { openSend } from '../../live/openSend'
import { useLocale, useT } from '../../lib/i18n'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE CITY PANEL — a tapped place: its name and flag, who is in port and who is coming, and the map's one act.
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// docs/design/simplify-2026-11-24.md S5: one simple harbour face. The six tabs it used to carry (Info, Town Hall, Market, Port,
// Inn, Giving) repeated HQ's city and are DELETED; to trade, hire or invest there, HQ opens on that city (`HQ here`).
//
//     Lisbon                                [Send fleet] [HQ here]
//     Portugal · 27 merchants · 2 in port
//       In port · Incoming, yours and the merchants' (CityHarbour)
//
// A point of OPEN SEA has no harbour: it is only somewhere to send a fleet.
//
// THE SEND IS THE ONE SEND SHEET (owner row 406, Leg 4; src/app/RouteSheet.tsx, SendBody.tsx). `Send fleet` stands in the title and
// opens it over the chart with this place named: her fleets, the passage's verdict, its time and cost, insurance and the press are
// all there. This panel's own list of fleets with a verdict a row, and its pinned send button, are deleted for it (2026-12-07).
//
// `CHART_CHROME` for the two reasons every piece of chrome on this chart carries it: a press here
// never pans, and the label planner keeps a harbour's name from under it.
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
  /** The one line under the name — `Portugal · 27 merchants · 2 in port`, `Open sea`. */
  line: ReactNode
  /** The harbour's ships — in port and incoming (CityHarbour), built by MapScreen, which holds
   *  the harbour's read. Unused at sea. */
  harbour: ReactNode
  /** 0526 — a city she knows but does not have in sight (src/chart/fog.ts): its name and the sending, and nothing about it. */
  unseen?: boolean
  /** 2026-12-15 — false for a double press on land or in a closed square: the line says why, and there is nothing to send. */
  sendable?: boolean
  onClose: () => void
}) {
  const t = useT()
  const locale = useLocale()
  const [detent, setDetent] = useState<TrayDetent>('peek')
  const navigate = useNavigate()
  const culture = useWorld((s) => (dest.kind === 'port' ? s.portByCode[dest.code]?.culture : undefined))
  // THE ONE SEND, this place named (a harbour's code, or the point of open water)
  const send = () => openSend(dest.kind === 'port' ? { port: dest.code } : { at: dest.at })

  return (
    <Tray
      mode="side"
      detent={detent}
      onDetentChange={(next) => (next === 'closed' ? onClose() : setDetent(next))}
      title={
        <TrayTitle
          name={
            // 2026-10-18 (the owner): the flag of the nation that holds the city, beside its name.
            <span className="inline-flex max-w-full items-center gap-1.5">
              {dest.kind === 'port' && !unseen && <PortFlag code={dest.code} size="title" />}
              <GoToLink to={dest.kind === 'port' ? { kind: 'port', code: dest.code } : { kind: 'point', at: dest.at }}>
                {destName(dest)}
              </GoToLink>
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
            <span className="flex shrink-0 items-center gap-1.5">
              {sendable && (
                <Button variant="primary" size="sm" onClick={send} data-testid="map-send-fleet">
                  {t('map.sendFleet')}
                </Button>
              )}
              {dest.kind === 'port' && !unseen && (
                <Button variant="secondary" size="sm" onClick={() => navigate(`/city?port=${dest.code}`)} data-testid="map-hq-here">
                  {t('map.hqHere')}
                </Button>
              )}
            </span>
          }
        />
      }
      data-testid="map-detail-tray"
      data-unseen={unseen || undefined}
      {...CHART_CHROME}
    >
      {dest.kind === 'port' && (
        <>
          {/* THE HARBOUR'S PICTURE (2026-11-23, the visual overhaul's slice 4, principle 7): its regional skyline at dusk, above
              the lists, from the served culture (components/ui/Skyline.tsx `skylineOf`, the one table). Decoration; the head
              above says where. */}
          {!unseen && (
            <div className="mb-2 overflow-hidden rounded-tile border border-edge" data-testid="map-harbour-skyline-band">
              <Skyline kind={skylineOf(culture)} height={64} data-testid="map-harbour-skyline" />
            </div>
          )}
          {harbour}
        </>
      )}
    </Tray>
  )
}
