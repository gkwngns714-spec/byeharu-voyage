import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { GoToLink, PlaceLine, SmallChart, portFogState, type PathStop } from '../chart'
import { Bar, Button, dangerBandLabel, ChoiceRows, Field, Figure, Icon, KEEP_WORDS_CLASS, Note, Row, SheetSection, Skeleton, type ChoiceOption } from '../components/ui'
import { fleetCargo, fleetHoldTotal, fleetHoldUsed, whereabouts, whereParts } from '../domain/fleet'
import { sailEstimate, verbWord } from '../domain/order'
import { fleetNow, pointToken } from '../domain/passage'
import { SendArmadaRow } from '../features/map/SendArmadaRow'
import { SeaPointEntry } from '../features/map/SeaPointEntry'
import { SendInsurance } from '../features/map/SendInsurance'
import { canGo, type Fix, type SailDest, type Standing } from '../features/map/sendRules'
import { useSendFleet } from '../features/map/useSendFleet'
import { formatDucats, formatDucatsDelta, formatOfTotal, formatPriceDelta, formatRealShort, formatTripTime, voyageDaysToRealMs } from '../lib/format'
import { haversineNm, type LatLon } from '../lib/geo'
import { useT } from '../lib/i18n'
import { properName } from '../lib/i18n/names'
import { seaWallOf, worldCourseRisk, type FleetJobParams, type FleetView, type HqRisk, type ReadyLine, type Refusal, type WorkerAction } from '../lib/rpc'
import { useArmadas } from '../live/armadas'
import { MakeReady } from '../live/MakeReady'
import { PortFlag } from '../live/PortFlag'
import { RaidOrder } from '../live/RaidOrder'
import { SeaOrders } from '../live/SeaOrders'
import { litAway, setFleetJob, useAwayReport, useJobEdits } from '../live/useAwayReport'
import { useCompanyFog } from '../live/useChartFog'
import { useMapSquares } from '../live/useMapSquares'
import { useHqPorts } from '../live/useHqPorts'
import { useServedRead } from '../live/useServedRead'
import { litActions, useActionsRead } from '../live/useWorkers'
import { portNameOf, useWorld } from '../live/worldStore'
import { useCommandDraft } from '../domain/order'
import { hqHref } from './hqPlace'
import { shown as partShown } from './launchList'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE ONE SEND — a fleet, a city, the route on a small map, what it takes, what she lacks, and the press
// (owner row 406, Leg 4; docs/design/ux-convenience-2026-12-07/PLAN.md "One Send, Make ready").
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// The game sent a fleet three ways: the Map's city panel listed her fleets with a verdict a row, the Fleets tab unfolded a list of
// runs under her card, HQ's Assign set a job; only the Map took a city. This is the one sheet for the first two (Assign stays HQ's:
// the plan folds routes and jobs later, as its own decision). It opens from a city's name ("Sail here"), a fleet's row and the Map,
// over the screen she is on (app/RouteSheet.tsx), and it says, before she sails:
//
//     Fleet      her fleets, the one in hand picked; a fleet that cannot go says why on her row
//     To         the city (or the point of open water); with none named, she chooses one here
//     the route  on the chart every tab draws with
//     Time       the one time text (lib/format `formatTripTime`)       Cost     supplies, wages, dock fee, total
//     Supplies   the days she carries of the days the trip sails        Hold     used of room
//     Danger     the waters' level, or the pirate with a bounty on it
//     what she lacks, each with its one press: the server's refusal and its fixes, and Make ready (crew, supplies, repair: one bill)
//     Sail · Sail & sell · Repeat
//
// NOTHING IS WORKED OUT HERE. The passage is judged by the server's dry run of the real SAIL and the one passage planner
// (features/map/useSendFleet.ts: the flow the Map's panel had, unchanged: one composer, one judge, one issue path); time and cost are
// world.trip_cost's; danger is world.course_risk (0566, HQ's own public.hq_course_risk); her days of stores are the served
// `endurance_days`; Make ready is cmd.make_ready's dry run (live/MakeReady.tsx). Sail & sell queues the same SAILs and one
// `SELL <good> ALL` a good aboard through the one plan path. Repeat sets the served fixed job to this city (world.actions, the read
// HQ's Assign asks; cmd.set_fleet_job, the arrival card's Repeat).
// A press only selects: the facts stand in a box of one height while the server is asked, and nothing here sails by itself.

/** At most this many runs and cities are listed before she types a name. */
const LISTED = 6

export function SendBody({ fleetId, port, at, onClose }: { fleetId: string | null; port: string | null; at: { lat: number; lon: number } | null; onClose: () => void }) {
  const portByCode = useWorld((s) => s.portByCode)
  const [chosen, setChosen] = useState<{ port: string; run: string | null } | null>(port ? { port, run: null } : null)
  // 2026-12-15: a point of open sea typed on this sheet (Sea point); one named by the press (`at`, the Map's double press) wins
  const [point, setPoint] = useState<{ lat: number; lon: number } | null>(null)
  const sea = at ?? point
  const dest = useMemo<SailDest | null>(
    () => (sea ? { kind: 'sea', at: sea } : chosen ? { kind: 'port', code: chosen.port, name: portNameOf(portByCode, chosen.port) } : null),
    [sea, chosen, portByCode],
  )
  if (!dest) return <SendCity fleetId={fleetId} onPick={(code, run) => setChosen({ port: code, run })} onPoint={setPoint} />
  return (
    <SendTo
      key={dest.kind === 'port' ? dest.code : `sea ${pointToken(dest.at)}`}
      dest={dest}
      first={fleetId}
      run={chosen?.run ?? null}
      onChange={
        at
          ? undefined
          : () => {
              setChosen(null)
              setPoint(null)
            }
      }
      onClose={onClose}
    />
  )
}

// ── WHERE TO: no city was named by the press (a fleet's Send) ─────────────────────────────────────────────────────────────────────

function SendCity({ fleetId, onPick, onPoint }: { fleetId: string | null; onPick: (port: string, run: string | null) => void; onPoint: (at: LatLon) => void }) {
  const t = useT()
  const navigate = useNavigate()
  const fleets = useWorld((s) => s.fleets)
  const ports = useWorld((s) => s.snapshot?.ports)
  const portByCode = useWorld((s) => s.portByCode)
  const goodByCode = useWorld((s) => s.goodByCode)
  const hand = useCommandDraft((s) => s.fleetId)
  const fleet = fleets.find((f) => f.id === fleetId) ?? fleets.find((f) => f.id === hand) ?? fleets[0] ?? null
  const fog = useCompanyFog()
  const [typed, setTyped] = useState('')
  // HER RUNS, as the server offers them (world.actions, the read HQ's Assign asks), best coin an hour first: a run's city is a city to
  // send her to, and Repeat on the sheet sets that run. Asked only while standing jobs are lit and she lies in a harbour.
  // the Runs list is the game's answer (`answers`, launch list B1): hidden, and its read (world.actions) is not asked
  const jobs = litAway(useAwayReport().view) !== null && partShown('answers')
  const read = useActionsRead(jobs && fleet && fleet.port ? `fleet:${fleet.id}` : null)
  const view = litActions(read.view)
  const runs = useMemo(
    () =>
      !view || view.closed
        ? []
        : view.options
            .filter((o) => o.id.startsWith('sea:fixed:') && o.end !== 'store' && o.sell && (o.per_hour ?? o.net ?? 0) >= 0)
            .map((o, i) => ({ o, i }))
            .sort((a, b) => (b.o.per_hour ?? -Infinity) - (a.o.per_hour ?? -Infinity) || a.i - b.i)
            .slice(0, LISTED)
            .map((x) => x.o),
    [view],
  )
  const runRows: ChoiceOption<string>[] = runs.map((o) => ({
    value: o.id,
    label: `${goodByCode[o.good ?? '']?.name ?? o.good ?? ''} → ${portNameOf(portByCode, o.sell ?? '')}`,
    hint: o.interval_s !== null ? formatRealShort(o.interval_s * 1000) : undefined,
    figure:
      o.per_hour !== null ? (
        <span className={o.per_hour < 0 ? 'text-danger' : 'text-success'} data-testid="fleet-send-rate">
          {t('corp.perHour', { n: formatDucatsDelta(o.per_hour) })}
        </span>
      ) : undefined,
  }))
  // THE CITIES SHE KNOWS (the fog's own rule, chart/fog.ts), nearest first by the straight line from where she is: an order of the
  // list only, never a figure. A typed name narrows it.
  const eye = fleet ? fleetNow(fleet, portByCode) : null
  const cities = useMemo(() => {
    const want = typed.trim().toLowerCase()
    return (ports ?? [])
      .filter((p) => p.kind !== 'SEA_PLACE' && p.code !== fleet?.port && (!fog || portFogState(fog, p) !== 'unseen'))
      .filter((p) => want === '' || p.name.toLowerCase().includes(want))
      .map((p) => ({ p, nm: eye ? haversineNm(eye, p) : 0 }))
      .sort((a, b) => a.nm - b.nm || a.p.name.localeCompare(b.p.name))
      .slice(0, LISTED)
      .map((x) => x.p)
  }, [ports, typed, fog, eye, fleet?.port])

  return (
    <div className="flex min-w-0 flex-col gap-4" data-testid="send-city" data-fleet-id={fleet?.id}>
      {fleet && (
        <p className={`${KEEP_WORDS_CLASS} text-t-body text-ink-muted`} data-testid="send-city-fleet">
          <PlaceLine parts={whereParts(whereabouts(fleet), (c) => portNameOf(portByCode, c))} />
        </p>
      )}
      {jobs && fleet?.port && (
        <SheetSection heading={t('map.sendRuns')} data-testid="fleet-send">
          {!view ? (
            <Skeleton className="h-24 w-full" />
          ) : view.closed ? (
            <Note tone="neutral" data-testid="fleet-send-closed">
              {view.closed.sentence}
            </Note>
          ) : runs.length === 0 ? (
            <Note tone="neutral" data-testid="fleet-send-norun">
              {t('corp.noRun')}
            </Note>
          ) : (
            <ChoiceRows
              label={t('map.sendRuns')}
              value={null}
              onChange={(id) => {
                const run = runs.find((o) => o.id === id)
                if (run?.sell) onPick(run.sell, run.id)
              }}
              rows={runRows}
              data-testid="fleet-send-runs"
            />
          )}
          <Button variant="secondary" size="sm" className="mt-2 self-start" onClick={() => navigate(hqHref({ ask: { sheet: 'assign', worker: fleet.id } }))} data-testid="fleet-send-assign">
            {t('corp.assign')}
          </Button>
        </SheetSection>
      )}
      <SheetSection heading={t('map.sendTo')} data-testid="send-city-list">
        <Field value={typed} onChange={(e) => setTyped(e.target.value)} onClear={() => setTyped('')} placeholder={t('map.sendFind')} aria-label={t('map.sendFind')} data-testid="send-city-find" />
        {cities.length === 0 && <Row tone="muted" hairline={false} label={t('map.sendNoCity')} data-testid="send-city-none" />}
        {cities.map((p) => (
          <Row key={p.code} mark={<PortFlag code={p.code} />} label={p.name} wholeName chevron onClick={() => onPick(p.code, null)} data-testid="send-city-row" data-port={p.code} />
        ))}
      </SheetSection>
      <SeaPointEntry onPoint={onPoint} />
    </div>
  )
}

// ── THE SEND TO ONE PLACE ─────────────────────────────────────────────────────────────────────────────────────────────────────────

function SendTo({ dest, first, run, onChange, onClose }: { dest: SailDest; first: string | null; run: string | null; onChange?: () => void; onClose: () => void }) {
  // THE SHEET STAYS WHEN SHE SAILS (nothing moves by itself): her row then says "Under way to …", and Back is hers to press
  const t = useT()
  const flow = useSendFleet(dest, true, first)
  const ports = useWorld((s) => s.snapshot?.ports)
  const portByCode = useWorld((s) => s.portByCode)
  const hqPorts = useHqPorts()
  const fog = useCompanyFog()
  const { squares } = useMapSquares()
  // 0367: an armada is sent as ONE row, and her fleets are not listed again under her
  const armadas = useArmadas()
  const inArmada = new Set(armadas.armadas.flatMap((a) => a.fleets))
  const fleets = inArmada.size === 0 ? flow.fleets : flow.fleets.filter((f) => !inArmada.has(f.id))
  const picked = fleets.find((f) => f.id === flow.picked) ?? null
  const name = (code: string | null) => (code === null ? '' : portNameOf(portByCode, code))
  const [repeatOpen, setRepeatOpen] = useState(run !== null)
  // what Make ready's press costs, as its button states it: the ONE figure, billed once in the Cost block below
  const [readyTotal, setReadyTotal] = useState(0)
  const onReadyTotal = useCallback((n: number) => setReadyTotal(n), [])

  const standing = picked ? flow.standingOf(picked) : null
  const pressable = standing !== null && canGo(standing)
  const v = picked ? flow.verdicts[picked.id] : undefined
  const plan = picked && pressable ? flow.planOf(picked) : null
  const sails = pressable && (v?.kind === 'ok' || v?.kind === 'chain')
  const trip = sails && plan?.kind === 'open' ? plan.trip : null
  const days = !sails ? null : (trip?.days ?? (v?.kind === 'ok' ? sailEstimate(v.result.estimate).days : v?.kind === 'chain' ? v.plan.days : null))
  const sailDays = !sails ? null : (trip?.sail_days ?? (v?.kind === 'chain' ? v.plan.days : days))
  const supplies = !sails ? null : (trip?.supplies ?? (plan?.kind === 'open' ? plan.cost : null))
  const costs: { id: string; label: string; amount: number; strong?: boolean }[] = []
  if (supplies !== null && supplies > 0) costs.push({ id: 'supplies', label: t('map.sendRestock'), amount: supplies })
  if (trip && trip.wages !== null) costs.push({ id: 'wages', label: t('desk.wages'), amount: trip.wages })
  if (trip && trip.dock_fee !== null) costs.push({ id: 'dock', label: t('desk.dockFee'), amount: trip.dock_fee })
  if (readyTotal > 0) costs.push({ id: 'ready', label: t('fleets.ready'), amount: readyTotal })
  if (trip && trip.total !== null) costs.push({ id: 'total', label: t('desk.total'), amount: trip.total + readyTotal, strong: true })
  const via = pressable && v?.kind === 'chain' ? v.plan.stops : null
  const firstRun = !pressable ? null : v?.kind === 'ok' ? v.result : v?.kind === 'chain' ? v.first : null
  const onCredit = firstRun ? (sailEstimate(firstRun.estimate).onCredit ?? 0) : 0
  const noWay =
    pressable && v?.kind === 'refused' && plan?.kind === 'shut'
      ? plan.noStops
        ? t('map.sendNoStops')
        : plan.from !== null && plan.refusal
          ? t('map.sendLegShut', { from: name(plan.from), to: name(plan.to) })
          : null
      : null
  const seaStops = pressable && v?.kind === 'refused' && plan?.kind === 'shut' ? plan.sea : null
  const checking = pressable && standing === 'send' && v === undefined
  const acted = picked && flow.act?.fleetId === picked.id ? flow.act : null
  const busy = acted?.state === 'busy'

  // THE ROUTE ON THE CHART: the planner's legs once it answered (the harbours between numbered), her direct course until then
  const planLegs = plan?.kind === 'open' ? plan.legs : null
  const direct = useMemo(
    () => (picked && pressable && !planLegs ? flow.courseOf(picked) : null),
    // the course is proposed once a fleet and a place: `flow` is a new object each render
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [picked?.id, picked?.port, pressable, planLegs],
  )
  const courses = useMemo(
    () => (planLegs ? planLegs.map((l) => l.path.map(([lat, lon]) => ({ lat, lon }))) : direct ? [direct.map(([lat, lon]) => ({ lat, lon }))] : []),
    [planLegs, direct],
  )
  const nowWord = t('desk.now')
  const marks = useMemo<PathStop[]>(() => {
    const out: PathStop[] = []
    const start = courses[0]?.[0]
    if (start) out.push({ at: start, n: 0, days: null, label: nowWord })
    courses.forEach((c, i) => {
      const end = c[c.length - 1]
      if (end) out.push({ at: end, n: i + 1, days: null })
    })
    return out
  }, [courses, nowWord])
  const cityCodes = useMemo(
    () => [picked?.port ?? null, ...(via ?? []), dest.kind === 'port' ? dest.code : null].filter((c, i, all): c is string => !!c && all.indexOf(c) === i),
    [picked?.port, via, dest],
  )
  const shown = useMemo(() => (picked ? [picked] : []), [picked])

  // DANGER: the waters of the harbours the trip calls at (world.course_risk, HQ's own reading); asked once the trip is known
  const riskKey = sails && dest.kind === 'port' ? cityCodes.join(' ') : null
  const risk = useServedRead<HqRisk>(riskKey, () => worldCourseRisk(cityCodes), { name: 'courseRisk', trigger: 0 }).view

  const hold = picked ? { used: fleetHoldUsed(picked), total: fleetHoldTotal(picked) } : null
  const have = picked?.endurance_days ?? null
  const short = have !== null && sailDays !== null && have < sailDays
  // Make ready bills stores only when she lacks them for this trip; crew and repair are billed whenever due
  const storesNeeded = !sails || short
  const wantReady = useCallback((l: ReadyLine) => l.fix !== 'supplies' || storesNeeded, [storesNeeded])

  const destWord =
    dest.kind === 'port' ? (
      <span className="inline-flex max-w-full items-center gap-1.5">
        <PortFlag code={dest.code} />
        <span className={`${KEEP_WORDS_CLASS} font-name text-t-heading font-bold text-ink`}>{flow.destName}</span>
      </span>
    ) : (
      <span className="text-t-body font-semibold text-ink">{flow.destName}</span>
    )
  const nowhere = fleets.length > 0 && !fleets.some((f) => canGo(flow.standingOf(f)))

  return (
    <div className="flex min-w-0 flex-col gap-4" data-testid="send-to" data-dest={dest.kind === 'port' ? dest.code : 'sea'} data-fleet-id={picked?.id}>
      {/* TO: the place, and the press that chooses another */}
      <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3" data-testid="send-dest">
        <span className="text-t-caption text-ink-muted">{t('map.sendTo')}</span>
        <span className="min-w-0">{destWord}</span>
        {onChange && (
          <Button size="sm" variant="secondary" onClick={onChange} data-testid="send-dest-change">
            {t('map.sendChange')}
          </Button>
        )}
      </div>

      {/* HER FLEETS: a press picks the one the sheet is about */}
      <SheetSection heading={t('map.yourFleets')} data-testid="map-send-fleets">
        {flow.fleets.length === 0 && <Row tone="muted" hairline={false} label={t('map.noFleetsYet')} data-testid="map-send-none" />}
        {nowhere && (
          <Row
            tone="muted"
            label={fleets.every((f) => flow.standingOf(f) === 'lies') ? t('map.nothingLies', { count: fleets.length, dest: flow.destName }) : t('map.nothingAll', { dest: flow.destName })}
            data-testid="map-send-nowhere"
          />
        )}
        {dest.kind === 'port' && partShown('armadas') && armadas.armadas.map((a) => <SendArmadaRow key={a.id} armada={a} dest={dest} open />)}
        {fleets.map((f) => (
          <FleetRow key={f.id} fleet={f} on={picked?.id === f.id} standing={flow.standingOf(f)} sent={flow.act?.fleetId === f.id && flow.act.state === 'sent' ? flow.destName : null} onPick={() => flow.pick(f)} />
        ))}
      </SheetSection>

      {picked && pressable && ports && (
        <>
          {/* THE ROUTE, where she chose it */}
          <div data-testid="send-map" data-legs={courses.length} data-cities={cityCodes.join(' ')}>
            <SmallChart
              ports={ports}
              hqs={hqPorts}
              fleets={shown}
              considering={dest.kind === 'port' ? [dest.code] : []}
              highlight={null}
              only={cityCodes}
              legs={courses}
              stops={marks}
              fog={fog}
              squares={squares}
              ariaLabel={t('map.routeTitle')}
              className="h-40 w-full sm:h-56 lg:h-72"
            />
          </div>

          {/* WHAT IT TAKES: one box of one height while it is asked and once it sails, so the answer landing moves nothing under it */}
          <div className={`flex min-w-0 flex-col ${checking || sails ? 'min-h-44' : ''}`} data-testid="send-facts" data-checking={checking || undefined}>
            {checking && (
              <div className="flex flex-col gap-2" data-testid="map-send-checking">
                <Skeleton className="h-6 w-full" />
                <Skeleton className="h-6 w-full" />
                <Skeleton className="h-6 w-2/3" />
              </div>
            )}
            {standing === 'turn' && <Fact word={t('corp.time')} testid="send-fact-turn" value={<span className="text-ink-muted">{t('map.atSeaTurns')}</span>} />}
            {days !== null && (
              <Fact
                word={t('corp.time')}
                testid="send-fact-time"
                value={
                  <Figure
                    value={
                      <span data-testid="map-send-passage" data-days={days} data-real-ms={Math.round(voyageDaysToRealMs(days))}>
                        {formatTripTime(days)}
                      </span>
                    }
                  />
                }
              />
            )}
            {via !== null && (
              <span className={`${KEEP_WORDS_CLASS} block pb-1 text-t-caption text-ink-muted`} data-testid="map-send-via" data-stops={via.join(' ')}>
                {t('map.sendVia', { stops: via.map(name).join(', ') })}
              </span>
            )}
            {costs.length > 0 && (
              <div className="border-b border-edge py-2" data-testid="send-fact-cost">
                <span className="block text-t-body text-ink-muted">{t('corp.cost')}</span>
                <span className="block" data-testid="map-send-costs">
                {costs.map((c) => (
                  <span key={c.id} className={`flex items-baseline justify-between gap-3 text-t-caption ${c.strong ? 'text-ink' : 'text-ink-muted'}`} data-testid={`map-send-cost-${c.id}`} data-amount={c.amount}>
                    <span className="whitespace-nowrap">{c.label}</span>
                    <span className="whitespace-nowrap tabular-nums">{formatPriceDelta(c.amount > 0 ? -c.amount : 0)}</span>
                  </span>
                ))}
                </span>
              </div>
            )}
            {have !== null && sailDays !== null && (
              <Fact
                word={t('fleets.supplies')}
                testid="send-fact-supplies"
                tone={short ? 'warning' : undefined}
                value={
                  <span data-have={have} data-need={sailDays}>
                    {short ? t('map.sendSuppliesShort') : t('map.sendSuppliesOk')}
                  </span>
                }
              />
            )}
            {hold !== null && sails && <Fact word={t('fleets.hold')} testid="send-fact-hold" value={<span className="tabular-nums">{formatOfTotal(hold.used, hold.total)}</span>} />}
            {risk && sails && (
              <Fact
                word={t('map.sendDanger')}
                testid="send-fact-danger"
                tone={risk.bounty !== null || risk.danger >= 3 ? 'warning' : undefined}
                value={
                  <span data-danger={risk.danger} data-bounty={risk.bounty ?? undefined}>
                    {risk.bounty !== null ? `${risk.pirate ?? t('hq.pirateHaunt')} · ${formatDucats(risk.bounty)}` : dangerBandLabel(risk.danger)}
                  </span>
                }
              />
            )}
            {onCredit > 0 && (
              <span className="block py-1 text-t-caption text-warning" data-testid="map-send-on-credit">
                {t('map.onCredit', { amount: formatPriceDelta(-onCredit) })}
              </span>
            )}
          </div>

          {/* WHAT SHE LACKS, each with its press */}
          {v?.kind === 'refused' && seaStops === null && <Refused refusal={v.refusal} fixes={ownFixes(flow.fixesOf(picked, v.refusal))} testId="map-send-refusal" />}
          {seaStops !== null && (
            <Note tone="danger" code="E_SEA_CLOSED" sea={seaStops} data-testid="map-send-refusal">
              {seaStops.zoneName}
            </Note>
          )}
          {noWay !== null && seaStops === null && (
            <span className="block text-t-caption text-warning" data-testid="map-send-no-way">
              {noWay}
            </span>
          )}
          {v?.kind === 'silent' && (
            <Note tone="warning" data-testid="map-send-silent">
              {t('map.silent')}
            </Note>
          )}
          {standing === 'send' && picked.port !== null && <MakeReady fleetId={picked.id} onDone={() => flow.recheck(picked)} want={wantReady} onTotal={onReadyTotal} />}

          {/* HER OPTIONS for this passage: insurance, her order when raiders close, her answers at sea */}
          <div className="flex min-w-0 flex-col">
            {partShown('insurance') && <SendInsurance fleet={picked} flow={flow} />}
            {/* the order when raiders close: combat, hidden by the launch list (app/launchList.ts) */}
            {partShown('combat') && <RaidOrder fleetId={picked.id} />}
            {partShown('seaOrders') && <SeaOrders fleetId={picked.id} className="pb-2" />}
          </div>

          {busy && (
            <Note tone="neutral" data-testid="map-send-busy">
              {t('map.issuing')}
            </Note>
          )}
          {acted?.state === 'refused' && acted.refusal && <Refused refusal={acted.refusal} fixes={ownFixes(flow.fixesOf(picked, acted.refusal))} testId="map-send-issue-refusal" />}
          {acted?.state === 'refused' && !acted.refusal && (
            <Note tone="warning" data-testid="map-send-silent">
              {t('map.silent')}
            </Note>
          )}

          {repeatOpen && dest.kind === 'port' && <SendRepeat fleet={picked} port={dest.code} run={run} onDone={onClose} />}

          {/* THE PRESSES: they wrap, nothing scrolls sideways */}
          <div className="flex min-w-0 flex-wrap gap-2 *:min-w-0 *:flex-1" data-testid="send-presses">
            <Button variant="primary" busy={busy} busyLabel={t('map.sending')} disabled={standing === 'send' && !sails} onClick={() => flow.send(picked)} data-testid="map-send-ratio-send">
              {t('map.routeSail')}
            </Button>
            {flow.canSell(picked) && (
              <Button variant="secondary" disabled={busy} onClick={() => flow.sendAndSell(picked)} data-testid="send-sail-sell" data-goods={fleetCargo(picked).length}>
                {t('desk.sailSell')}
              </Button>
            )}
            {dest.kind === 'port' && standing === 'send' && picked.port !== null && <RepeatPress fleetId={picked.id} open={repeatOpen} onOpen={() => setRepeatOpen(true)} />}
          </div>
        </>
      )}
    </div>
  )
}

/** One fleet on the sheet: her name, where she is (or why she cannot go there), and the press that picks her. */
function FleetRow({ fleet: f, on, standing, sent, onPick }: { fleet: FleetView; on: boolean; standing: Standing; /** She was sent from this sheet: the place's name. */ sent: string | null; onPick: () => void }) {
  const t = useT()
  const portByCode = useWorld((s) => s.portByCode)
  const pressable = canGo(standing)
  const whereAt = whereabouts(f)
  const sailing = whereAt.kind === 'sailing'
  const line: ReactNode = !pressable
    ? standing === 'lies'
      ? t('map.dockedHere')
      : sent !== null
        ? t('map.underWay', { dest: sent })
        : t('map.alreadyHeading')
    : sailing
      ? t('map.atSeaTurns')
      : <PlaceLine parts={whereParts(whereAt, (c) => portNameOf(portByCode, c))} />
  return (
    <div data-testid="map-send-row" data-fleet-id={f.id} data-on={on || undefined} className={on ? 'bg-accent-soft shadow-[inset_3px_0_0_var(--color-accent)]' : undefined}>
      <Row
        mark={<Icon name={sailing ? 'ship' : 'anchor'} size={20} className={on ? 'text-accent' : 'text-ink-faint'} />}
        label={<GoToLink to={{ kind: 'fleet', id: f.id, where: whereAt }}>{f.name}</GoToLink>}
        tone={on ? 'accent' : pressable ? 'default' : 'muted'}
        wholeName
        className="px-2"
        onClick={pressable ? onPick : undefined}
        data-testid={pressable ? 'map-send-row-head' : 'map-send-row-still'}
      >
        <span className="block text-t-caption text-ink-faint" data-testid={pressable ? undefined : 'map-send-row-note'}>
          {line}
        </span>
      </Row>
    </div>
  )
}

/** CREW, SUPPLIES AND REPAIR ARE MAKE READY'S (one press each on its bill, with the cost): a refusal's own press for the same act
 *  would be the second way to do one thing, so it is left out here; every other fix (Clear, Cancel) stays. */
const ownFixes = (fixes: Fix[]): Fix[] => {
  const ready = ['HIRE', 'PROVISION', 'REPAIR'].map((v) => verbWord(v))
  return fixes.filter((f) => !ready.includes(f.label))
}

/** One fact of the trip: its word and its figure on one line. */
function Fact({ word, value, tone, testid }: { word: string; value: ReactNode; tone?: 'warning'; testid: string }) {
  return (
    <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3 border-b border-edge py-2" data-testid={testid} data-tone={tone}>
      <span className="text-t-body text-ink-muted">{word}</span>
      <span className={`text-right text-t-body font-semibold ${tone === 'warning' ? 'text-warning' : 'text-ink'}`}>{value}</span>
    </div>
  )
}

/** The refusal's sentence, have against need as a bar when the server serves figures, and its fixes as presses. */
function Refused({ refusal, fixes, testId }: { refusal: Refusal; fixes: Fix[]; testId: string }) {
  const t = useT()
  const figures = refusal.figures
  return (
    <div>
      <Note
        tone="danger"
        code={refusal.code}
        figures={refusal.figures}
        sea={seaWallOf(refusal)}
        data-testid={testId}
        figure={
          figures ? (
            <Bar pct={figures.need > 0 ? (figures.have / figures.need) * 100 : 0} tone="danger" label={t('map.haveNeed', { unit: figures.unit })} figure={<Figure value={`${figures.have} / ${figures.need}`} unit={figures.unit} />} />
          ) : undefined
        }
      >
        {refusal.sentence}
      </Note>
      {fixes.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {fixes.map((fix) => (
            <Button key={fix.label} variant="secondary" size="sm" onClick={fix.run}>
              {fix.label}
            </Button>
          ))}
        </div>
      )}
    </div>
  )
}

// ── REPEAT: the trip as her standing job (the existing fixed job, as the arrival card's Repeat sets it) ───────────────────────────

/** The Repeat press: offered while standing jobs are lit and she has none; it opens the run below, it sets nothing by itself. */
function RepeatPress({ fleetId, open, onOpen }: { fleetId: string; open: boolean; onOpen: () => void }) {
  const t = useT()
  const away = litAway(useAwayReport().view)
  if (!away || away.jobs.some((j) => j.fleet === fleetId)) return null
  return (
    <Button variant="secondary" disabled={open} aria-expanded={open} onClick={onOpen} data-testid="send-repeat-open">
      {t('map.routeRepeat')}
    </Button>
  )
}

function SendRepeat({ fleet, port, run, onDone }: { fleet: FleetView; port: string; run: string | null; onDone: () => void }) {
  const t = useT()
  const portByCode = useWorld((s) => s.portByCode)
  const goodByCode = useWorld((s) => s.goodByCode)
  const read = useActionsRead(`fleet:${fleet.id}`)
  const view = litActions(read.view)
  const key = `send:${fleet.id}`
  const pending = useJobEdits((s) => s.pending !== null)
  const refused = useJobEdits((s) => s.refused[key] ?? null)
  const [tried, setTried] = useState(false)
  // the run she chose in the list, else the served run to this city that pays best an hour
  const options: WorkerAction[] = !view || view.closed ? [] : view.options.filter((o) => o.id.startsWith('sea:fixed:') && o.sell === port && o.end !== 'store' && o.job)
  const best = options.find((o) => o.id === run) ?? [...options].sort((a, b) => (b.per_hour ?? -Infinity) - (a.per_hour ?? -Infinity))[0] ?? null
  const start = async () => {
    if (!best?.job) return
    setTried(true)
    if (await setFleetJob(fleet.id, best.job.kind, best.job.params as FleetJobParams, key)) onDone()
  }
  return (
    <div className="flex min-h-24 min-w-0 flex-col gap-2 border-t border-edge pt-3" data-testid="send-repeat" data-run={best?.id}>
      {!view ? (
        <Skeleton className="h-16 w-full" />
      ) : view.closed ? (
        <Note tone="neutral">{view.closed.sentence}</Note>
      ) : !best ? (
        <Note tone="neutral" data-testid="send-repeat-none">
          {t('corp.noRun')}
        </Note>
      ) : (
        <>
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3">
            <span className={`${KEEP_WORDS_CLASS} text-t-body text-ink`} data-testid="send-repeat-trip">
              {t('feed.repeatTrip', { good: properName('good', best.good ?? '', goodByCode[best.good ?? '']?.name ?? best.good ?? ''), buy: portNameOf(portByCode, best.buy ?? ''), sell: portNameOf(portByCode, best.sell ?? '') })}
            </span>
            {best.per_hour !== null && (
              <span className={`text-t-body font-semibold tabular-nums ${best.per_hour < 0 ? 'text-danger' : 'text-success'}`} data-testid="send-repeat-rate">
                {t('corp.perHour', { n: formatDucatsDelta(best.per_hour) })}
              </span>
            )}
          </div>
          {tried && !pending && refused && (
            <Note tone="danger" code={refused.code} figures={refused.figures} data-testid="send-repeat-refusal">
              {refused.sentence}
            </Note>
          )}
          <Button variant="primary" busy={pending} onClick={() => void start()} data-testid="send-repeat-go">
            {t('map.sendJob')}
          </Button>
        </>
      )}
    </div>
  )
}
