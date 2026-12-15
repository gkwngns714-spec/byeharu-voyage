import { useCallback, useMemo, useRef, useState } from 'react'
import { create } from 'zustand'
import { Bar, Button, DetailPage, FOLD, showFoldHead, FoldMark, Figure, Icon, KEEP_WORDS_CLASS, Note, Row, Segmented, Skeleton, Stepper, Tray, goodIcon, type TrayDetent } from '../../../components/ui'
import { fleetCargo, fleetCrew } from '../../../domain/fleet'
import { openHq, type HqAsk } from '../../../app/hqPlace'
import { useShellState } from '../../../app/shellState'
import { formatArrival, formatDucats, formatDucatsDelta, formatInt, formatRealShort, formatRelative, instantMs, formatMiles } from '../../../lib/format'
import { useT } from '../../../lib/i18n'
import { cmdLandHome, cmdLandSend, sentenceCase, type FleetJobParams, type FleetView, type Refusal, type WorkerAction as ServedAction } from '../../../lib/rpc'
import { clearFleetJob, setFleetJob, useJobEdits } from '../../../live/useAwayReport'
import { litRounds, useRounds } from '../../../live/useRounds'
import { litRoles, useShipRoles } from '../../../live/useShipRoles'
import { litActions, litWorkers, useActionsRead, useWorkEdits, useWorkersRead, type LitActions } from '../../../live/useWorkers'
import { useWorld } from '../../../live/worldStore'
import { RoleControl } from '../board/RoleControl'
import { WorkerFixButton } from '../../../live/FixButton'
import { JobSettings } from './JobSettings'
import { showWorkerRow } from './jobSaid'
import { useJobSaid } from '../../../live/jobSaid'
import { draftOf, settingsOf, type JobSettingsDraft } from './settingsDraft'
import { ChoiceRow, FoldPress, Foot, FootLine, Step } from './assignParts'
import { RoundAssign } from './RoundAssign'
import { RoundCard } from './RoundCard'
import { FleetMap } from './FleetMap'
import { RunMap } from './RunMap'
import { RunBill } from './RunBill'
import { billOfOption } from './billOf'
import { FleetWhere, HoldBills } from './HoldBills'
import { PARTY, actionWord, figureWord, rateWords, servedId, stateWord, useWorkers, type ActionNames, type WorkerRow } from './workerRows'
import { shown } from '../../../app/launchList'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE ONE ASSIGN SHEET, AND A WORKER'S SHEET (docs/design/hq-corp-2026-11-24.md B3, C3; 0496)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// Assign gives ONE worker her work, through the door that exists for her kind. WHAT IT OFFERS IS world.actions(worker)'s ANSWER, read
// ONCE when the sheet opens (live/useWorkers.ts): each option in the one shape, only what the server would take, with its figures.
// THE SHEET WORKS NOTHING OUT. A run's units, its cost, what it leaves, its time and its coin an hour are drawn as served; the press
// sends the option's own `job` (cmd.set_fleet_job) or `action` (cmd.land_send).
//   a fleet    THE RUNS from where she lies (or is bound for), best coin an hour first (the served `per_hour`). Each is priced for the
//              units her purse, the quay's stock and the day's allowance let her buy, so no run is offered that she cannot pay for.
//              A RUN SET TO REPEAT READS ITS DAY'S COIN AN HOUR (the served `day`: every run after the first is priced into the runs
//              before it, until the day's allowance stops her), which can be far under one run's profit, or a loss: so the foot says
//              one run's profit AND the hour's, and how many runs a day there are.
//              0492, where the server offers it: BRING HOME in place of a sale (the served `store` options: stored in the home
//              warehouse), and ONCE / REPEAT / a count of runs (`times`; the door's own switch, see `useHomeDoor`).
//              TRADE NEARBY (0498, where the server offers it: `sea:near`) is the FIRST choice: the best paying sale near her each
//              run, home when nothing pays. No rate is served for it, so none is drawn.
//              Or Best run = the served `sea:best` (the run the server picks each time; no rate is served for it); or, where the Land
//              is lit, Haul home = cmd.set_fleet_job(fleet, 'land') (world.actions serves no haul option: the door is as it was).
//   the party  the jobs of the Land the server would take now (a job she has no level for is not offered), each with its served
//              units a trip, its trip and its experience an hour.
// A door shut for every option (`closed`: a standing route, the party out, dark) says so in the server's words, and nothing is offered.
// A READ THAT TOOK TOO LONG (`closed` E_SLOW: the server's last resort, never a shorter list) is asked again by itself, three times at
// most, the sheet still waiting (its skeleton). Then it says so in its plain words with ONE press, Try again, which asks once more.
// The figures and the press stand in a foot that is always there, so choosing never moves the press; while the read is on its way the
// press waits. A refusal is the server's own words, in a place that is always there. Assigned, the sheet closes and her row shows the
// new action.
// A worker's sheet says her action, its bar, her served rates, what it did (the served runs and coin; the party's terms), and Change
// (this sheet) and Stop (cmd.clear_fleet_job / cmd.land_home).
// Both of a fleet's sheets carry her hulls' role chips (0485, `FleetRoles`), which stood on the deleted fleet rows.
// THE CLIENT SHIPS AFTER 0496, so the reads this sheet made before it are deleted here: world.good_board (a run's profit),
// world.buy_capacity (what she can buy where she lies), the quay's market (its goods), and world.land's jobs. With them went the
// "over purse" mark: it stood on a quote the server could not cap at a harbour she did not lie at, and no such quote is drawn now.
// NOT DRAWN, because it does not work yet: Estates (0499).

type AssignAsk = Extract<HqAsk, { sheet: 'assign' }>

/** The step back that closes the sheet (useBackLayer: the close comes through the one door). */
/** The Best run is the game's answer: offered only while `answers` is shown (launch list, B1). */
const ANSWERS = shown('answers')
const stepBack = () => window.history.back()

export function AssignSheet({ ask, onClose }: { ask: AssignAsk; onClose: () => void }) {
  const t = useT()
  const fleet = useWorld((s) => s.fleets.find((f) => f.id === ask.worker) ?? null)
  const landLit = useWorld((s) => shown('land') && s.snapshot?.config.land_enabled === true)
  const { names, rows } = useWorkers()
  // THE ONE READ OF THE SHEET, asked once when it opens
  const read = useActionsRead(servedId(ask.worker))
  const view = litActions(read.view)
  // COMBAT, EXPEDITION OR TRADING (slide 5): the served works of rounds (0518 on) give a fleet the first two; dark, trading is the sheet as it was
  const rounds = litRounds(useRounds(fleet?.id ?? null, fleet !== null).view)
  // each kind only while the launch list shows it (app/launchList.ts: combat, expeditions)
  const kinds = (['combat', 'sea'] as const).filter((k) => shown(k === 'combat' ? 'combat' : 'expeditions') && rounds?.works.some((w) => w.kind === k))
  const [asked, setAct] = useState<'trading' | 'combat' | 'sea'>('trading')
  const act = fleet !== null && asked !== 'trading' && kinds.includes(asked) ? asked : 'trading'
  const title = ask.worker === PARTY ? t('corp.party') : (fleet?.name ?? '')
  // AN IDLE FLEET'S PRESS OPENS THIS SHEET (workerRows `workerAsk`): with goods aboard it says where she is and what she carries (owner row 404)
  const laden = fleet !== null && fleetCargo(fleet).length > 0
  const hers = fleet ? (rows.find((r) => r.id === fleet.id) ?? null) : null
  return (
    <DetailPage title={t('corp.assign')} word={title} onClose={onClose} data-testid="hq-sheet-assign">
      {fleet !== null && laden && (
        <div className="mb-4">
          <FleetWhere fleet={fleet} from={hers?.from ?? null} etaMs={hers?.bar?.toMs ?? null} />
          <HoldBills fleet={fleet} />
        </div>
      )}
      {fleet !== null && kinds.length > 0 && (
        <Step word={t('corp.action')}>
          <Segmented<'trading' | 'combat' | 'sea'>
            segments={[{ id: 'trading', label: t('corp.trading') }, ...kinds.map((k) => ({ id: k, label: t(k === 'combat' ? 'corp.combat' : 'corp.expedition') }))]}
            value={act}
            onChange={setAct}
            label={t('corp.action')}
            columns={(kinds.length + 1) as 2 | 3}
          />
        </Step>
      )}
      {fleet !== null && act !== 'trading' && rounds ? (
        <RoundAssign key={act} fleet={fleet} kind={act} lit={rounds} names={names} onDone={stepBack} />
      ) : !view ? (
        read.loading || read.view === null ? (
          <Skeleton className="h-28 w-full" />
        ) : (
          <Note tone="neutral">{t('corp.noRun')}</Note>
        )
      ) : read.retrying ? (
        <div data-testid="corp-assign-waiting">
          <Skeleton className="h-28 w-full" />
        </div>
      ) : view.closed?.code === 'E_SLOW' ? (
        <div data-testid="corp-assign-slow">
          <Note tone="neutral" data-testid="corp-assign-closed">
            {view.closed.sentence}
          </Note>
          <Button variant="primary" className="mt-3 w-full" busy={read.stale} disabled={read.stale} onClick={read.again} data-testid="corp-assign-retry">
            {t('corp.tryAgain')}
          </Button>
        </div>
      ) : ask.worker === PARTY ? (
        <LandAssign key={read.tries} view={view} names={names} />
      ) : fleet ? (
        <SeaAssign key={read.tries} ask={ask} fleet={fleet} view={view} names={names} haul={landLit} />
      ) : (
        <Skeleton className="h-28 w-full" />
      )}
    </DetailPage>
  )
}

/** 0485: HER HULLS' ROLES (board/RoleControl.tsx: a hull's three roles as chips, one press each), on both of a fleet's sheets. They
 *  stood on the fleet rows the worker list replaced. Dark (world.ship_roles): nothing is drawn. */
function FleetRoles({ fleet }: { fleet: string }) {
  const roles = litRoles(useShipRoles().view)
  if (!roles) return null
  return (
    <div className="mb-4">
      <RoleControl fleet={fleet} roles={roles} />
    </div>
  )
}

/** 0492'S DOOR, AS THE CLIENT KNOWS IT. A run count is the server's switch (`assign_home_enabled`), and no read serves that switch
 *  today. So a count is offered until the door itself says it is not open (`E_NOT_IN_USE`); from then on, for this visit, it is not
 *  drawn. A snapshot that one day serves the switch settles it without a press. The plain choice (Sell, Repeat) sends no count, so it
 *  is never refused for one. BRING HOME needs no such guess: it is offered where world.actions serves it. */
const useHomeDoor = create<{ shut: boolean; close: () => void }>()((set) => ({ shut: false, close: () => set({ shut: true }) }))

type Mode = 'near' | 'fixed' | 'best' | 'haul'
type End = 'sell' | 'store'
type Runs = 'repeat' | 'once' | 'count'

/** The most runs the count's slider reaches (the server takes up to 999). */
const MAX_RUNS = 99

/** A served time of one completion, in the game's short real-time words. */
const timeOf = (a: ServedAction): string => (a.interval_s !== null ? formatRealShort(a.interval_s * 1000) : '')

/** The served options in the order of the served coin an hour, the best first (one without a rate last); ties keep the served order. */
function byPerHour(options: readonly ServedAction[]): ServedAction[] {
  return options
    .map((o, i) => ({ o, i }))
    .sort((a, b) => (b.o.per_hour ?? -Infinity) - (a.o.per_hour ?? -Infinity) || a.i - b.i)
    .map((x) => x.o)
}

function SeaAssign({ ask, fleet, view, names, haul }: { ask: AssignAsk; fleet: FleetView; view: LitActions; names: ActionNames; haul: boolean }) {
  const t = useT()
  const goodByCode = useWorld((s) => s.goodByCode)
  const served = useWorld((s) => s.snapshot?.config.assign_home_enabled)
  const shut = useHomeDoor((s) => s.shut)
  const countOpen = served ?? !shut
  const key = `assign:${fleet.id}`
  const pending = useJobEdits((s) => s.pending !== null)
  const refused = useJobEdits((s) => s.refused[key] ?? null)
  // the choice the last press sent: its refusal stands only while that choice does
  const [tried, setTried] = useState<string | null>(null)

  // WHAT THE SERVER OFFERS HER NOW
  const best = view.options.find((o) => o.id === 'sea:best') ?? null
  const near = view.options.find((o) => o.id === 'sea:near') ?? null
  const runs = useMemo(() => byPerHour(view.options.filter((o) => o.id.startsWith('sea:fixed:') && o.end !== 'store')), [view.options])
  const loads = useMemo(() => view.options.filter((o) => o.id.startsWith('sea:fixed:') && o.end === 'store'), [view.options])

  const [endAsked, setEnd] = useState<End>('sell')
  // a board card (or a link) names its run: the sheet opens on it when the server offers that very run
  const asked = ask.good && ask.buy && ask.sell ? `sea:fixed:${ask.good}:${ask.buy}:${ask.sell}:sell` : null
  // the sheet opens on Trade nearby where the server offers it, unless a card named a run
  const [mode, setMode] = useState<Mode>(() => (near && !(asked && view.options.some((o) => o.id === asked)) ? 'near' : 'fixed'))
  const [picked, setPicked] = useState<string | null>(() => (asked && view.options.some((o) => o.id === asked) ? asked : null))
  const [runsAsked, setRuns] = useState<Runs>('repeat')
  const [count, setCount] = useState(2)
  const end: End = loads.length > 0 ? endAsked : 'sell'
  const many: Runs = countOpen ? runsAsked : 'repeat'
  const all = end === 'store' ? loads : runs
  // A RUN THAT LOSES is listed only when asked for (or when a card named it)
  // (a run that brings goods home sells nothing: its coin is a cost, not a loss)
  const losers = end === 'store' ? [] : all.filter((o) => (o.per_hour ?? o.net ?? 0) < 0)
  const [lossAsked, setLoss] = useState(false)
  const withLoss = lossAsked || losers.some((o) => o.id === picked)
  const list = withLoss ? all : all.filter((o) => !losers.includes(o))
  const option = mode === 'fixed' ? (list.find((o) => o.id === picked) ?? null) : null

  // the run a card filled in may stand far down the list: it is brought into view once, when the list first stands
  const shown = useRef(false)
  const showFilled = useCallback((el: HTMLButtonElement | null) => {
    if (!el || shown.current) return
    shown.current = true
    el.scrollIntoView({ block: 'center' })
  }, [])

  // 0516: the settings of a fixed run, drawn while the server says they are open; they start as her running job has them
  const room = litWorkers(useWorkersRead().view)?.settings?.[fleet.id] ?? null
  const settingsOpen = room !== null
  const { jobs } = useWorkers()
  const [edited, setEdited] = useState<JobSettingsDraft | null>(null)
  const draft = edited ?? draftOf(jobs?.get(fleet.id)?.params)
  const settings = settingsOpen && mode === 'fixed' ? settingsOf(draft, end === 'sell') : {}

  const times = many === 'repeat' ? null : many === 'once' ? 1 : count
  const choiceOf = (n: number | null) => `${mode}:${picked}:${end}:${n}:${JSON.stringify(settings)}`
  const choice = choiceOf(times)
  const refusal = !pending && tried === choice ? refused : null
  const send = async () => {
    let ok = false
    // said in one line by the door (live/jobSaid.ts): changed when she had a job, with the run's served coin an hour
    const changed = jobs?.get(fleet.id) != null
    if (mode === 'near' && near?.job) ok = await setFleetJob(fleet.id, near.job.kind, near.job.params as FleetJobParams, key, { changed })
    else if (mode === 'best' && best?.job) ok = await setFleetJob(fleet.id, best.job.kind, best.job.params as FleetJobParams, key, { changed })
    else if (mode === 'haul') ok = await setFleetJob(fleet.id, 'land', {}, key, { changed })
    else if (option?.job) {
      // the served job as it stands; a count rides only when she chose one (0492), and a counted sale names its end
      const counted = times === null ? {} : end === 'store' ? { times } : { end, times }
      ok = await setFleetJob(fleet.id, option.job.kind, { ...(option.job.params as FleetJobParams), ...counted, ...settings }, key, { changed, perHour: rate })
    }
    if (ok) {
      // said in one line by the door itself (live/jobSaid.ts, over the glass, outside the page), and her row is where the view lands
      stepBack()
      return showWorkerRow(fleet.id)
    }
    // the door says counts are not open: they leave the sheet, and its sentence stands over the plain choice
    if (useJobEdits.getState().refused[key]?.code === 'E_NOT_IN_USE' && times !== null) {
      useHomeDoor.getState().close()
      setTried(choiceOf(null))
    } else setTried(choice)
  }
  const ready = view.closed === null && (mode === 'haul' || (mode === 'near' ? near !== null : mode === 'best' ? best !== null : option !== null))
  const modes = (near ? 1 : 0) + 1 + (ANSWERS ? 1 : 0) + (haul ? 1 : 0)
  const rate = option && many === 'repeat' && option.per_hour !== null ? option.per_hour : null
  // the bills, each the served option's own figures (billOf.ts): the run picked, and the sale the Best run would take now
  const optionBill = option ? billOfOption(option, rate) : null
  const bestBill = best ? billOfOption(best, null) : null
  // the first purchase the job she is about to set makes by itself: the picked run's buy, or the buy of the sale the Best run takes now
  const firstBuy = mode === 'fixed' ? (option && option.inputs.coin > 0 ? option.inputs.coin : null) : mode === 'best' ? (bestBill?.buy ?? null) : null

  return (
    <div data-testid="corp-assign-sea" data-fleet={fleet.id} data-home-open={countOpen} data-at={view.at ?? undefined} data-options={view.options.length}>
      {view.closed ? (
        <Note tone="danger" data-testid="corp-assign-closed">
          {view.closed.sentence}
        </Note>
      ) : (
        <>
          <Step word={t('corp.work')}>
            <Segmented<Mode>
              segments={[
                ...(near ? [{ id: 'near' as const, label: t('corp.near') }] : []),
                { id: 'fixed', label: t('corp.trade') },
                ...(ANSWERS ? [{ id: 'best' as const, label: t('corp.bestRun') }] : []),
                ...(haul ? [{ id: 'haul' as const, label: t('corp.haul') }] : []),
              ]}
              value={mode}
              onChange={setMode}
              label={t('corp.work')}
              columns={modes > 3 ? 2 : (Math.max(2, modes) as 2 | 3)}
            />
          </Step>
          {mode === 'fixed' && (
            <>
              {loads.length > 0 && (
                <Step word={t('corp.end')}>
                  <Segmented<End>
                    segments={[
                      { id: 'sell', label: t('corp.sell') },
                      { id: 'store', label: t('corp.home') },
                    ]}
                    value={end}
                    onChange={(e) => {
                      setEnd(e)
                      setPicked(null)
                    }}
                    label={t('corp.end')}
                    columns={2}
                  />
                </Step>
              )}
              {/* the run picked, drawn at once on a small map here (RunMap.tsx; owner 2026-12-01: choose, then see the route, no tab change) */}
              <RunMap fleet={fleet} buy={option?.buy ?? null} sell={option?.sell ?? null} />
              <Step word={`${t('corp.run')}${view.at ? ` · ${names.port(view.at)}` : ''}`}>
                {list.length === 0 ? (
                  <Note tone="neutral" data-testid="corp-assign-norun">
                    {t(losers.length > 0 ? 'corp.noRunPays' : 'corp.noRun')}
                  </Note>
                ) : (
                  <div className="flex flex-col gap-1" data-testid="corp-assign-runs" data-end={end}>
                    {list.map((o) => {
                      const on = o.id === picked
                      const losing = (o.per_hour ?? o.net ?? 0) < 0
                      return (
                        <ChoiceRow
                          key={o.id}
                          ref={o.id === asked && on ? showFilled : undefined}
                          on={on}
                          turn
                          onClick={() => setPicked(o.id)}
                          data-testid="corp-assign-run"
                          data-id={o.id}
                          data-good={o.good}
                          data-port={o.sell}
                          data-per-hour={o.per_hour ?? undefined}
                          data-net={o.net ?? undefined}
                          data-units={o.units}
                          data-cost={o.inputs.coin}
                          data-interval={o.interval_s ?? undefined}
                          data-losing={losing}
                        >
                          <span className={`flex min-w-0 items-center gap-2 text-t-body ${losing ? 'text-ink-muted' : 'text-ink'}`}>
                            <Icon name={goodIcon(o.good ?? '', goodByCode[o.good ?? '']?.category ?? '')} size={18} aria-hidden className="shrink-0" />
                            <span className="min-w-0 break-words">{end === 'store' ? names.good(o.good ?? '') : `${names.good(o.good ?? '')} → ${names.port(o.sell ?? '')}`}</span>
                          </span>
                          <span className="ml-auto flex shrink-0 items-center gap-3 text-t-caption tabular-nums">
                            {losing && <span className="text-danger">{t('ui.loss')}</span>}
                            <span className="text-ink-muted">{timeOf(o)}</span>
                            {end === 'store' ? (
                              <span className="text-ink">{formatInt(o.units ?? 0)}</span>
                            ) : o.per_hour !== null ? (
                              <span className={losing ? 'text-danger' : 'text-success'}>{t('corp.perHour', { n: formatDucatsDelta(o.per_hour) })}</span>
                            ) : null}
                          </span>
                        </ChoiceRow>
                      )
                    })}
                  </div>
                )}
                {losers.length > 0 && (
                  <FoldPress open={withLoss} onToggle={() => setLoss(!lossAsked)} testid="corp-assign-losses">
                    <span>{t(withLoss ? 'corp.hideLosses' : 'corp.showLosses', { n: formatInt(losers.length) })}</span>
                  </FoldPress>
                )}
              </Step>
              {countOpen && (
                <Step word={t('corp.count')}>
                  <Segmented<Runs>
                    segments={[
                      { id: 'repeat', label: t('corp.repeat') },
                      { id: 'once', label: t('corp.once') },
                      { id: 'count', label: t('corp.count') },
                    ]}
                    value={many}
                    onChange={setRuns}
                    label={t('corp.count')}
                    columns={3}
                  />
                  {many === 'count' && <Stepper className="mt-2" value={count} onChange={setCount} min={2} max={MAX_RUNS} label={t('corp.count')} data-testid="corp-assign-count" />}
                </Step>
              )}
              {room && <JobSettings draft={draft} room={room} onChange={setEdited} sells={end === 'sell'} />}
            </>
          )}
          {mode !== 'fixed' && (
            <p className="mb-4 text-t-body text-ink-muted" data-testid="corp-assign-what">
              {mode === 'near' && near
                ? t('corp.nearWhat', { city: names.port(near.base ?? ''), miles: formatMiles(near.within ?? 0) })
                : t(mode === 'best' ? 'corp.bestWhat' : 'corp.haulWhat')}
            </p>
          )}
          <FleetRoles fleet={fleet.id} />
        </>
      )}
      <Foot
        refusal={refusal}
        figures={
          view.closed ? null : mode === 'near' && near ? (
            <div data-testid="corp-assign-near" data-id={near.id} data-basis={near.basis} data-within={near.within} data-base={near.base}>
              <FootLine word={actionWord({ kind: 'near', base: near.base ?? null }, t, names)} figure={<span className="text-t-caption text-ink-muted">{t('corp.nearNote')}</span>} />
            </div>
          ) : mode === 'best' ? (
            // THE BEST RUN'S BILL IS THE SALE IT WOULD TAKE NOW (world.actions `sea:best`, `varies`: each run picks its own); no rate is served
            <div data-testid="corp-assign-best" data-id={best?.id}>
              <FootLine word={t('corp.bestRun')} figure={<span className="text-t-caption text-ink-muted">{t('corp.bestNote')}</span>} />
              {bestBill && <RunBill bill={bestBill} />}
            </div>
          ) : mode === 'haul' ? (
            <FootLine word={t('corp.haul')} figure={null} />
          ) : option ? (
            <div
              data-testid="corp-assign-quote"
              data-id={option.id}
              data-end={end}
              data-basis={option.basis}
              data-profit={option.net ?? undefined}
              data-units={option.units}
              data-cost={option.inputs.coin}
              data-interval={option.interval_s ?? undefined}
              data-per-hour={option.per_hour ?? undefined}
              data-day-runs={option.day?.runs}
              data-sale={option.outputs.coin}
              data-buy={option.inputs.coin}
              data-costs={option.cost.total}
            >
              {end === 'store' ? (
                <>
                  <FootLine
                    word={actionWord({ kind: 'fixed', good: option.good ?? '', buy: option.buy ?? '', sell: option.sell ?? '', end }, t, names)}
                    figure={
                      <span data-testid="corp-assign-stored" title={t('corp.stored')}>
                        <Figure size="figure" tone="ink" value={formatInt(option.units ?? 0)} />
                      </span>
                    }
                  />
                  <FootLine
                    word={<span className="text-t-caption tabular-nums text-ink-faint">{`${t('corp.cost')} ${formatDucats(option.inputs.coin)}`}</span>}
                    figure={
                      <span className="text-t-caption tabular-nums text-ink-muted" data-testid="corp-assign-time" title={t('corp.time')}>
                        {timeOf(option)}
                      </span>
                    }
                  />
                </>
              ) : (
                <>
                  {/* A SALE'S BILL (owner 2026-12-07): the good and its units, bought where at what price, sold where at what price, the
                      upkeep, and what it leaves (with the day's coin an hour while it is set to repeat). Said once: no line repeats it. */}
                  {optionBill && <RunBill bill={optionBill} />}
                  <FootLine
                    word={
                      <span className="text-t-caption tabular-nums text-ink-muted" data-testid="corp-assign-time" title={t('corp.time')}>
                        {`${t('corp.time')} ${timeOf(option)}`}
                      </span>
                    }
                    figure={
                      rate !== null ? (
                        <span className="text-t-caption tabular-nums text-ink-faint" data-testid="corp-assign-day">
                          {option.day ? `${t('corp.repeat')} · ${t('corp.aDay', { n: formatInt(option.day.runs) })}` : t('corp.repeat')}
                        </span>
                      ) : null
                    }
                  />
                </>
              )}
            </div>
          ) : null
        }
        press={
          <>
            {/* WHAT THE JOB SPENDS BY ITSELF FIRST (owner row 406, Leg 5: a Best run spent 16,947 without asking): the first purchase of the
                run she is about to set, the served figure of its bill. The line's room always stands, so the press under it never moves. */}
            <p className="mb-1 min-h-[1lh] text-t-caption tabular-nums text-ink-muted" data-testid="corp-assign-first-buy" data-coin={firstBuy ?? undefined}>
              {firstBuy !== null ? t('needs.firstBuy', { coin: formatDucats(firstBuy) }) : ''}
            </p>
            <Button variant="primary" className="w-full" busy={pending} disabled={pending || !ready} onClick={() => void send()} data-testid="corp-assign-go" data-confirm="" data-end={mode === 'fixed' ? end : undefined} data-times={times ?? undefined}>
              {t('corp.assign')}
            </Button>
          </>
        }
      />
    </div>
  )
}

/** How many jobs the party's sheet lists itself: the best by the served XP an hour. The rest are one press away (All jobs). */
const LAND_SHORT = 4

/** The served jobs in the order of the served XP an hour, the best first (one without a rate last); ties keep the served order. */
function byXpHour(options: readonly ServedAction[]): ServedAction[] {
  return options
    .map((o, i) => ({ o, i }))
    .sort((a, b) => (b.o.xp_per_hour ?? -Infinity) - (a.o.xp_per_hour ?? -Infinity) || a.i - b.i)
    .map((x) => x.o)
}

/** One job of the Land, a row: its mark, its name whole over its land, and its served XP an hour, which turns onto a line of its
 *  own where the name leaves it no room. Every word stays inside the row. */
function LandJobRow({ job, on, names, onPick }: { job: ServedAction; on: boolean; names: ActionNames; onPick: (id: string) => void }) {
  const t = useT()
  const category = useWorld((s) => s.goodByCode[job.good ?? '']?.category ?? '')
  return (
    <ChoiceRow on={on} turn onClick={() => onPick(job.id)} data-testid="corp-assign-job" data-job={job.action} data-xp-hour={job.xp_per_hour ?? undefined}>
      <span className="flex min-w-0 flex-1 items-center gap-2">
        <Icon name={goodIcon(job.good ?? '', category)} size={20} aria-hidden className="shrink-0 text-accent" />
        <span className="min-w-min flex-1">
          <span className={`block ${KEEP_WORDS_CLASS} text-t-body text-ink`}>{names.good(job.good ?? '')}</span>
          <span className="block break-words text-t-caption text-ink-faint">{names.region(job.home ? null : (job.region ?? null))}</span>
        </span>
      </span>
      {job.xp_per_hour !== null && <span className="ml-auto shrink-0 whitespace-nowrap text-t-label tabular-nums text-ink">{t('corp.xpHour', { n: formatInt(job.xp_per_hour) })}</span>}
    </ChoiceRow>
  )
}

// THE PARTY'S JOBS, SHORT (owner row 407, 2026-12-07: *"there comes a list words that are outside boxes and again, a long list that goes
// too far"*). The sheet drew EVERY job the server offers as a tile in a field: a company of high levels is offered the whole catalogue,
// so the field ran thousands of pixels down HQ, and in a phone's half-width tile a long name pushed its figure out of the tile. Now:
//   * the sheet lists the best few by the served XP an hour (LAND_SHORT), one row each, a fixed height whatever she presses;
//   * the rest are one press away: "All jobs · n" opens the panel at the window's right edge (Tray `side`), every job in the same
//     order; a press there picks the job and the panel slides back, and the foot says its terms over Assign;
//   * the foot stands in the sheet under the list (assignParts.tsx `short`), never over a row;
//   * a job picked from the panel is not moved into the short list (nothing above the press re-flows): All jobs wears the ring.
function LandAssign({ view, names }: { view: LitActions; names: ActionNames }) {
  const t = useT()
  const refresh = useWorld((s) => s.refresh)
  const [picked, setPicked] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [refusal, setRefusal] = useState<Refusal | null>(null)
  const [all, setAll] = useState<TrayDetent>('closed')
  // only what the server would take now, the best served XP an hour first
  const jobs = useMemo(() => byXpHour(view.options.filter((o) => o.action !== undefined)), [view.options])
  const short = jobs.slice(0, LAND_SHORT)
  const job = jobs.find((o) => o.id === picked) ?? null
  const pick = (id: string) => {
    setPicked(id)
    setRefusal(null)
  }
  const send = () => {
    if (busy || !job?.action) return
    setBusy(true)
    setRefusal(null)
    void (async () => {
      const r = await cmdLandSend(job.action!)
      if (r.ok) {
        useWorkEdits.getState().touch()
        await refresh()
        // the party's send is not a fleet's job door: said here, on the same one line (live/jobSaid.ts)
        useJobSaid.getState().say(t('corp.jobSet'))
        stepBack()
        showWorkerRow(PARTY)
      } else setRefusal(r.refusal)
      setBusy(false)
    })()
  }
  const rate = job ? rateWords({ perHour: job.per_hour, xpPerHour: job.xp_per_hour, itemsPerHour: job.items_per_hour, basis: job.basis }, t) : null
  const allWord = t('corp.allJobs', { n: formatInt(jobs.length) })
  return (
    <div data-testid="corp-assign-land" data-options={jobs.length}>
      {view.closed ? (
        <Note tone="danger" data-testid="corp-assign-closed">
          {view.closed.sentence}
        </Note>
      ) : (
        <Step word={t('corp.job')}>
          {jobs.length === 0 ? (
            <Note tone="neutral" data-testid="corp-assign-norun">
              {t('corp.noRun')}
            </Note>
          ) : (
            <div className="flex flex-col gap-1" data-testid="corp-assign-jobs">
              {short.map((o) => (
                <LandJobRow key={o.id} job={o} on={o.id === picked} names={names} onPick={pick} />
              ))}
              {jobs.length > short.length && (
                <ChoiceRow on={job !== null && !short.includes(job)} onClick={() => setAll('full')} aria-haspopup="dialog" data-testid="corp-assign-all">
                  <span className="min-w-0 break-words text-t-body text-ink-muted">{allWord}</span>
                  <Icon name="chevron" size={18} aria-hidden className="shrink-0 text-ink-muted" />
                </ChoiceRow>
              )}
            </div>
          )}
        </Step>
      )}
      <Tray detent={all} onDetentChange={setAll} title={allWord} mode="side" data-testid="corp-assign-all-tray">
        <div className="flex flex-col gap-1 pb-4" data-testid="corp-assign-all-jobs">
          {jobs.map((o) => (
            <LandJobRow
              key={o.id}
              job={o}
              on={o.id === picked}
              names={names}
              onPick={(id) => {
                pick(id)
                setAll('closed')
              }}
            />
          ))}
        </div>
      </Tray>
      <Foot
        short
        refusal={refusal}
        figures={
          job && (
            <div data-testid="corp-assign-terms" data-job={job.action} data-xp-hour={job.xp_per_hour ?? undefined} data-items-hour={job.items_per_hour ?? undefined} data-interval={job.interval_s ?? undefined} data-units={job.outputs.items[0]?.units}>
              <FootLine
                word={actionWord({ kind: 'land', good: job.good ?? '', region: job.home ? null : (job.region ?? null) }, t, names)}
                figure={
                  <span className="text-t-body tabular-nums text-ink" title={t('corp.units')}>
                    {`${t('corp.units')} ${formatInt(job.outputs.items[0]?.units ?? 0)}`}
                  </span>
                }
              />
              <FootLine
                word={
                  <span className="text-t-caption tabular-nums text-ink-faint">
                    <span data-testid="corp-assign-goods">{rate?.goods ?? ''}</span>
                    {rate?.goods && rate?.xp ? ' · ' : ''}
                    <span data-testid="corp-assign-xp">{rate?.xp ?? ''}</span>
                  </span>
                }
                figure={
                  <span className="text-t-caption tabular-nums text-ink-muted" data-testid="corp-assign-trip" title={t('corp.trip')}>
                    {`${t('corp.trip')} ${timeOf(job)}`}
                  </span>
                }
              />
            </div>
          )
        }
        press={
          <Button variant="primary" className="w-full" busy={busy} disabled={busy || !job || view.closed !== null} onClick={send} data-testid="corp-assign-go" data-confirm="">
            {t('corp.assign')}
          </Button>
        }
      />
    </div>
  )
}

/** The id `world.actions` gives the run a fleet's job is: the Best run, or a fixed run that sells; null for any other work. */
function runOptionId(a: WorkerRow['action']): string | null {
  if (a.kind === 'best') return 'sea:best'
  if (a.kind === 'fixed' && a.end === 'sell') return `sea:fixed:${a.good}:${a.buy}:${a.sell}:sell`
  return null
}

/** A worker's sheet: her action and its bar, her served rates, what it did, Change and Stop. */
export function WorkerSheet({ worker, onClose }: { worker: string; onClose: () => void }) {
  const t = useT()
  const { nowMs } = useShellState()
  const { rows, jobs, names } = useWorkers()
  const refresh = useWorld((s) => s.refresh)
  const row: WorkerRow | null = rows.find((r) => r.id === worker) ?? null
  const key = `worker:${worker}`
  const pending = useJobEdits((s) => s.pending !== null)
  const jobRefusal = useJobEdits((s) => s.refused[key] ?? null)
  const [busy, setBusy] = useState(false)
  const [landRefusal, setLandRefusal] = useState<Refusal | null>(null)
  const job = jobs?.get(worker) ?? null
  const last = job?.last ?? null
  const lastAt = last ? instantMs(last.at) : null
  // a DOCKED fleet on a run that sells: its bill (bought, sold, the upkeep, the profit), read of the SAME option Assign draws (world.actions: asked once, when her
  // sheet opens). Under way she has no quote of a run (the server prices a run from the harbour she lies in): none is asked.
  const docked = useWorld((s) => s.fleets.find((f) => f.id === worker)?.status === 'DOCKED')
  const runId = row?.kind === 'fleet' && docked ? runOptionId(row.action) : null
  const runRead = useActionsRead(runId === null ? null : servedId(worker))
  const runOption = litActions(runRead.view)?.options.find((o) => o.id === runId) ?? null

  const stop = () => {
    if (worker !== PARTY) {
      void clearFleetJob(worker, key).then((ok) => ok && stepBack())
      return
    }
    if (busy) return
    setBusy(true)
    setLandRefusal(null)
    void (async () => {
      const r = await cmdLandHome()
      if (r.ok) {
        useWorkEdits.getState().touch()
        await refresh()
        stepBack()
      } else setLandRefusal(r.refusal)
      setBusy(false)
    })()
  }
  const refusal = worker === PARTY ? landRefusal : jobRefusal
  // Stop works on a standing job, and on a party that is out and not yet called home
  const stoppable = worker === PARTY ? row?.state !== 'idle' : job !== null
  const fill = row?.bar ? Math.max(0, Math.min(100, ((nowMs - row.bar.fromMs) / (row.bar.toMs - row.bar.fromMs)) * 100)) : 0
  const rate = rateWords(row?.rates ?? null, t)
  const fleetOf = useWorld((s) => (row?.kind === 'fleet' ? (s.fleets.find((f) => f.id === worker) ?? null) : null))
  const crew = fleetOf ? fleetCrew(fleetOf) : null
  // one run's coin and time, as world.workers() serves them (a Best run serves its last sale and no rate; none: the row is not drawn)
  const runNet = row?.run?.net ?? null
  const runTime = row?.run?.intervalS ?? null
  const sheetBill = runOption ? billOfOption(runOption) : null

  return (
    <DetailPage title={row?.name ?? t('corp.party')} word={row ? t(stateWord(row)) : undefined} onClose={onClose} data-testid="hq-sheet-worker">
      {!row ? (
        <Skeleton className="h-28 w-full" />
      ) : (
        <div className="mx-auto w-full max-w-2xl" data-worker={row.id} data-state={row.state}>
          {fleetOf && <FleetMap fleet={fleetOf} action={row.action} />}
          <Row label={<span data-testid="corp-sheet-action">{actionWord(row.action, t, names)}</span>} hairline={false}>
            <Bar pct={fill} tone={row.state === 'stopped' ? 'danger' : 'accent'} label={t('corp.trip')} className="mt-1" figure={row.bar ? <span className="text-t-caption tabular-nums text-ink-muted">{formatArrival(row.bar.toMs, nowMs)}</span> : undefined} />
          </Row>
          {/* WHERE SHE IS AND WHAT SHE CARRIES (owner row 404): the harbour she lies in, or the two she sails between and when she arrives;
              then one bill a good aboard: its units, what she paid, and what it sells for where it is bound (HoldBills.tsx) */}
          {fleetOf && <FleetWhere fleet={fleetOf} from={row.from} etaMs={row.bar?.toMs ?? null} />}
          {fleetOf && <HoldBills fleet={fleetOf} />}
          {row.captain && <Row mark={<Icon name="captain" size={20} className="text-accent" />} label={row.captain.name} value={<span className="text-t-caption text-ink-muted">{row.captain.grade}</span>} />}
          {(rate.coin !== null || rate.goods !== null || rate.xp !== null) && (
            <Row
              label={t('corp.hourly')}
              value={
                <span className="flex items-center gap-3 tabular-nums" data-testid="corp-sheet-rates" data-basis={row.rates?.basis} data-per-hour={row.rates?.perHour ?? undefined} data-xp-hour={row.rates?.xpPerHour ?? undefined}>
                  {rate.coin !== null && <span className={(row.rates?.perHour ?? 0) < 0 ? 'text-danger' : 'text-success'}>{rate.coin}</span>}
                  {rate.goods !== null && <span>{rate.goods}</span>}
                  {rate.xp !== null && <span className="text-ink-muted">{rate.xp}</span>}
                </span>
              }
            />
          )}
          {runNet !== null && (
            <Row
              label={t('corp.aRun')}
              value={
                <span className="flex items-center gap-2 tabular-nums" data-testid="corp-sheet-run" data-net={runNet} data-interval={runTime ?? undefined}>
                  <span className={runNet < 0 ? 'text-danger' : 'text-success'}>{formatDucatsDelta(runNet)}</span>
                  {runTime !== null && <span className="text-ink-muted">{formatRealShort(runTime * 1000)}</span>}
                </span>
              }
            />
          )}
          {/* HER RUN'S BILL (owner 2026-12-07): in port, the quote of her next run as Assign draws it (bought where at what price, sold
              where at what price, the upkeep, the profit). Under way no run is quoted: her cargo's bills above say what is aboard, what
              she paid and what it sells for, and the rows above say what one run of hers leaves. */}
          {sheetBill && <RunBill bill={sheetBill} className="border-b border-hairline py-2" testid="corp-sheet-bill" />}
          {fleetOf?.totals && (
            <Row label={t('corp.wagesDay')} value={<span className="tabular-nums" data-testid="corp-sheet-wages" data-wages={fleetOf.totals.wages_day}>{t('corp.aDay', { n: formatDucats(Math.round(fleetOf.totals.wages_day)) })}</span>} />
          )}
          {crew && (
            <Row label={t('corp.crew')} value={<span className="tabular-nums" data-testid="corp-sheet-crew" data-aboard={crew.aboard} data-max={crew.max}>{`${formatInt(crew.aboard)} / ${formatInt(crew.max)}`}</span>} />
          )}
          {[...row.tally, ...row.figures].map((f) => {
            const w = figureWord(f)
            return <Row key={f.key} label={t(w.word)} value={<span className="tabular-nums">{w.text}</span>} />
          })}
          {last && lastAt !== null && last.ok && last.to && last.from !== last.to && (
            <Row
              label={t('corp.last')}
              value={last.profit !== undefined ? <Figure tone={last.profit < 0 ? 'danger' : 'success'} value={formatDucatsDelta(last.profit)} /> : undefined}
              data-testid="corp-sheet-last"
            >
              <span className="block break-words text-t-caption text-ink-faint">
                {[last.good ? names.good(last.good) : null, last.from ? `${names.port(last.from)} → ${names.port(last.to)}` : names.port(last.to), formatRelative(lastAt, nowMs)].filter(Boolean).join(' · ')}
              </span>
            </Row>
          )}
          {row.kind === 'fleet' && <RoundCard fleet={worker} nowMs={nowMs} />}
          {row.kind === 'fleet' && <FleetRoles fleet={worker} />}
          {/* 0498, 0516: a job that waits (not stopped) says why, in the server's words */}
          {row.wait && !row.why && (
            <Note tone="neutral" data-testid="corp-sheet-wait" data-wait={row.wait.code}>
              {sentenceCase(row.wait.sentence)}
            </Note>
          )}
          {row.why && (
            <Note tone="danger" data-testid="corp-sheet-why">
              {row.why}
            </Note>
          )}
          {/* 0499: the one press that mends it (Repair at the server's price, Storage); a leg too far is mended by Change, below */}
          {row.fix !== null && row.fix !== 'assign' && (
            <div className="mt-2 flex flex-col gap-2">
              <WorkerFixButton fix={row.fix} worker={worker} className="w-full" />
            </div>
          )}
          <div className="mt-2 min-h-6">
            {refusal && (
              <Note tone="danger" code={refusal.code} figures={refusal.figures} data-testid="corp-sheet-refusal">
                {refusal.sentence}
              </Note>
            )}
          </div>
          <div className={`mt-2 grid gap-2 ${row.kind === 'fleet' ? 'grid-cols-3' : 'grid-cols-2'}`}>
            <Button variant="primary" disabled={!row.assignable || (worker === PARTY && row.state !== 'idle')} onClick={() => {
              openHq({ sheet: 'assign', worker })
              // Assign takes this sheet's place: it is read from its head (foldPlace.ts showFoldHead)
              showFoldHead('[data-testid="hq-sheet-assign"]')
            }} {...FOLD} data-testid="corp-sheet-change">
              {row.state === 'idle' || (row.kind === 'fleet' && !job) ? t('corp.assign') : t('corp.change')}
              <FoldMark />
            </Button>
            <Button variant="secondary" busy={busy || (pending && worker !== PARTY)} disabled={busy || pending || !stoppable} onClick={stop} data-testid="corp-sheet-stop">
              {t('corp.stop')}
            </Button>
            {row.kind === 'fleet' && (
              <Button variant="secondary" onClick={() => openHq({ sheet: 'fleet', fleet: worker })} {...FOLD} data-testid="corp-sheet-ship">
                {t('corp.ship')}
                <FoldMark />
              </Button>
            )}
          </div>
        </div>
      )}
    </DetailPage>
  )
}
