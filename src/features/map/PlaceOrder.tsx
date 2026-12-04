import { useEffect, type ReactNode } from 'react'
import { orderFigures } from './orderFigures'
import type { OrderCourse } from './orderCourse'
import { useNavigate } from 'react-router-dom'
import { Button, Icon, PortScene, seaName, skylineOf, type PortBerth } from '../../components/ui'
import { FleetTile } from './FleetTile'
import { useShellState } from '../../app/shellState'
import { gameHourAt } from '../../lib/format'
import { whereabouts } from '../../domain/fleet'
import { useCommandDraft } from '../../domain/order'
import { GoToLink } from '../../chart'
import { useArmadas } from '../../live/armadas'
import { PortFlag } from '../../live/PortFlag'
import { useWorld } from '../../live/worldStore'
import { useLocale, useT } from '../../lib/i18n'
import { OrderDetail, OrderFigures } from './OrderDetail'
import { SendArmadaRow } from './SendArmadaRow'
import { canGo, type SailDest } from './sendRules'
import { useSendFleet } from './useSendFleet'

// THE ORDER (2026-12-03, docs/design/renewal-2026-12-03/b-port.md, Map): the harbour, the fleet, distance, time, cost, Send.
// It is part of the page, never a sheet over the chart: under the chart on a phone, beside it on a desktop (MapScreen.tsx `ORDER_AREA`).
// Pressing a harbour only changes what it names. The fleet in hand is chosen on arrival (the one app-wide draft, else the first
// that can go), her passage is checked at once, and the one brass Send stands at the foot, always in the same place.
//
//     [flag] Seville  Castile                               [HQ here]
//     [Gaivota ×1] [Andorinha ×2] [Cegonha ×1]      (her fleets: FleetPicture marks; a press picks)
//     Distance 248 mi   Time 6m   Cost 8
//     (what her passage needs said: the stops, a refusal and its fixes, insurance, raid order)
//     [               Send Gaivota               ]
//
// THE RULES ARE useSendFleet.ts's (one composer, one judge `cmd.preview`, one issue path): this file is the markup of a decision
// made there.

export function PlaceOrder({
  dest,
  sea = null,
  line,
  harbour,
  unseen = false,
  onCourse,
}: {
  dest: SailDest
  /** The sea this place is in, named on the head's line while the Map's Seas layer is on; null otherwise. */
  sea?: { name: string } | null
  /** The one line under the name: her flag, the merchants, yours here; `Open sea`. */
  line: ReactNode
  /** The harbour's ships, in port and incoming (CityHarbour), built by the Map, which holds the harbour's read. */
  harbour: ReactNode
  /** 0526: a city she knows but does not have in sight: its name and the sending, and nothing about it. */
  unseen?: boolean
  /** The course of the fleet in hand, as the server judged it ([lat, lon] legs), for the chart to draw; null while unknown. */
  onCourse: (course: OrderCourse | null) => void
}) {
  const t = useT()
  const locale = useLocale()
  const navigate = useNavigate()
  const flow = useSendFleet(dest, true)
  // 0367: an armada is sent as ONE row (SendArmadaRow); a fleet of an armada sails on the armada's order only.
  const armadas = useArmadas()
  const inArmada = new Set(armadas.armadas.flatMap((a) => a.fleets))
  const fleets = inArmada.size === 0 ? flow.fleets : flow.fleets.filter((f) => !inArmada.has(f.id))
  const draftId = useCommandDraft((s) => s.fleetId)
  const portByCode = useWorld((s) => s.portByCode)
  const culture = useWorld((s) => (dest.kind === 'port' ? s.portByCode[dest.code]?.culture : undefined))
  const lon = useWorld((s) => (dest.kind === 'port' ? (s.portByCode[dest.code]?.lon ?? 0) : 0))
  const { nowMs } = useShellState()
  const roadsNm = useWorld((s) => (dest.kind === 'port' ? (s.portByCode[dest.code]?.roadstead.nm ?? 0) : 0))
  // her fleets lying at this harbour, at its berths on the picture (at most three: the jetty's room)
  const here: PortBerth[] = fleets
    .filter((f) => flow.standingOf(f) === 'lies')
    .slice(0, 3)
    .map((f) => ({ id: f.id, name: f.name, ships: f.ships, state: 'idle' }))
  const goers = fleets.filter((f) => canGo(flow.standingOf(f)))
  const pickedId = flow.picked ?? (goers.find((f) => f.id === draftId) ?? goers[0])?.id ?? null
  const picked = fleets.find((f) => f.id === pickedId) ?? null
  const sendable = picked !== null && canGo(flow.standingOf(picked)) && flow.act?.state !== 'sent'
  const busy = picked !== null && flow.act?.state === 'busy' && flow.act.fleetId === picked.id
  const sent = picked !== null && flow.act?.state === 'sent' && flow.act.fleetId === picked.id
  // HER COURSE ON THE CHART, where the order is chosen (the owner's law 4): the one the dry run judged.
  const course = picked !== null && canGo(flow.standingOf(picked)) ? flow.courseOf(picked) : null
  const figures = picked !== null ? orderFigures(picked, flow) : null
  const nm = figures?.nm ?? null
  const days = figures?.days ?? null
  useEffect(() => {
    onCourse(course ? { legs: course, nm, days } : null)
  }, [course, nm, days, onCourse])
  useEffect(() => () => onCourse(null), [onCourse])

  return (
    <section className="flex h-full min-h-0 flex-col" aria-label={flow.destName} data-testid="map-detail-tray" data-unseen={unseen || undefined}>
      {/* THE HARBOUR'S PICTURE on a desktop's column (the mock): its regional skyline, the quay and the water, the sky of the GAME's hour
          there, her fleets that lie here at their berths; the harbour's flag and name stand ON it. On a phone the head stands alone. */}
      <div className="relative mb-2 shrink-0 lg:mx-4 lg:mt-3">
        {dest.kind === 'port' && !unseen && (
          <div className="pointer-events-none absolute inset-0 hidden overflow-hidden rounded-tile border border-plate-edge lg:block" data-testid="map-harbour-skyline-band">
            <PortScene
              kind={skylineOf(culture)}
              hour={gameHourAt(nowMs, lon)}
              label={flow.destName}
              doors={[]}
              berths={here}
              wide
              className="absolute bottom-0 left-1/2 w-[520px]! max-w-none -translate-x-1/2"
              data-testid="map-harbour-skyline"
            />
            <span className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-night-deep/75 to-transparent" aria-hidden />
          </div>
        )}
        <header className={`relative flex shrink-0 items-center gap-2 px-4 pt-3 pb-2 ${dest.kind === 'port' && !unseen ? 'lg:h-[150px] lg:items-start lg:px-3' : ''}`}>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2" data-testid="map-place-name">
              {dest.kind === 'port' && !unseen && <PortFlag code={dest.code} size="title" />}
              <span className="font-name text-t-title font-bold text-ink [text-shadow:0_1px_3px_rgba(0,0,0,0.7)]">
                <GoToLink to={dest.kind === 'port' ? { kind: 'port', code: dest.code } : { kind: 'point', at: dest.at }}>{flow.destName}</GoToLink>
              </span>
            </div>
            <div className="text-t-caption text-ink-muted lg:text-ink [text-shadow:0_1px_2px_rgba(0,0,0,0.6)]">
              {sea ? (
                <span data-testid="map-place-sea">
                  {line} · {seaName(locale, { zoneName: sea.name })}
                </span>
              ) : (
                line
              )}
            </div>
          </div>
        </header>
      </div>

      <div className="bv-scroll min-h-0 flex-1 overflow-y-auto px-4">
        {/* HER FLEETS, each her picture; the one in hand lit. A fleet already here or bound here is shown, not pressable. */}
        <div className="grid grid-cols-3 gap-2 pb-2" data-testid="map-send-fleets" role="radiogroup" aria-label={t('map.yourFleets')}>
          {fleets.length === 0 && <span className="text-t-label text-ink-muted" data-testid="map-send-none">{t('map.noFleets')}</span>}
          {fleets.map((f) => {
            const standing = flow.standingOf(f)
            const go = canGo(standing) && !(flow.act?.state === 'sent' && flow.act.fleetId === f.id)
            // where she lies outranks the press that sent her: once she has arrived she is Here, not Under way
            const note = standing === 'lies' ? t('map.dockedHere') : flow.act?.state === 'sent' && flow.act.fleetId === f.id ? t('map.underWay') : standing === 'bound' ? t('map.alreadyHeading') : null
            const checking = go && flow.verdicts[f.id] === undefined && f.voyage == null
            const where = whereabouts(f)
            const place = where.kind === 'sailing' ? t('ui.stateSea') : where.kind === 'docked' ? (portByCode[where.port]?.name ?? t('ui.stateIdle')) : t('ui.stateIdle')
            return (
              <div
                key={f.id}
                className="min-w-0"
                data-testid={go ? 'map-send-row-head' : 'map-send-row-still'}
                data-fleet={f.id}
                data-picked={f.id === pickedId || undefined}
              >
                <FleetTile name={f.name} ships={f.ships} line={note ?? place} on={f.id === pickedId} onPress={go ? () => flow.pick(f) : undefined} data-testid="map-send-tile" />
                {checking && <span className="sr-only" data-testid="map-send-checking" />}
              </div>
            )
          })}
        </div>
        {dest.kind === 'port' && armadas.armadas.map((a) => <SendArmadaRow key={a.id} armada={a} dest={dest} open />)}
        {fleets.length > 0 && goers.length === 0 && flow.act?.state !== 'sent' && (
          <p className="pb-1 text-t-label text-ink-muted" data-testid="map-send-nowhere">
            {t('map.nowhere')}
          </p>
        )}
        <OrderFigures fleet={picked} flow={flow} roadsNm={roadsNm > 0 ? roadsNm : null} />
        {picked && <OrderDetail fleet={picked} flow={flow} />}
        {harbour}
      </div>

      {/* THE ONE BRASS BUTTON, always here: dead until the fleet in hand can go. */}
      <footer className="flex shrink-0 gap-2 px-4 pt-2 pb-3 lg:flex-col">
        <Button
          variant="primary"
          size="lg"
          className="min-w-0 flex-1 lg:w-full lg:flex-none"
          disabled={!sendable || (picked !== null && flow.verdicts[picked.id]?.kind === 'refused')}
          busy={busy}
          busyLabel={t('map.sending')}
          onClick={() => picked && flow.send(picked)}
          data-testid="map-send-ratio-send"
          data-sent={sent || undefined}
        >
          <Icon name="ship" size={20} />
          {picked ? t('map.sendLine', { name: picked.name, insured: flow.insureOf(picked) ? t('map.insuredTag') : '' }) : t('map.send')}
        </Button>
        {/* THE SECOND CHOICE under the one brass button (the mock): HQ at this harbour, an outline */}
        {dest.kind === 'port' && !unseen && (
          <Button variant="secondary" size="lg" className="shrink-0 lg:w-full" onClick={() => navigate(`/city?port=${dest.code}`)} data-testid="map-hq-here">
            {t('map.hqHere')}
          </Button>
        )}
      </footer>
    </section>
  )
}
