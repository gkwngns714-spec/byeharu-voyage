import { useEffect, useState } from 'react'
import { Button, Note } from '../components/ui'
import { fleetCargoByCode, RUNS_DONE, whereabouts } from '../domain/fleet'
import { fillsHold, routeOfFleet } from '../domain/route'
import { formatInt, formatPriceFigure } from '../lib/format'
import { seaWallOf, type Refusal } from '../lib/rpc'
import { properName, useT } from '../lib/i18n'
import { tripRoute, type RouteStopDraft } from './standingRouteDraft'
import { saveAndStartRoute } from './startRoute'
import { tripJob, tripJobParams, type TripJob } from './tripJob'
import { litAway, setFleetJob, useAwayReport, useJobEdits } from './useAwayReport'
import { usePress } from './usePress'
import { portNameOf, servedGoods, useWorld } from './worldStore'

// REPEAT, on the arrival card. She has just sailed a trip and sold at a profit: one press and her fleet goes on with that trip by herself.
//
// AS A STANDING JOB (owner row 402, Leg 1; docs/design/gameplay-2026-12-07/systems-audit.md change 3; the owner's law, row 112: "run them
// continuously. you will earn gold afk"). Where the standing jobs are lit (world.away_report answers `on`), the press is "Repeat": the trip
// becomes her fleet's fixed job (tripJob.ts: the good, where she bought, where she sold, and buy under / sell over from the trip's own
// prices) through THE one door a job is set by (useAwayReport.ts `setFleetJob` -> cmd.set_fleet_job, then 0544's cmd.start_fleet_job, so
// her first run starts on the press). Every rule is the server's and its refusal is printed here in its words. Pressed, the card says in
// plain words that she goes on by herself, the limits the server kept, and where Stop is (her row in HQ).
// It is offered to a fleet with no job of her own: an arrival of a running job is that job's, not a trip to repeat.
// ONE PRESS IS A FEW RUNS (0596): the server stops the job after job_runs_max loaded runs and her row in HQ says "5 runs done".
//
// AS A ROUTE (2026-11-16, the content plan's slice B; docs/design/content-plan-2026-11.md §5.3 no. 2), only where the jobs are dark and
// routes are open: one press makes the trip a route (`tripRoute`: here and the harbour she came from, each selling everything, buying
// what she bought there and sold at the other) and starts it on her, through THE one path a route editor's Start takes
// (startRoute.ts → cmd.standing_route_save, cmd.standing_route_assign).
//
// WHEN IT IS OFFERED, decided ONCE (a beat that brings the new job or route must not take the button away under her finger): one arrival
// on the card, at a harbour, from another harbour, the card's served profit above 0, this fleet (by the name the events carry, one fleet
// of that name) lying at that harbour on no route, and a trip worth repeating (`tripJob` / `tripRoute` not null). The job waits for the
// one read that says whether jobs are lit and whether she has one; the route also asks a free route under the served `max`.
//
// NOTHING BELOW THE PRESS MOVES: the card stands on its bottom edge (ArrivalCard.tsx), and the lines a press may add (a refusal, what was
// set) are drawn ABOVE the button, so the button and the row under it keep their place. After a start the button stays where it was and
// reads Repeating (On route).

interface Offer {
  fleetId: string
  stops: RouteStopDraft[]
}

type Trip = { fleet: string; here: string; there: string }
type Hold = (held: boolean) => void

/** What the card could offer this trip, read once from the store: her fleet, the job the trip is, the route the trip is. */
interface Base {
  fleetId: string
  job: TripJob | null
  route: Offer | null
}

function baseOf(trip: Trip): Base | null {
  const s = useWorld.getState()
  const book = s.routes
  const named = s.fleets.filter((f) => f.name === trip.fleet)
  if (named.length !== 1) return null
  const fleet = named[0]
  const w = whereabouts(fleet)
  if (w.kind !== 'docked' || w.port !== trip.here || (book && routeOfFleet(book, fleet.id) !== null)) return null
  if (!s.portByCode[trip.here] || !s.portByCode[trip.there]) return null
  const job = tripJob(trip, s.events, servedGoods())
  const stops = book?.enabled && book.routes.length < book.max ? tripRoute(trip, s.events, servedGoods()) : null
  const route = stops ? { fleetId: fleet.id, stops } : null
  return job || route ? { fleetId: fleet.id, job, route } : null
}

/** The card's hold: it waits for her while a press is on the wire, a refusal is to be read, or what the press set is. */
function useHold(held: boolean, onHold: Hold) {
  useEffect(() => {
    onHold(held)
  }, [held, onHold])
  // gone with its card: the next card does not inherit a hold
  useEffect(() => () => onHold(false), [onHold])
}

export function ArrivalRepeat({
  trip,
  onHold,
}: {
  /** The arrival: the fleet's NAME (as the events carry it), the harbour she came in at and the one she sailed from. */
  trip: Trip
  /** True while the card must wait for her (a press on the wire, a refusal to read, or what the press set). */
  onHold: Hold
}) {
  const [base] = useState(() => baseOf(trip))
  if (!base) return null
  // a trip that is no job (a price the events do not carry) asks nothing: it is a route or nothing
  if (!base.job) return base.route ? <RouteRepeat offer={base.route} onHold={onHold} /> : null
  return <JobOrRoute trip={trip} fleetId={base.fleetId} job={base.job} route={base.route} onHold={onHold} />
}

// 0596: a job that has made the runs one press gives it (world_config job_runs_max) is stopped on RUNS_DONE (domain/fleet, the one
// spelling of the code) and waits for her: the trip she then sails is one to repeat, as for a fleet with no job.

/** The one read that says whether the standing jobs are lit and whether she has one; its first answer decides, once. */
function JobOrRoute({ trip, fleetId, job, route, onHold }: { trip: Trip; fleetId: string; job: TripJob; route: Offer | null; onHold: Hold }) {
  const view = useAwayReport().view
  const [as, setAs] = useState<'job' | 'route' | 'none' | null>(null)
  if (as === null && view !== null) {
    const lit = litAway(view)
    setAs(lit ? (lit.jobs.some((j) => j.fleet === fleetId && j.paused !== RUNS_DONE) ? 'none' : 'job') : !view.on && route ? 'route' : 'none')
  }
  if (as === 'job') return <JobRepeat trip={trip} fleetId={fleetId} job={job} onHold={onHold} />
  if (as === 'route' && route) return <RouteRepeat offer={route} onHold={onHold} />
  return null
}

function JobRepeat({ trip, fleetId, job, onHold }: { trip: Trip; fleetId: string; job: TripJob; onHold: Hold }) {
  const t = useT()
  const portByCode = useWorld((s) => s.portByCode)
  const goodByCode = useWorld((s) => s.goodByCode)
  const key = `repeat:${fleetId}`
  const pending = useJobEdits((s) => s.pending === key)
  const refusal = useJobEdits((s) => s.refused[key] ?? null)
  const [started, setStarted] = useState(false)
  // what the server kept (dark, 0516 keeps no limit): her job's own row in the read the press re-asks
  const kept = litAway(useAwayReport().view)?.jobs.find((j) => j.fleet === fleetId && j.kind === 'fixed')?.params ?? null
  useHold(pending || refusal !== null || started, onHold)
  // EVERY RUN BUYS WHAT THIS TRIP BOUGHT (0601). "All" by the tray's own rule (domain/route `fillsHold`): a load that filled all her hold
  // takes of the good is not named, so a bigger ship later still fills. Her hold as she lies now: her free room and what she carries
  const fleet = useWorld((s) => s.fleets.find((f) => f.id === fleetId) ?? null)
  const bulk = (g: string) => goodByCode[g]?.bulk ?? 1
  const room = fleet === null ? Infinity : Math.floor((fleet.free_hold + Object.entries(fleetCargoByCode(fleet)).reduce((n, [g, u]) => n + u * bulk(g), 0)) / bulk(job.good) + 1e-6)
  const whole = job.units === null || fillsHold(job.units, room)
  const start = async () => {
    if (await setFleetJob(fleetId, 'fixed', tripJobParams(job, whole), key)) setStarted(true)
  }
  const goodName = properName('good', job.good, goodByCode[job.good]?.name ?? job.good)
  return (
    <div className="mt-3" data-testid="arrival-repeat" data-as="job" data-good={job.good} data-buy={job.buy} data-sell={job.sell} data-limit={job.limit} data-units={whole ? 'all' : (job.units ?? undefined)}>
      {refusal && !started && (
        <Note tone="danger" code={refusal.code} figures={refusal.figures} sea={seaWallOf(refusal)} className="mb-2" data-testid="arrival-repeat-refusal">
          {refusal.sentence}
        </Note>
      )}
      {started ? (
        <p className="mb-2 text-t-caption text-ink-muted" data-testid="arrival-repeat-set" data-under={kept?.under} data-over={kept?.over} data-units={kept === null ? undefined : typeof kept.units === 'number' ? kept.units : 'all'}>
          {t('feed.repeatOn', { fleet: trip.fleet })}
          {typeof kept?.under === 'number' && typeof kept.over === 'number' ? ` ${t('feed.repeatLimits', { under: formatPriceFigure(kept.under), over: formatPriceFigure(kept.over) })}` : ''}
          {` ${t('feed.repeatStop')}`}
        </p>
      ) : (
        <p className="mb-2 text-t-caption text-ink-muted" data-testid="arrival-repeat-trip">
          {t('feed.repeatTrip', { good: whole ? t('week.loadFullOf', { good: goodName }) : t('week.loadUnits', { n: formatInt(job.units ?? 0), good: goodName }), buy: portNameOf(portByCode, job.buy), sell: portNameOf(portByCode, job.sell) })}
        </p>
      )}
      {/* `tonal`: the card is surface-2, and so is a `secondary` button, which read as a bare word on it */}
      <Button variant="tonal" size="sm" className="w-full" busy={pending} disabled={started} data-testid="arrival-repeat-press" data-started={started ? 'true' : 'false'} onClick={() => void start()}>
        {started ? t('feed.repeating') : t('feed.repeat')}
      </Button>
    </div>
  )
}

function RouteRepeat({ offer, onHold }: { offer: Offer; onHold: Hold }) {
  const t = useT()
  const portByCode = useWorld((s) => s.portByCode)
  const press = usePress()
  const [savedId, setSavedId] = useState<string | null>(null)
  const [started, setStarted] = useState(false)
  const [refusal, setRefusal] = useState<Refusal | null>(null)
  const [noCourse, setNoCourse] = useState<string | null>(null)
  useHold(press.pending || refusal !== null || noCourse !== null, onHold)

  const start = async () => {
    setRefusal(null)
    setNoCourse(null)
    const done = await saveAndStartRoute(offer.stops, offer.fleetId, savedId)
    if (done.id) setSavedId(done.id)
    if (done.ok) setStarted(true)
    else if ('noCourseFrom' in done) setNoCourse(done.noCourseFrom)
    else setRefusal(done.refusal)
  }
  return (
    <div className="mt-3" data-testid="arrival-repeat" data-as="route">
      {noCourse && (
        <Note tone="danger" className="mb-2">
          {t('command.noCourse', { port: portNameOf(portByCode, noCourse) })}
        </Note>
      )}
      {refusal && (
        <Note tone="danger" code={refusal.code} figures={refusal.figures} sea={seaWallOf(refusal)} className="mb-2" data-testid="arrival-repeat-refusal">
          {refusal.sentence}
        </Note>
      )}
      {/* `tonal`: the card is surface-2, and so is a `secondary` button, which read as a bare word on it */}
      <Button
        variant="tonal"
        size="sm"
        className="w-full"
        busy={press.pending}
        disabled={started}
        data-testid="arrival-repeat-press"
        data-started={started ? 'true' : 'false'}
        onClick={() => void press.run(start)}
      >
        {started ? t('domain.onRoute') : t('feed.makeRoute')}
      </Button>
    </div>
  )
}
