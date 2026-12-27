import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { CHART_CHROME, PlaceLine, squareAt } from '../chart'
import { Button, Chip, FigurePair, Icon, KEEP_WORDS_CLASS, Note, Row, Switch, Tray } from '../components/ui'
import { FleetLineText } from '../components/fleet'
import { fleetCargoByCode, fleetHoldTotal, fleetLine } from '../domain/fleet'
import { cityRefuses, fillsHold, KEEP_ALL, planCosts, planDeals, planFigures, planSales, quayMoved, repeatJob, SELL_ALL, stopLines, type KnownPrice, type QuayLeft, type StopChoice } from '../domain/route'
import { SeaPointEntry } from '../features/map/SeaPointEntry'
import { SendArmadaRow } from '../features/map/SendArmadaRow'
import { formatInt, formatOfTotal, formatRealShort, formatVoyageDays, instantMs, pointLabel, voyageDaysToRealMs } from '../lib/format'
import { properName, useT } from '../lib/i18n'
import type { FleetView, PlanBuy, PlanStep, PortPriceRow } from '../lib/rpc'
import { useArmadas } from '../live/armadas'
import { MakeReady } from '../live/MakeReady'
import { RaidOrder } from '../live/RaidOrder'
import { shutSentence, shutWord } from '../live/route/routeWords'
import { StormOrder, type StormLeg } from '../live/StormOrder'
import type { KeptStop, RouteBuilder } from '../live/route/useRouteBuilder'
import { litAway, setFleetJob, useAwayReport, useJobEdits } from '../live/useAwayReport'
import { useMapSquares } from '../live/useMapSquares'
import { usePlanBuys, useSaleTotals } from '../live/useWeek'
import { buyWhy, capWhy, withWhy } from '../live/buyWhy'
import { portNameOf, useWorld } from '../live/worldStore'
import { shown } from './launchList'
import { useShellState } from './shellState'
import { FaceOf, FindCity, Refused, Sailed, SendLines, StopMark, StopRow } from './SendFaces'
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

/** How long a press on Sail is held for the plan's figures before it is given up, and says so. */
const HELD_MS = 20_000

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
  const [stormSlot, setStormSlot] = useState<HTMLElement | null>(null)

  // HER STOPS: where she lies (what she sells and buys there runs before the first SAIL), then every kept stop
  const here = fleet.status === 'DOCKED' ? route.start : null
  const lead = here === null ? 0 : 1
  const stops = useMemo(() => [...(here === null ? [] : [{ id: HERE, code: here, via: false, keep: true }]), ...route.stops], [here, route.stops])
  const codes = useMemo(() => stops.map((s) => s.code), [stops])
  // every stop she taps sells all she carries; a call on the way, a delivery's stop and the quay she leaves sell nothing until she says so
  const chosen = useMemo(() => stops.map((s) => choices[s.id] ?? (s.via || s.keep ? KEEP_ALL : SELL_ALL)), [stops, choices])
  const choose = (id: number, c: StopChoice) => setChoices((all) => ({ ...all, [id]: c }))

  // WHAT SHE PLANNED IS NEVER DROPPED WITHOUT A WORD (the play-test of 2026-12-28, 2 of 2: while she planned, her 60 s in port ran
  // out and she left on her old order; the stop where she lay went from the tray with its buys, silently, Sail stayed lit, and it
  // sent her empty for 14 minutes). The tray is hers while she sails, so:
  //   SHE LEFT THE QUAY with something chosen there (a buy, a sale): the choice is HELD (`left`), one sentence says she has sailed
  //     and what is not bought or sold now, and Sail waits for her word: Turn back (the city she left is her first stop again, with
  //     what she chose there: the plan as she made it) or Go on (the plan without it). No port is held for her on the server.
  //   SHE MADE HER FIRST STOP while the tray stood open: the builder takes that stop off the list (she lies there), and what she
  //     chose at it is now what she does where she lies, before the first SAIL: it was dropped the same silent way.
  //   The rule is domain/route/quay.ts `quayMoved`; here it is only kept. Derived from the last render (as `fits` and `lastPlanned`
  //   below), never by an effect: her own state only.
  const [lay, setLay] = useState<{ here: string | null; first: KeptStop | null }>({ here, first: route.stops[0] ?? null })
  const [left, setLeft] = useState<QuayLeft | null>(null)
  const firstStop = route.stops[0] ?? null
  if (lay.here !== here) {
    const moved = quayMoved(lay.here, here, lay.first, choices, left, HERE)
    setChoices(moved.choices)
    setLeft(moved.left)
    setLay({ here, first: firstStop })
    // the stops' face, where her two answers stand
    if (moved.left !== null && moved.left !== left) setFace(STOPS)
  } else if ((lay.first?.id ?? null) !== (firstStop?.id ?? null)) setLay({ here, first: firstStop })

  const aboardUnits = useMemo(() => fleetCargoByCode(fleet), [fleet])
  // a good the city refuses is never sold there by default: that one order refused would take the rest of the route with it. A good
  // its price list does not name is sold there at a price she does not know yet (domain/route `cityRefuses`: the server's one rule)
  const refuses = useCallback((i: number, g: string) => cityRefuses(portByCode[codes[i]]?.culture, goodByCode[g]?.culture_mask), [portByCode, goodByCode, codes])
  // WHAT SHE ASKED FOR, AND WHAT WILL REALLY FIT (0603). Her wish is what the stepper shows and what is sent (`BUY <good> UPTO <n>`: she
  // buys what her coin, her hold, the stock and the day's limit allow, and sails on). The figures below count what the server says
  // fits (world.plan_buys, the one measure Trade's Max reads), so Planned is what will really happen; a wish not yet answered counts whole.
  const wish = useMemo(() => planDeals(chosen, aboardUnits, refuses), [chosen, aboardUnits, refuses])
  const [fits, setFits] = useState<readonly { stop: number; ask: PlanBuy }[]>([])
  const fitOf = useCallback(
    (stop: number, good: string, units: number) => fits.find((x) => x.stop === stop && x.ask.good === good && x.ask.units === units)?.ask ?? null,
    [fits],
  )
  const fitted = useMemo(
    () =>
      chosen.map((c, i) => ({
        ...c,
        buy: Object.fromEntries(
          Object.entries(c.buy)
            .map(([g, n]): [string, number] => [g, Math.min(n, fitOf(i, g, Math.floor(n))?.fit ?? n)])
            .filter(([, n]) => n > 0),
        ),
      })),
    [chosen, fitOf],
  )
  const { deals, into } = useMemo(() => planDeals(fitted, aboardUnits, refuses), [fitted, aboardUnits, refuses])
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
  // REPEAT SELLS PLAIN (0605): the job the server runs again (0481 `fixed`) does not deliver a city's ship job, so while Repeat is on
  // no sale is asked with `deliver` and Planned is the plain sale. Her choice is kept: it counts again when Repeat is off.
  const plainRepeat = jobsLit && repeatOn
  const sales = useMemo(
    () => planSales(codes, deals, into).map((s) => (plainRepeat && s.deliver ? { stop: s.stop, port: s.port, good: s.good, units: s.units } : s)),
    [codes, deals, into, plainRepeat],
  )
  // WHEN SHE ARRIVES AT EACH STOP, as the plan's judged legs say (0599): a world event's price is counted only for a sale she lands
  // while it runs. In whole minutes from now, so the question is the same from one second to the next; unknown until the legs are judged
  // THE TIME IS FOR THE LOAD SHE CARRIES (0606): each leg is asked with the tons of goods her plan carries on it (what she carries
  // into the stop it ends at), so its time is the one it will take, not the time of the hold she has while she plans (a full hold
  // sails a third longer than an empty one: the play-test's 47 minutes that took 64). Said once her plan rests, as the storm's line
  // is asked; the times that stand meanwhile are for the load before (`timed` is false, Planned dims and Sail waits).
  const legLoads = useMemo(
    () => stops.slice(lead).map((_, k) => Math.round(Object.entries(into[k + lead] ?? {}).reduce((n, [g, u]) => n + u * (goodByCode[g]?.bulk ?? 1), 0) * 10) / 10),
    [stops, lead, into, goodByCode],
  )
  const loadsKey = legLoads.join(',')
  const setLoads = route.setLoads
  useEffect(() => {
    const id = window.setTimeout(() => setLoads(loadsKey === '' ? [] : loadsKey.split(',').map(Number)), 300)
    return () => window.clearTimeout(id)
  }, [loadsKey, setLoads])
  const timed = route.kept.length === 0 || (route.timed && (route.loads ?? []).join(',') === loadsKey)
  // HER PORT TIME, STILL RUNNING (the served `ready_at`: she landed a moment ago and may not sail before it): a plan sent now leaves
  // then, so its time starts with what is left of it. In whole seconds; nought once it has passed, or at sea. (Measured on the served
  // build: a full hold sent 10 s after she landed took 58 s longer than the tray said, the rest of that minute.)
  const { nowMs } = useShellState()
  const readyAt = fleet.status === 'DOCKED' ? instantMs(fleet.ready_at ?? null) : null
  const waitS = readyAt === null ? 0 : Math.max(0, Math.ceil((readyAt - nowMs) / 1000))
  // WHEN SHE ARRIVES AT EACH STOP: what is left of her port time, the legs sailed to it, and the call at every harbour between (the
  // server's `stop_s`: she cannot sail on at once), so a plan of several stops is as long as it will be
  const arriveIn = useMemo(() => {
    const legs = route.served
    if (legs === null) return null
    let s = waitS
    return stops.map((_, i) => {
      if (i < lead) return 0
      const days = legs[i - lead]?.days
      if (days == null) return null
      s += voyageDaysToRealMs(days) / 1000 + (i > lead ? (legs[i - lead - 1]?.stop_s ?? 0) : 0)
      return Math.round(s / 60) * 60
    })
  }, [route.served, stops, lead, waitS])
  // WHAT THE SERVER NEEDS TO TELL A SALE'S NET (0600): the lot's cost and her cargo at that stop (the plan's own figures), and the
  // sea-days of the legs sailed to it (the server's own quote of each leg). Handed only once every leg to that stop is judged.
  // the lot's own price, as the server told it for the units that fit (0603); null: not told, so the listed price
  const lotCost = useCallback(
    (stop: number, good: string, units: number) => {
      const told = fits.find((x) => x.stop === stop && x.ask.good === good && x.ask.fit === units)?.ask
      return told?.cost ?? null
    },
    [fits],
  )
  const costs = useMemo(() => planCosts(deals, prices, aboard, lotCost), [deals, prices, aboard, lotCost])
  const asks = useMemo(
    () =>
      sales.map(({ stop, port, good, units, deliver }) => {
        const cost = costs.cost[`${stop}:${good}`]
        const legs = stop < lead ? [] : (route.served?.slice(0, stop - lead + 1).map((l) => l.days) ?? null)
        const told = cost != null && legs !== null && legs.every((d): d is number => d != null)
        return {
          port,
          good,
          units,
          // 0605: this sale delivers the city's ship job, so its answer carries the job's bonus (in `net`) if the job is open by then
          ...(deliver ? { deliver: true } : {}),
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
  // THE JOB'S BONUS IN HER PLAN (0605), as the server told it for a sale she chose to deliver: the coin, 'late' (no job will be open
  // when she lands: the sale is plain), or null (not chosen, or not answered yet)
  const bonusOf = (stop: number, good: string): number | 'late' | null => {
    const n = sales.findIndex((s) => s.stop === stop && s.good === good)
    const told = n < 0 || !sales[n].deliver ? undefined : totals?.[n]
    if (!told || told.port !== sales[n].port || told.good !== good || told.units !== sales[n].units) return null
    return told.bonus ?? 'late'
  }
  const bonus = sales.reduce((sum, s) => { const b = bonusOf(s.stop, s.good); return typeof b === 'number' ? sum + b : sum }, 0)
  const figures = useMemo(() => planFigures(deals, prices, aboard, bulk, lot, net, undefined, lotCost), [deals, prices, aboard, bulk, lot, net, lotCost])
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

  // HER PLAN'S STEPS, AS THE SERVER WALKS HER PURSE (0603, world.plan_buys): at each stop the coin her sales there bring (the sales run
  // first), then each buy she asked for with the room her hold has for it there. `extra`: the goods of the open stop she has not
  // chosen, asked with no units, so their Max is the server's too.
  const stepsOf = (extra: number | null, goods: readonly string[]) => {
    const steps: PlanStep[] = []
    const asked: { stop: number; good: string; units: number }[] = []
    wish.deals.forEach((d, i) => {
      // the coin a sale brings: what it leaves and the lot's cost back (the server's net: its tax, wages and dock fee are off) where
      // that is told; else what it pays
      for (const s of sales) {
        if (s.stop !== i) continue
        const left = net(i, s.good, s.units)
        const cost = costs.cost[`${i}:${s.good}`]
        steps.push({ gain: left !== null && cost != null ? left + cost : (lot(i, s.good, s.units) ?? 0) })
      }
      const buys = Object.entries(d.buy).filter(([, n]) => n > 0).map(([g, n]): [string, number] => [g, Math.floor(n)])
      // THE ROOM IS WALKED IN HER ORDER, as the quay will fill it: a buy has what the hold keeps free after what she carries on and
      // the buys before it (at what fits of them). Never "the hold less the OTHER buys": two buys that each wait on the other's
      // answer would never settle.
      let used = tunsIn(Object.fromEntries(Object.entries(into[i] ?? {}).filter(([x]) => !deals[i].sell.includes(x))))
      for (const [g, n] of [...buys, ...(extra === i ? goods.filter((g) => !buys.some(([b]) => b === g)).map((g): [string, number] => [g, 0]) : [])]) {
        steps.push({ port: codes[i], good: g, units: n, room: Math.max(0, Math.floor((capacity - used) / bulk(g) + 1e-6)) })
        asked.push({ stop: i, good: g, units: n })
        used += Math.min(n, fitOf(i, g, n)?.fit ?? n) * bulk(g)
      }
    })
    return { steps, asked }
  }
  const plan = stepsOf(null, [])
  const planBuys = usePlanBuys(fleet.id, plan.steps)
  // an answer is this plan's only when it names the very buys asked, in order
  const answered = (asked: readonly { stop: number; good: string; units: number }[], buys: readonly PlanBuy[] | null) =>
    buys !== null && buys.length === asked.length && buys.every((b, k) => b.good === asked[k].good && b.units === asked[k].units && b.port === codes[asked[k].stop])
      ? buys.map((b, k) => ({ stop: asked[k].stop, ask: b }))
      : null
  const nowFits = answered(plan.asked, planBuys.buys)
  const fitsKey = nowFits === null ? null : JSON.stringify(nowFits)
  if (fitsKey !== null && fitsKey !== JSON.stringify(fits)) setFits(nowFits ?? [])
  // the buys that will come up short, in her plan's order: said before Sail, never refused
  const short = plan.asked.flatMap((a) => {
    const f = fitOf(a.stop, a.good, a.units)
    return f && f.fit !== null && f.fit < a.units ? [{ ...a, fit: f.fit, why: f.why }] : []
  })

  const name = (code: string) => portNameOf(portByCode, code)
  const served = route.served
  const judged = route.kept.length === 0 || served !== null
  // PLANNED IS SHOWN WHEN IT IS KNOWN: until the legs are judged and the sales answered, the sum has no tax, wages or dock fee in it and
  // stands too high. The last known figure stands, dimmed, and Sail waits, so the plan the server keeps is never that sum
  // (a read refused is an answer: her wish then counts whole, and Sail does not wait on it)
  const known = judged && !waiting && !planBuys.waiting && timed
  const [lastPlanned, setLastPlanned] = useState<number | null>(null)
  if (known && !Object.is(lastPlanned, figures.planned)) setLastPlanned(figures.planned)
  const planned = known ? figures.planned : lastPlanned
  const days = judged ? (served ?? []).reduce((n, l) => n + (l.days ?? 0), 0) + (route.sea ? (route.seaLeg?.days ?? 0) : 0) : null
  // what is left of her port time, and the calls between her legs (the last harbour's is after the trip, a point of open sea is no call)
  const callsS = waitS + (served ?? []).slice(0, route.sea ? undefined : -1).reduce((n, l) => n + (l.stop_s ?? 0), 0)
  // ONE HOLD FIGURE (2026-12-27: Fleets read 17 / 189 and Send 13 / 185 for one fleet at one moment): goods AND stores over the whole
  // hold, as Fleets, Trade and Cargo print it. `capacity` (the room goods can have) stays the room check; the stores are what it leaves out.
  const holdTotal = fleetHoldTotal(fleet)
  const storesT = Math.max(0, holdTotal - capacity)
  const anywhere = route.kept.length > 0 || route.sea !== null
  const stuck = typeof sail.first === 'object' ? sail.first : null

  // ONE REPEAT: the fleet job the server runs again (0481 `fixed`): one good bought at one stop and sold at a later one, nothing else
  // THE SWITCH STANDS FOR ANY PLAN. On over a plan the server cannot run again, the status line says what Repeat takes and Sail waits:
  // she is never sent once under a switch that says "again".
  // EVERY RUN BUYS WHAT SHE PLANNED (0601): the job carries her units, unless she planned the WHOLE hold of it: then it stays "all", and
  // a bigger ship later still fills. Max beside other cargo is the room that was left, not the hold: its units are kept, or the next
  // run, her hold empty by then, would buy more than she planned
  const job = jobsLit && route.sea === null && route.kept.length > 0 ? repeatJob(codes, wish.deals, (_, g, n) => fillsHold(n, Math.floor(capacity / bulk(g) + 1e-6))) : null
  const repeating = repeatOn && job !== null
  const noRepeat = jobsLit && repeatOn && job === null
  // A PRESS ON SAIL IS CARRIED OUT, OR ANSWERED BY ONE LINE (2026-12-28; main's Acceptance, e75d912: Sail pressed and the tray stood
  // 120 s, Sail lit, the status line empty). Sail was `disabled` whenever a figure was being asked again, and the legs are asked
  // again on the world's beat: the button went dead for a moment every few seconds, and a press whose mouse-down fell while it was
  // lit and whose mouse-up fell while it was not never became a click. The owner's rule (live/usePress.ts): A BACKGROUND READ NEVER
  // DISABLES OR RESTYLES A CONTROL. So:
  //   `barred`   what she can do nothing about by waiting, each with its line: no stop, a shut leg, Repeat over a plan it cannot
  //              run, she has sailed (`left`), she may not leave the quay. Only these put Sail out.
  //   `settled`  every figure of the plan as it stands is answered: a press is sent at once.
  //   else       THE PRESS IS HELD (`held`, Sail busy: the press itself) and sent the moment the figures stand, FOR THE PLAN AS SHE
  //              PRESSED IT (`planKey`: her stops and every line of them). A plan that changed meanwhile is not sent and says so;
  //              no answer in 20 s says so. One press is one send (`going`): a second press while one is held or on the wire is dropped.
  const stuckNow = !repeating && stuck !== null
  const barred = !anywhere || route.blocked || noRepeat || left !== null || stuckNow
  const settled = !barred && known && (repeating || sail.first === 'ok')
  const planKey = JSON.stringify([codes, route.sea, stopLines(wish.deals).map((ls) => ls.map((l) => l.text)), repeating ? job : null])
  const [held, setHeld] = useState<string | null>(null)
  const [pressSaid, setPressSaid] = useState<{ text: string; key: string } | null>(null)
  const going = useRef(false)
  const send = async () => {
    if (going.current) return
    going.current = true
    try {
      let ok: boolean
      if (repeating && job) {
        setTried(true)
        setSetting(true)
        ok = await setFleetJob(fleet.id, 'fixed', job, fleet.id, { changed: true })
        setSetting(false)
      } else {
        // her wish is sent, not what fits now: the quay judges it when she is there
        const lines = stopLines(wish.deals)
        ok = await route.final(lines.slice(lead), lead ? lines[0] : [])
        // the builder took nothing and the server said nothing (it was sending, or its legs had moved): she is told, never left
        if (!ok && useWorld.getState().refusal === null) setPressSaid({ text: t('map.sendNotSent'), key: planKey })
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
    } finally {
      going.current = false
    }
  }
  const press = () => {
    if (barred || held !== null || going.current) return
    setPressSaid(null)
    if (settled) void send()
    else setHeld(planKey)
  }
  // THE HELD PRESS, as the plan and its figures move: derived from this render, sent from an effect (a send is no part of a render)
  if (held !== null && (barred || held !== planKey)) {
    setHeld(null)
    // a bar has its own line; a plan that changed under the press says so
    if (!barred) setPressSaid({ text: t('map.sendChanged'), key: planKey })
  }
  const sendHeld = useRef<() => void>(() => {})
  useEffect(() => {
    sendHeld.current = () => {
      setHeld(null)
      void send()
    }
  })
  const due = held !== null && held === planKey && settled
  useEffect(() => {
    if (!due) return
    const id = window.setTimeout(() => sendHeld.current(), 0)
    return () => window.clearTimeout(id)
  }, [due])
  useEffect(() => {
    if (held === null) return
    const id = window.setTimeout(() => {
      setHeld(null)
      setPressSaid({ text: t('map.sendNoAnswer'), key: held })
    }, HELD_MS)
    return () => window.clearTimeout(id)
  }, [held, t])

  // ONE LINE SAYS WHY NOT, the last press's answer first
  const saidWord = { seaLast: t('map.sendSeaLast'), max: t('map.sendMax', { n: route.kept.length }), land: t('map.seaLand'), shut: t('map.seaShut') }
  const shutLeg = served?.find((l) => l.shut !== null) ?? null
  // A SHUT LEG SAYS WHY IN A SENTENCE (2026-12-28): a closed square of the map is named, and whether her course only crosses it
  const squares = useMapSquares().squares
  const shutWhy = (leg: NonNullable<typeof shutLeg>) => {
    const to = portByCode[leg.to]
    return shutSentence(t, leg, squares && to ? (squareAt(squares, to)?.id ?? null) : null, (id) => squares?.squares.find((q) => q.id === id)?.name ?? null)
  }
  // SHE HAS SAILED from the city where she had chosen a buy or a sale (`left`): what is not bought and not sold there now
  const goodName = (g: string) => properName('good', g, goodByCode[g]?.name ?? g)
  const leftBuys = left ? Object.entries(left.choice.buy).filter(([, n]) => n > 0).map(([g, n]) => `${formatInt(n)} ${goodName(g)}`) : []
  const leftKeep = left?.choice.keep ?? 'all'
  const leftSells = leftKeep === 'all' ? [] : Object.keys(aboard).filter((g) => !leftKeep.includes(g)).sort().map(goodName)
  const leftWhy =
    left === null
      ? null
      : [
          t('map.sendLeft', { fleet: fleet.name, city: name(left.code) }),
          leftBuys.length > 0 ? t('map.sendLeftBuys', { goods: leftBuys.join(', ') }) : null,
          leftSells.length > 0 ? t('map.sendLeftSells', { goods: leftSells.join(', ') }) : null,
        ]
          .filter(Boolean)
          .join(' ')
  const why =
    leftWhy ??
    (pressSaid && pressSaid.key === planKey ? pressSaid.text : null) ??
    route.refusal ??
    (tried && !setting && jobRefused ? jobRefused.sentence : null) ??
    (route.said ? saidWord[route.said] : null) ??
    (shutLeg ? `${name(shutLeg.to)}: ${shutWhy(shutLeg) ?? shutWord(t, shutLeg)}` : route.blocked ? t('map.routeNoWater') : null) ??
    (noRepeat ? t('week.repeatNeeds') : null) ??
    (stuck ? (stuck.refused?.sentence ?? t('map.silent')) : null)
  const goodWord = (g: string) => goodByCode[g]?.name ?? g
  const shortNote = short.length === 0 ? null : withWhy(t('feed.buysLess', { n: formatInt(short[0].fit), of: formatInt(short[0].units), good: goodWord(short[0].good) }), buyWhy(t, short[0].why))
  const note = !anywhere ? t('map.routeTap') : route.sea !== null ? t('map.sendSeaLast') : shortNote !== null ? shortNote : fleet.queue.length > 0 ? t('map.sendReplaces', { n: fleet.queue.length }) : figures.cost > 0 ? t('week.cost', { n: formatInt(figures.cost) }) : ''

  const open = face.kind === 'stop' ? stops.findIndex((s) => s.id === face.id) : -1
  const listed = face.kind === 'stops' || (face.kind === 'stop' && open < 0)
  // THE OPEN STOP'S MOST (0603): the same walk with every good the city sells asked, so each stepper's ceiling is the server's
  const offered = open >= 0 ? (rows[stops[open].id] ?? []).filter((r) => r.buy !== null).map((r) => r.good) : []
  const faceAsk = stepsOf(open >= 0 ? open : null, offered)
  const faceBuys = usePlanBuys(fleet.id, open >= 0 ? faceAsk.steps : [], 'worldPlanMost')
  const faceFits = open >= 0 ? answered(faceAsk.asked, faceBuys.buys) : null
  const mostOf = (g: string) => faceFits?.find((x) => x.stop === open && x.ask.good === g)?.ask ?? null
  // A COUNT OVER THE CEILING, AT THE STOP SHE IS LOOKING AT, COMES DOWN TO IT (Trade's basket does the same, BuyBasket.tsx): ¼, ½ and
  // Max pressed before the ceiling was served are held to it once it is. A stop she is not looking at is never changed behind her
  // back: its line on the foot says what it will buy.
  const over = open < 0 || faceFits === null ? null : (Object.entries(chosen[open].buy).find(([g, n]) => { const m = mostOf(g)?.most; return m != null && n > m }) ?? null)
  if (over !== null && open >= 0) {
    // set as she renders, like the last known Planned above: the next render finds no count over its ceiling
    const most = mostOf(over[0])?.most ?? 0
    const buy = { ...chosen[open].buy, [over[0]]: most }
    if (most <= 0) delete buy[over[0]]
    choose(stops[open].id, { ...chosen[open], buy })
  }

  const foot = (
    <div className="flex flex-col gap-1.5 border-t border-hairline pt-1.5">
      <p className={`${KEEP_WORDS_CLASS} min-h-[1lh] text-t-caption ${why ? 'text-warning' : 'text-ink-muted'}`} role="status" data-testid="send-status" data-why={why ? '' : undefined}>
        {why ?? note}
      </p>
      {/* 0597: what a storm would cost this cargo, and her fleet's standing answer to it. IN THE FIXED FOOT (2026-12-27: at 390 with two
          fleets and two stops it lay under the fold, at the end of the list): the choice stands with Time, Hold and Planned however many
          stops she has. Dark, or in her first quests: nothing, and no room */}
      {shown('seaOrders') && <StormOrder fleetId={fleet.id} legs={stormLegs} termsSlot={stormSlot} />}
      <div className="grid grid-cols-3 gap-2" data-testid="week-figures" data-repeat={job ? (job.units ?? 'all') : undefined} data-planned={known && !route.blocked ? figures.planned : undefined} data-bonus={known && bonus > 0 ? bonus : undefined} data-cost={figures.cost} data-short={short.length || undefined} data-lots={totals ? totals.filter((x) => x.total !== null).length : undefined} data-nets={totals ? totals.filter((x) => x.net != null).length : undefined}>
        <FigurePair
          label={t('week.time')}
          value={
            !anywhere ? (
              formatRealShort(0)
            ) : days === null ? (
              '…'
            ) : (
              <span className={timed ? undefined : 'opacity-50'} data-testid="map-send-passage" data-days={days} data-real-ms={Math.round(voyageDaysToRealMs(days) + callsS * 1000)} data-calls-s={callsS || undefined} data-timed={timed || undefined}>
                {formatRealShort(voyageDaysToRealMs(days) + callsS * 1000)}
              </span>
            )
          }
        />
        <FigurePair label={t('week.hold')} value={<span data-testid="send-hold" data-goods={figures.tuns} data-room={capacity}>{formatOfTotal(figures.tuns + storesT, holdTotal)}</span>} tone={figures.tuns > capacity ? 'danger' : undefined} />
        {/* A ROUTE THAT CANNOT SAIL PLANS NOTHING (2026-12-28: +7,634 stood under a leg that read "Shut"): no figure until every leg is open */}
        <FigurePair
          label={t('week.planned')}
          value={route.blocked ? <span data-testid="send-planned-none">—</span> : planned === null ? '…' : <span className={known ? undefined : 'opacity-50'}>{`${planned > 0 ? '+' : ''}${formatInt(planned)}`}</span>}
          tone={!route.blocked && planned !== null && planned > 0 ? 'success' : undefined}
        />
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
        {/* out only for what waiting does not mend (`barred`); `data-ready`: every figure stands, a press is sent at once */}
        <Button variant="primary" onClick={press} disabled={barred} busy={held !== null || route.sending || setting || keeping} data-testid="map-send-ratio-send" data-confirm="" data-ready={settled ? '' : undefined} data-held={held !== null ? '' : undefined}>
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
        {left && (
          <Sailed
            back={t('map.sendBack')}
            on={t('map.sendGoOn')}
            busy={route.sending}
            onBack={() => {
              // the city she left is her first stop again, with what she chose there. Under way the builder may already hold it as
              // her first stop (she made it while the tray stood open, and left it): then that stop takes her choice
              const id = firstStop?.code === left.code ? firstStop.id : route.lead(left.code)
              if (id === null) return
              choose(id, left.choice)
              setLeft(null)
            }}
            onGoOn={() => setLeft(null)}
          />
        )}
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
              shutWhy={leg?.shut ? shutWhy(leg) : null}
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
        {/* on a short glass the storm's sentence stands here, under her stops (live/StormOrder.tsx puts it in); else nothing, and no room */}
        <div ref={setStormSlot} data-testid="send-storm-terms" />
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
            last={route.kept.length > 0 ? route.kept[route.kept.length - 1] : route.start}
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
            fleet={fleet}
            code={codes[open]}
            rows={rows[stops[open].id] ?? null}
            holds={Object.keys(into[open]).sort()}
            refuses={(g) => refuses(open, g)}
            sells={deals[open].sell}
            portId={portByCode[codes[open]]?.id ?? null}
            city={name(codes[open])}
            stamp={fleet.version}
            delivers={deals[open].deliver ?? []}
            repeat={plainRepeat}
            bonus={(g) => bonusOf(open, g)}
            onDeliver={(g) => {
              // Deliver is a way of selling: choosing it sells the good here; pressed again, the sale is plain
              const was = chosen[open]
              const on = (deals[open].deliver ?? []).includes(g)
              const kept = was.keep === 'all' ? Object.keys(into[open]) : was.keep
              const deliver = (was.deliver ?? []).filter((x) => x !== g)
              choose(stops[open].id, { ...was, keep: on ? kept : kept.filter((x) => x !== g), deliver: on ? deliver : [...deliver, g] })
            }}
            told={(g) => unit(open, g)}
            buys={chosen[open].buy}
            room={(g) => room(open, g)}
            most={(g) => {
              const m = mostOf(g)
              return m === null || m.most === null ? null : { n: m.most, why: capWhy(t, m.bound) }
            }}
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
