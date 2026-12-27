import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { CHART_CHROME, PlaceLine } from '../chart'
import { Button, Chip, FigurePair, Icon, KEEP_WORDS_CLASS, Note, Row, Switch, Tray } from '../components/ui'
import { FleetLineText } from '../components/fleet'
import { fleetCargoByCode, fleetLine } from '../domain/fleet'
import { cityRefuses, fillsHold, KEEP_ALL, planCosts, planDeals, planFigures, planSales, repeatJob, SELL_ALL, stopLines, type KnownPrice, type StopChoice } from '../domain/route'
import { SeaPointEntry } from '../features/map/SeaPointEntry'
import { SendArmadaRow } from '../features/map/SendArmadaRow'
import { formatInt, formatRealShort, formatVoyageDays, pointLabel, voyageDaysToRealMs } from '../lib/format'
import { useT } from '../lib/i18n'
import type { FleetView, PortPriceRow } from '../lib/rpc'
import { useArmadas } from '../live/armadas'
import { MakeReady } from '../live/MakeReady'
import { RaidOrder } from '../live/RaidOrder'
import { shutWord } from '../live/route/routeWords'
import { StormOrder, type StormLeg } from '../live/StormOrder'
import type { RouteBuilder } from '../live/route/useRouteBuilder'
import { litAway, setFleetJob, useAwayReport, useJobEdits } from '../live/useAwayReport'
import { useSaleTotals } from '../live/useWeek'
import { portNameOf, useWorld } from '../live/worldStore'
import { shown } from './launchList'
import { useShellState } from './shellState'
import { FaceOf, FindCity, Refused, SendLines, StopMark, StopRow } from './SendFaces'
import { useFirstSail } from './useFirstSail'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// WHAT STANDS IN THE SEND TRAY (UX plan 2026-12-15 §3; the tray itself: ./RouteSheet.tsx, its faces and rows: ./SendFaces.tsx)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
//     Send Gaivota                                  ✕
//     Now  Lisbon                                   ›      a stop pressed opens its lines in the same tray:
//     1    Porto · 2 days          Sell all         ›      Sell chips and Buy rows (¼ ½ Max), at the prices she knows
//     2    Bordeaux · 5 days       Sell all         ›
//     Add stop                                      ›      Find city, or a point of open sea (the last stop)
//     ─────────────────────────────────────────────
//     Time      Hold      Planned
//     Undo      Repeat    Sail
//
// NOTHING IS WORKED OUT HERE. The route, its courses and its send are the one builder's (live/route/useRouteBuilder.ts); what a stop
// sells, the figures and the repeated job are domain/route/weekPlan.ts's; whether she may leave the quay is the real SAIL run dry
// (./useFirstSail.ts). Nothing is suggested: the figures are only what she chose, at prices she knows.
//
// THE TRAY IS OF ONE HEIGHT. Its three faces (the stops, one stop's lines, Add stop) take each other's place inside it and its foot never
// moves, so no press moves the Map, the page or Sail.

/** The key of where she lies now among what she chose per stop (a kept stop's `id` starts at 1). */
const HERE = 0

type Face = { kind: 'stops' } | { kind: 'add' } | { kind: 'stop'; id: number }
const STOPS: Face = { kind: 'stops' }

export function SendEmpty({ onClose }: { onClose: () => void }) {
  const t = useT()
  return (
    <SendFrame title={t('map.sendTitle')} onClose={onClose}>
      <Note tone="neutral">{t('map.noFleetsYet')}</Note>
    </SendFrame>
  )
}

function SendFrame({
  title,
  foot,
  onClose,
  children,
  ...rest
}: {
  title: ReactNode
  foot?: ReactNode
  onClose: () => void
  children: ReactNode
  'data-fleet-id'?: string
  'data-kept'?: number
  'data-judged'?: boolean
  'data-blocked'?: boolean
}) {
  return (
    <Tray mode="over" detent="half" onDetentChange={(next) => next === 'closed' && onClose()} title={title} action={foot} data-testid="send-sheet" {...rest} {...CHART_CHROME}>
      {children}
    </Tray>
  )
}

export function SendBody({ fleet, route, onPick, onClose }: { fleet: FleetView; route: RouteBuilder; onPick: (id: string) => void; onClose: () => void }) {
  const t = useT()
  const fleets = useWorld((s) => s.fleets)
  const portByCode = useWorld((s) => s.portByCode)
  const goodByCode = useWorld((s) => s.goodByCode)
  const planWeek = useWorld((s) => s.planWeek)
  const armadas = useArmadas().armadas
  const jobsLit = litAway(useAwayReport().view) !== null
  const jobRefused = useJobEdits((s) => s.refused[fleet.id] ?? null)
  const sail = useFirstSail(fleet, route)
  const [face, setFace] = useState<Face>(STOPS)
  const [choices, setChoices] = useState<Readonly<Record<number, StopChoice>>>({})
  const [rows, setRows] = useState<Readonly<Record<number, readonly PortPriceRow[] | null>>>({})
  const onRows = useCallback((id: number, r: readonly PortPriceRow[] | null) => setRows((all) => (all[id] === r ? all : { ...all, [id]: r })), [])
  const [repeatOn, setRepeatOn] = useState(false)
  const [setting, setSetting] = useState(false)
  const [keeping, setKeeping] = useState(false)
  const [tried, setTried] = useState(false)

  // HER STOPS: where she lies (what she sells and buys there runs before the first SAIL), then every kept stop
  const here = fleet.status === 'DOCKED' ? route.start : null
  const lead = here === null ? 0 : 1
  const stops = useMemo(() => [...(here === null ? [] : [{ id: HERE, code: here, via: false, keep: true }]), ...route.stops], [here, route.stops])
  const codes = useMemo(() => stops.map((s) => s.code), [stops])
  // every stop she taps sells all she carries; a call on the way, a delivery's stop and the quay she leaves sell nothing until she says so
  const chosen = useMemo(() => stops.map((s) => choices[s.id] ?? (s.via || s.keep ? KEEP_ALL : SELL_ALL)), [stops, choices])
  const choose = (id: number, c: StopChoice) => setChoices((all) => ({ ...all, [id]: c }))

  const aboardUnits = useMemo(() => fleetCargoByCode(fleet), [fleet])
  // a good the city refuses is never sold there by default: that one order refused would take the rest of the route with it. A good
  // its price list does not name is sold there at a price she does not know yet (domain/route `cityRefuses`: the server's one rule)
  const refuses = useCallback((i: number, g: string) => cityRefuses(portByCode[codes[i]]?.culture, goodByCode[g]?.culture_mask), [portByCode, goodByCode, codes])
  const { deals, into } = useMemo(() => planDeals(chosen, aboardUnits, refuses), [chosen, aboardUnits, refuses])
  const bulk = useCallback((g: string) => goodByCode[g]?.bulk ?? 1, [goodByCode])
  const aboard = useMemo(
    () => Object.fromEntries(Object.entries(aboardUnits).filter(([, n]) => n > 0).map(([g, n]) => [g, { units: n, paid: fleet.cargo_basis[g] ?? null }])),
    [aboardUnits, fleet.cargo_basis],
  )
  const prices = useMemo(
    () =>
      stops.map((s) => {
        const known = rows[s.id]
        return known ? Object.fromEntries(known.map((r): [string, KnownPrice] => [r.good, { buy: r.buy, sell: r.sell }])) : null
      }),
    [stops, rows],
  )
  // WHAT EACH SALE PAYS IS THE SERVER'S (0589: a city pays less for a good the more of it was sold there this week): asked for the plan's
  // sales, answered in their order; an answer for other units is not this plan's and is not used
  const sales = useMemo(() => planSales(codes, deals, into), [codes, deals, into])
  // WHEN SHE ARRIVES AT EACH STOP, as the plan's judged legs say (0599): a world event's price is counted only for a sale she lands
  // while it runs. In whole minutes from now, so the question is the same from one second to the next; unknown until the legs are judged
  const arriveIn = useMemo(() => {
    const legs = route.served
    if (legs === null) return null
    let s = 0
    return stops.map((_, i) => {
      if (i < lead) return 0
      const days = legs[i - lead]?.days
      if (days == null) return null
      s += voyageDaysToRealMs(days) / 1000
      return Math.round(s / 60) * 60
    })
  }, [route.served, stops, lead])
  // WHAT THE SERVER NEEDS TO TELL A SALE'S NET (0600): the lot's cost and her cargo at that stop (the plan's own figures), and the
  // sea-days of the legs sailed to it (the server's own quote of each leg). Handed only once every leg to that stop is judged.
  const costs = useMemo(() => planCosts(deals, prices, aboard), [deals, prices, aboard])
  const asks = useMemo(
    () =>
      sales.map(({ stop, port, good, units }) => {
        const cost = costs.cost[`${stop}:${good}`]
        const legs = stop < lead ? [] : (route.served?.slice(0, stop - lead + 1).map((l) => l.days) ?? null)
        const told = cost != null && legs !== null && legs.every((d): d is number => d != null)
        return {
          port,
          good,
          units,
          ...(arriveIn?.[stop] != null ? { in_s: arriveIn[stop] } : {}),
          ...(told ? { cost, stop, hold: costs.hold[stop] ?? 0, legs: legs as number[] } : {}),
        }
      }),
    [sales, arriveIn, costs, route.served, lead],
  )
  const { sales: totals, waiting } = useSaleTotals(fleet.id, asks)
  const lot = useCallback(
    (stop: number, good: string, units: number) => {
      const n = sales.findIndex((s) => s.stop === stop && s.good === good)
      const told = n < 0 ? undefined : totals?.[n]
      return told && told.port === sales[n].port && told.good === good && told.units === units ? told.total : null
    },
    [sales, totals],
  )
  // PLANNED IS WHAT EARNED WILL BE (0600): where the server told a sale's net (its tax, wages and dock fee off, by the sale's own rule)
  const net = useCallback(
    (stop: number, good: string, units: number) => {
      const n = sales.findIndex((s) => s.stop === stop && s.good === good)
      const told = n < 0 ? undefined : totals?.[n]
      return told && told.port === sales[n].port && told.good === good && told.units === units ? (told.net ?? null) : null
    },
    [sales, totals],
  )
  /** A unit's price in the plan's own sale, by the same answer: for a good the city's list does not name (she plans to buy it on the way). */
  const unit = (stop: number, good: string) => {
    const units = into[stop]?.[good] ?? 0
    const total = lot(stop, good, units)
    const live = totals?.find((x) => x.port === codes[stop] && x.good === good)?.live ?? false
    return total === null || units <= 0 ? null : { unit: Math.round(total / units), live }
  }
  const figures = useMemo(() => planFigures(deals, prices, aboard, bulk, lot, net), [deals, prices, aboard, bulk, lot, net])
  // THE TRIPS A STORM CAN MEET (0597): one a harbour she sails for, each with the cargo she carries on it at what it cost (what she
  // holds, less what she sells on the way, plus what she buys at the prices she knows). Her next trip is counted from where she is
  // (the server knows, and adds her hold itself: it is handed what she buys where she lies); a later one from the stop before it.
  const stormLegs = useMemo((): StormLeg[] => {
    const held = new Map<string, { units: number; paid: number }>()
    for (const [g, a] of Object.entries(aboard)) held.set(g, { units: a.units, paid: a.paid ?? 0 })
    const worth = () => Math.round([...held.values()].reduce((n, h) => n + h.units * h.paid, 0))
    // a trip's real seconds, as the server quoted its leg (null until it has)
    const secs = (k: number) => {
      const days = route.served?.[k]?.days
      return days == null ? null : voyageDaysToRealMs(days) / 1000
    }
    const legs: StormLeg[] = here === null && codes.length > 0 ? [{ from: null, to: codes[0], cargo: 0, secs: secs(0) }] : []
    deals.forEach((d, i) => {
      let bought = 0
      for (const g of d.sell) held.delete(g)
      for (const [g, n] of Object.entries(d.buy)) {
        if (n <= 0) continue
        const price = prices[i]?.[g]?.buy ?? 0
        const h = held.get(g)
        held.set(g, { units: (h?.units ?? 0) + n, paid: h ? (h.units * h.paid + n * price) / (h.units + n) : price })
        bought += n * price
      }
      if (i + 1 >= codes.length) return
      // the leg that ends at stop i + 1 is the served leg i + 1 - lead (the stop she lies at has none)
      const k = i + 1 - (here === null ? 0 : 1)
      legs.push(i === 0 && here !== null ? { from: null, to: codes[1], cargo: Math.round(bought), secs: secs(k) } : { from: codes[i], to: codes[i + 1], cargo: worth(), secs: secs(k) })
    })
    return legs
  }, [here, codes, deals, prices, aboard, route.served])
  const tunsIn = (held: Readonly<Record<string, number>>) => Object.entries(held).reduce((n, [g, u]) => n + u * bulk(g), 0)
  const capacity = Math.round((fleet.free_hold + tunsIn(aboardUnits)) * 10) / 10
  /** The most of a good that still fits at a stop: the hold, less what she keeps aboard there and the other goods she buys there. */
  const room = (i: number, g: string) => {
    const keeps = Object.fromEntries(Object.entries(into[i]).filter(([x]) => !deals[i].sell.includes(x)))
    const others = Object.fromEntries(Object.entries(deals[i].buy).filter(([x]) => x !== g))
    return Math.max(0, Math.floor((capacity - tunsIn(keeps) - tunsIn(others)) / bulk(g) + 1e-6))
  }

  const name = (code: string) => portNameOf(portByCode, code)
  const served = route.served
  const judged = route.kept.length === 0 || served !== null
  // PLANNED IS SHOWN WHEN IT IS KNOWN: until the legs are judged and the sales answered, the sum has no tax, wages or dock fee in it and
  // stands too high. The last known figure stands, dimmed, and Sail waits, so the plan the server keeps is never that sum
  const known = judged && !waiting
  const [lastPlanned, setLastPlanned] = useState<number | null>(null)
  if (known && !Object.is(lastPlanned, figures.planned)) setLastPlanned(figures.planned)
  const planned = known ? figures.planned : lastPlanned
  const days = judged ? (served ?? []).reduce((n, l) => n + (l.days ?? 0), 0) + (route.sea ? (route.seaLeg?.days ?? 0) : 0) : null
  const anywhere = route.kept.length > 0 || route.sea !== null
  const stuck = typeof sail.first === 'object' ? sail.first : null

  // ONE REPEAT: the fleet job the server runs again (0481 `fixed`): one good bought at one stop and sold at a later one, nothing else
  // THE SWITCH STANDS FOR ANY PLAN. On over a plan the server cannot run again, the status line says what Repeat takes and Sail waits:
  // she is never sent once under a switch that says "again".
  // EVERY RUN BUYS WHAT SHE PLANNED (0601): the job carries her units, unless she planned the WHOLE hold of it: then it stays "all", and
  // a bigger ship later still fills. Max beside other cargo is the room that was left, not the hold: its units are kept, or the next
  // run, her hold empty by then, would buy more than she planned
  const job = jobsLit && route.sea === null && route.kept.length > 0 ? repeatJob(codes, deals, (_, g, n) => fillsHold(n, Math.floor(capacity / bulk(g) + 1e-6))) : null
  const repeating = repeatOn && job !== null
  const noRepeat = jobsLit && repeatOn && job === null
  const ready = anywhere && known && !route.blocked && !noRepeat && (repeating || sail.first === 'ok')
  const press = async () => {
    if (keeping) return
    let ok: boolean
    if (repeating && job) {
      setTried(true)
      setSetting(true)
      ok = await setFleetJob(fleet.id, 'fixed', job, fleet.id, { changed: true })
      setSetting(false)
    } else {
      const lines = stopLines(deals)
      ok = await route.final(lines.slice(lead), lead ? lines[0] : [])
    }
    if (!ok) return
    // HER PLAN IS KEPT ON THE SERVER (0584): her stops and her Planned figure, read back by HQ and "Last week" on any device. She has
    // sailed either way; a plan the server would not keep says so on the shell's refusal line. The tray goes when it is kept, so a
    // page left at once does not leave the plan behind.
    if (route.kept.length > 0) {
      setKeeping(true)
      await planWeek(fleet.id, codes, figures.planned)
      setKeeping(false)
    }
    onClose()
  }

  // ONE LINE SAYS WHY NOT, the last press's answer first
  const saidWord = { seaLast: t('map.sendSeaLast'), max: t('map.sendMax', { n: route.kept.length }), land: t('map.seaLand'), shut: t('map.seaShut') }
  const shutLeg = served?.find((l) => l.shut !== null) ?? null
  const why =
    route.refusal ??
    (tried && !setting && jobRefused ? jobRefused.sentence : null) ??
    (route.said ? saidWord[route.said] : null) ??
    (shutLeg ? `${name(shutLeg.to)}: ${shutWord(t, shutLeg)}` : route.blocked ? t('map.routeNoWater') : null) ??
    (noRepeat ? t('week.repeatNeeds') : null) ??
    (stuck ? (stuck.refused?.sentence ?? t('map.silent')) : null)
  const note = !anywhere ? t('map.routeTap') : route.sea !== null ? t('map.sendSeaLast') : fleet.queue.length > 0 ? t('map.sendReplaces', { n: fleet.queue.length }) : figures.cost > 0 ? t('week.cost', { n: formatInt(figures.cost) }) : ''

  const open = face.kind === 'stop' ? stops.findIndex((s) => s.id === face.id) : -1
  const listed = face.kind === 'stops' || (face.kind === 'stop' && open < 0)

  const foot = (
    <div className="flex flex-col gap-1.5 border-t border-hairline pt-1.5">
      <p className={`${KEEP_WORDS_CLASS} min-h-[1lh] text-t-caption ${why ? 'text-warning' : 'text-ink-muted'}`} role="status" data-testid="send-status" data-why={why ? '' : undefined}>
        {why ?? note}
      </p>
      <div className="grid grid-cols-3 gap-2" data-testid="week-figures" data-repeat={job ? (job.units ?? 'all') : undefined} data-planned={known ? figures.planned : undefined} data-cost={figures.cost} data-lots={totals ? totals.filter((x) => x.total !== null).length : undefined} data-nets={totals ? totals.filter((x) => x.net != null).length : undefined}>
        <FigurePair
          label={t('week.time')}
          value={
            !anywhere ? (
              formatRealShort(0)
            ) : days === null ? (
              '…'
            ) : (
              <span data-testid="map-send-passage" data-days={days} data-real-ms={Math.round(voyageDaysToRealMs(days))}>
                {formatRealShort(voyageDaysToRealMs(days))}
              </span>
            )
          }
        />
        <FigurePair label={t('week.hold')} value={`${formatInt(figures.tuns)} / ${formatInt(capacity)}`} tone={figures.tuns > capacity ? 'danger' : undefined} />
        <FigurePair label={t('week.planned')} value={planned === null ? '…' : <span className={known ? undefined : 'opacity-50'}>{`${planned > 0 ? '+' : ''}${formatInt(planned)}`}</span>} tone={planned !== null && planned > 0 ? 'success' : undefined} />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Button onClick={route.undo} disabled={!anywhere || route.sending} data-testid="send-undo">
          {t('map.routeUndo')}
        </Button>
        {/* dark (standing jobs not open), its place is held */}
        {jobsLit ? (
          <Switch on={repeatOn} onChange={setRepeatOn} data-testid="week-repeat">
            {t('week.repeat')}
          </Switch>
        ) : (
          <span />
        )}
        <Button variant="primary" onClick={() => void press()} disabled={!ready} busy={route.sending || setting || keeping} data-testid="map-send-ratio-send" data-confirm="">
          {t('map.routeSail')}
        </Button>
      </div>
    </div>
  )

  return (
    <SendFrame
      title={<span className="block break-words">{`${t('map.sendTitle')} ${fleet.name}`}</span>}
      foot={foot}
      onClose={onClose}
      data-fleet-id={fleet.id}
      data-kept={route.kept.length}
      data-judged={served !== null || undefined}
      data-blocked={route.blocked || undefined}
    >
      {/* the stops stay mounted behind the other two faces: each row reads its city's prices for the figures below */}
      <div className={listed ? 'flex min-w-0 flex-col' : 'hidden'} data-testid="send-stops">
        {fleets.length > 1 && (
          <div className="flex flex-wrap gap-2 pb-2" role="group" aria-label={t('map.yourFleets')} data-testid="map-send-fleets">
            {fleets.map((f) => (
              <Chip key={f.id} on={f.id === fleet.id} onClick={() => onPick(f.id)} data-testid={`send-fleet-${f.id}`}>
                {f.name}
              </Chip>
            ))}
          </div>
        )}
        {here === null && <SendNow fleet={fleet} />}
        {stops.map((s, i) => {
          const leg = i < lead ? null : (served?.[i - lead] ?? null)
          const { sell, buy } = deals[i]
          const bought = Object.values(buy).reduce((n, x) => n + x, 0)
          return (
            <StopRow
              key={s.id}
              id={s.id}
              code={s.code}
              mark={i < lead ? t('week.now') : String(i + 1 - lead)}
              days={leg?.days ?? null}
              shut={leg?.shut ? shutWord(t, leg) : null}
              does={[
                s.via ? t('map.sendVia') : null,
                sell.length === 0 ? null : sell.length === Object.keys(into[i]).length ? t('week.sellAll') : t('week.sellN', { n: sell.length }),
                bought > 0 ? t('week.buyN', { n: formatInt(bought) }) : null,
              ]
                .filter(Boolean)
                .join(' · ')}
              onOpen={() => setFace({ kind: 'stop', id: s.id })}
              onRows={onRows}
            />
          )
        })}
        {route.sea && (
          <Row
            mark={<StopMark>{String(route.kept.length + 1)}</StopMark>}
            label={
              <span>
                {pointLabel(route.sea)}
                {route.seaLeg?.days != null && <span className="ml-2 text-t-caption text-ink-muted">{formatVoyageDays(route.seaLeg.days)}</span>}
              </span>
            }
            value={<span className="text-t-caption text-ink-muted">{t('map.openSea')}</span>}
            data-testid="send-stop-sea"
          />
        )}
        <Row mark={<Icon name="plus" size={18} className="text-accent" />} label={t('map.sendAdd')} tone="accent" chevron hairline={false} onClick={() => setFace({ kind: 'add' })} data-testid="send-add" />
        {figures.unknown > 0 && <p className="pb-2 text-t-caption text-ink-muted">{t('week.unknown', { n: figures.unknown })}</p>}
        {/* 0597: what a storm would cost this cargo, and her fleet's standing answer to it (dark, or in her first quests: nothing) */}
        {shown('seaOrders') && stormLegs.length > 0 && <StormOrder fleetId={fleet.id} legs={stormLegs} className="border-t border-hairline" />}
        {/* WHAT SHE LACKS to leave the quay, each with its press */}
        {stuck?.refused && <Refused refusal={stuck.refused} fixes={sail.fixes} busy={sail.busy} />}
        {stuck && fleet.port !== null && <MakeReady fleetId={fleet.id} onDone={sail.again} quiet />}
        {/* parts the launch list hides (app/launchList.ts): an armada sent as one, the order when raiders close */}
        {shown('armadas') &&
          route.kept.length === 1 &&
          route.sea === null &&
          armadas.map((a) => <SendArmadaRow key={a.id} armada={a} dest={{ kind: 'port', code: route.kept[0], name: name(route.kept[0]) }} open />)}
        {shown('combat') && <RaidOrder fleetId={fleet.id} />}
      </div>
      {face.kind === 'add' && (
        <FaceOf title={t('map.sendAdd')} onBack={() => setFace(STOPS)}>
          <FindCity
            fleet={fleet}
            onPick={(code) => {
              route.add(code)
              setFace(STOPS)
            }}
          />
          <SeaPointEntry
            onPoint={(at) => {
              route.setSea(at)
              setFace(STOPS)
            }}
          />
          <p className="pb-2 text-t-caption text-ink-muted" data-testid="send-sea-last">
            {t('map.sendSeaLast')}
          </p>
        </FaceOf>
      )}
      {open >= 0 && (
        <FaceOf key={stops[open].id} title={name(codes[open])} onBack={() => setFace(STOPS)}>
          <SendLines
            rows={rows[stops[open].id] ?? null}
            holds={Object.keys(into[open]).sort()}
            refuses={(g) => refuses(open, g)}
            sells={deals[open].sell}
            told={(g) => unit(open, g)}
            buys={deals[open].buy}
            room={(g) => room(open, g)}
            onSell={(g) => {
              const was = chosen[open]
              const kept = was.keep === 'all' ? Object.keys(into[open]) : was.keep
              choose(stops[open].id, { ...was, keep: kept.includes(g) ? kept.filter((x) => x !== g) : [...kept, g] })
            }}
            onBuy={(g, n) => {
              const buy = { ...chosen[open].buy, [g]: n }
              if (n <= 0) delete buy[g]
              choose(stops[open].id, { ...chosen[open], buy })
            }}
          />
        </FaceOf>
      )}
    </SendFrame>
  )
}

/** WHERE SHE IS NOW, when she is not in a city the route can start from: the one line every screen prints for her (domain/fleet
 *  `fleetLine`), each place in it a link. A part of its own, so the clock it reads redraws this row and nothing else of the tray. */
function SendNow({ fleet }: { fleet: FleetView }) {
  const t = useT()
  const { nowMs } = useShellState()
  const portByCode = useWorld((s) => s.portByCode)
  const now = fleetLine(fleet, (code) => portNameOf(portByCode, code), nowMs)
  return <Row tone="muted" mark={<StopMark>{t('week.now')}</StopMark>} label={<FleetLineText line={<PlaceLine parts={now.parts} />} battle={now.battle} notes={now.notes} fleetId={fleet.id} />} data-testid="send-now" />
}
