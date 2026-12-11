import { useCallback, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { SmallChart, useGoTo, type PathStop } from '../chart'
import { Button, DetailPage, KEEP_WORDS_CLASS, Note, SHEET_COLUMN_CLASS } from '../components/ui'
import { formatVoyageDays } from '../lib/format'
import { useT } from '../lib/i18n'
import { LegLines, type LegLine } from '../live/LegLines'
import { useCompanyFog } from '../live/useChartFog'
import { useMapSquares } from '../live/useMapSquares'
import { useHqPorts } from '../live/useHqPorts'
import { portNameOf, useWorld } from '../live/worldStore'
import { shutWord } from '../features/map/routeWords'
import { useRouteSeed, useRouteSheet } from '../features/map/routeSeed'
import { useRouteBuilder } from '../features/map/useRouteBuilder'
import { SendBody } from './SendBody'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE ROUTE SHEET — a planned trip shown on a map WHERE IT WAS CHOSEN, never on another tab (owner, 2026-12-01: *"when assigning
// things, or doing something, i want to choose, then show on map the route. not go to a different tab"*).
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// A press that plans a trip asks `useRouteSheet.show(fleet, stops)` (features/map/routeSeed.ts); this sheet opens over the screen
// she is on (a layer: back, Escape and the close arrow put her back where she was). NOTHING IS WORKED OUT HERE: it is the Map's
// route mode in a sheet — the same `useRouteBuilder` seeded with the same stops, so the courses are the one course author's, each leg
// is judged by the server (`world.route_legs`), and Sail is the Map's Final (cmd.issue_lines, all or none). The map is `SmallChart`,
// the chart every tab draws with: her fleet, the trip's courses dashed, "Now" and each stop numbered. "Edit on map" is the one way
// on to the Map tab, the same stops handed to its route builder, for a trip she wants to change stop by stop.

//
// IT IS THE ONE SEND (owner row 406, Leg 4; docs/design/ux-convenience-2026-12-07/PLAN.md "Send sheet"). A press that names one place
// (a city's "Sail here", the Map's Send fleet) or only a fleet (the Fleets tab's Send) asks `useRouteSheet.open`, and the same sheet
// opens in its Send form (./SendBody.tsx): fleet, city, the route, time, cost, supplies, hold, danger, what she lacks with its press,
// and Sail / Sail & sell / Repeat. The Fleets tab's own send fold and the Map panel's own send list are deleted for it. A trip of
// several stops handed in whole keeps the form below.

export function RouteSheet() {
  const trip = useRouteSheet((s) => s.trip)
  const send = useRouteSheet((s) => s.send)
  const close = useRouteSheet((s) => s.close)
  const t = useT()
  if (send)
    return (
      <DetailPage key={`send${send.n}`} title={t('map.sendTitle')} onClose={close} data-testid="route-sheet">
        <div className={SHEET_COLUMN_CLASS} data-testid="send-sheet">
          <SendBody fleetId={send.fleetId} port={send.port} at={send.at} onClose={close} />
        </div>
      </DetailPage>
    )
  if (!trip) return null
  // a new trip is a new sheet, seeded afresh
  return <RouteSheetBody key={`${trip.fleetId}>${trip.stops.join(' ')}`} fleetId={trip.fleetId} stops={trip.stops} onClose={close} />
}

function RouteSheetBody({ fleetId, stops, onClose }: { fleetId: string; stops: readonly string[]; onClose: () => void }) {
  const t = useT()
  const navigate = useNavigate()
  const fleet = useWorld((s) => s.fleets.find((f) => f.id === fleetId) ?? null)
  const ports = useWorld((s) => s.snapshot?.ports)
  const portByCode = useWorld((s) => s.portByCode)
  const stopMax = useWorld((s) => s.routes?.stop_max ?? null)
  const hqPorts = useHqPorts()
  const fog = useCompanyFog()
  const { squares } = useMapSquares()
  const route = useRouteBuilder(fleet)
  const { seed } = route
  // the stops are kept once the stop cap is read (the builder cuts a seed at the cap, as the Map's does)
  const seeded = route.kept.length > 0
  const ready = fleet !== null && stopMax !== null
  useEffect(() => {
    if (!seeded && ready) seed(fleetId, stops)
    // `seed` is a new function each render; the seed is asked once, when the sheet can take it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seeded, ready, fleetId, stops])

  const name = useCallback((code: string) => portNameOf(portByCode, code), [portByCode])
  const fleets = useMemo(() => (fleet ? [fleet] : []), [fleet])
  const courses = useMemo(() => route.legs.map((l) => l.path.map(([lat, lon]) => ({ lat, lon }))), [route.legs])
  const nowWord = t('desk.now')
  const marks = useMemo<PathStop[]>(() => {
    const out: PathStop[] = []
    const first = route.legs[0]?.path[0]
    if (first) out.push({ at: { lat: first[0], lon: first[1] }, n: 0, days: null, label: nowWord })
    route.legs.forEach((leg, i) => {
      const end = leg.path[leg.path.length - 1]
      if (end) out.push({ at: { lat: end[0], lon: end[1] }, n: i + 1, days: null })
    })
    return out
  }, [route.legs, nowWord])
  const onlyKey = [route.start, ...stops].filter((c, i, all): c is string => !!c && all.indexOf(c) === i).join(' ')
  const only = useMemo(() => onlyKey.split(' ').filter(Boolean), [onlyKey])

  const lines: LegLine[] = route.legs.map((leg, i) => {
    const s = route.served?.[i] ?? null
    return {
      from: leg.from ?? (i === 0 ? route.start : null),
      to: leg.to,
      days: s?.days != null ? formatVoyageDays(s.days) : null,
      tag: s?.shut ? shutWord(t, s) : null,
    }
  })
  const lost = seeded && route.legs.length < route.kept.length
  const sail = async () => {
    if (await route.final()) onClose()
  }
  // the whole Map, for a trip she wants to change stop by stop: the same stops handed to its route builder
  const toMap = () => {
    useRouteSeed.getState().plan(fleetId, stops)
    onClose()
    const { openMap } = useGoTo.getState()
    if (openMap) openMap()
    else navigate('/map')
  }

  return (
    <DetailPage title={t('map.sendTitle')} word={fleet?.name} onClose={onClose} data-testid="route-sheet">
      <div
        className={SHEET_COLUMN_CLASS}
        data-testid="route-sheet-body"
        data-kept={route.kept.length}
        data-judged={route.served !== null || undefined}
        data-blocked={route.blocked || undefined}
      >
        {!fleet || !ports ? (
          <Note tone="neutral">{t('hq.noFleet')}</Note>
        ) : (
          <>
            <div data-testid="route-sheet-map" data-legs={courses.length} data-cities={onlyKey}>
              <SmallChart
                ports={ports}
                hqs={hqPorts}
                fleets={fleets}
                considering={stops}
                highlight={null}
                only={only}
                legs={courses}
                stops={marks}
                fog={fog}
                squares={squares}
                ariaLabel={t('map.routeTitle')}
                className="h-64 w-full sm:h-80 lg:h-96"
              />
            </div>
            {route.refusal && (
              <p className={`${KEEP_WORDS_CLASS} text-t-body text-warning`} role="status" data-testid="route-sheet-refusal">
                {route.refusal}
              </p>
            )}
            {lines.length > 0 && <LegLines legs={lines} name={name} testId="route-sheet-legs" itemTestId="route-sheet-leg" className="flex flex-col" />}
            {lost && <Note tone="danger">{t('map.routeNoWater')}</Note>}
            <div className="flex gap-2 *:flex-1">
              <Button
                variant="primary"
                onClick={() => void sail()}
                disabled={route.kept.length === 0 || route.blocked || route.served === null}
                busy={route.sending}
                data-testid="route-sheet-sail"
                data-confirm=""
              >
                {t('map.routeSail')}
              </Button>
              <Button onClick={toMap} data-testid="route-sheet-map-open">
                {t('map.routeOnMap')}
              </Button>
            </div>
          </>
        )}
      </div>
    </DetailPage>
  )
}
