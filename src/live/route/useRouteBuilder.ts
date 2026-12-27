import { useCallback, useMemo, useState } from 'react'
import { seaWallWords } from '../../components/ui'
import { getLocale } from '../../lib/i18n'
import { whereabouts } from '../../domain/fleet'
import { daysAt, fleetNow, pointToken, proposeCourse, sailOrigin, sailTarget } from '../../domain/passage'
import { routeOfFleet } from '../../domain/route'
import { worldRouteLegs, type FleetView, type PlanLine, type RouteLeg, type RouteLegAsk } from '../../lib/rpc'
import { pathLengthNm, type LatLon } from '../../lib/geo'
import { useFleetNav } from '../useFleetNav'
import { useHeldFleet, useSailLegs } from '../useSailLegs'
import { useServedRead } from '../useServedRead'
import { useWorld } from '../worldStore'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE ROUTE BUILDER — every decision a route made on the Map asks, and no markup (the Send tray, app/SendBody.tsx, and RouteBar.tsx draw it).
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// THE OWNER, 2026-10-26 (row 209): *"in the map, let me click set route, and let me press city, undo, then confirm each
// visiting city, then press final - something like that."* docs/ROUTE_BUILDER.md B2.
//
//   tap a city  → it is the NEXT stop, not yet kept (another tap replaces it)
//   Confirm     → the next stop is kept (only while the server calls its leg open)
//   Undo        → the next stop goes; with none, the last kept stop goes
//   Final       → every kept stop is one SAIL line, queued through cmd.issue_lines, all or none
//   Via N  (B3) → a shut leg the server can break at N harbours (`via`): Confirm reads "Via N" and keeps the N
//                 harbours and the city; every one of those legs is then judged by the server like any other
//   Repeat (B4) → the kept stops become a LOOP in the one route editor (live/RouteEditor.tsx, seeded): her harbour
//                 first, then the kept stops. The closing leg (last stop → her harbour) is judged with the rest
//
// THE SEND TRAY (`send`; UX plan 2026-12-15, slice B3: "one Send, on the Map") is the same builder with no Confirm:
//
//   add          → a tap IS a stop, kept at once; a shut leg the server can break at harbours between takes them in by itself (each
//                  marked `via`: a call on the way, nothing sold there unless she says so), and Undo takes the tap back whole
//   setSea       → a point of open sea, only ever THE LAST STOP. `world.route_legs` (read from the live body, 2026-12-15) judges a leg
//                  that ENDS at a harbour by its code and has no way to name a point of sea, so a leg into one cannot be judged before
//                  she sails and no leg is planned after it. A city tapped after it is refused in plain words (`said`), never moved.
//                  Its passage is judged by the dry run when it is the only stop, and by cmd.issue_lines' own passage gate at Sail.
//   final        → SENDING REPLACES WHAT SHE WAS DOING, IN ONE ACT (cmd.replace_lines, 0582). At sea she turns for the first stop from
//                  where she is (cmd.divert's rule) and the rest is queued behind it; in port or at anchor her waiting orders are
//                  cleared (cmd.clear's rule) and the route queued. A route the server refuses takes the clear and the turn back
//                  with it: her old orders stand.
//
// NOT A SECOND AUTHORITY. The courses are the one course author's (`useSailLegs` → `proposeCourse`, as a plan's and a
// queued trip's); whether a leg is open is the SERVER's (`world.route_legs` → voyage.leg_refusal, 0346), printed and
// never worked out here; the lines are queued by the one plan path (`worldStore.issueLines` → cmd.issue_lines). The
// stop cap is the routes book's served `stop_max`, the knob a standing route keeps. "Same city" is not a rule of the
// sea: a stop that is already the last one is simply not a new stop. The harbours of "Via N" are the SERVER's
// (`reach_passage`, served on the shut leg) and are never searched for here. A KEPT leg the server calls shut (a via
// harbour whose proposed course it measures longer, a hold that filled since) holds Final and Repeat back, and its
// line says why; Undo takes it away.

export type RouteHold =
  | { kind: 'open' }
  | { kind: 'none' } // no next stop tapped
  | { kind: 'checking' } // the server has not answered for this route yet
  | { kind: 'same' } // the tapped city is the last stop already
  | { kind: 'max'; n: number } // the kept stops are at the cap
  | { kind: 'shut'; leg: RouteLeg } // the server calls the leg shut
  | { kind: 'via'; leg: RouteLeg; stops: readonly string[] } // shut, but the server names harbours between that open it
  | { kind: 'noWater' } // no water joins it (the course author found none)

/** Whether the kept stops can be made a loop (Repeat), and — when they can — the loop's stops, her harbour first. */
export type RouteRepeat =
  | { kind: 'open'; stops: readonly string[] }
  | { kind: 'none' } // nothing to repeat: no stop kept, she is not in a harbour, routes are not open, or she runs one
  | { kind: 'checking' } // the server has not judged the closing leg yet
  | { kind: 'max'; n: number } // her harbour and the kept stops are more than a route holds
  | { kind: 'shut'; leg: RouteLeg } // the server calls the closing leg shut
  | { kind: 'noWater' } // no water closes the loop

/** A kept stop. `id` names it for as long as it is kept (what she chose there goes with it); `via`: a harbour between, put in by the
 *  server's answer and not by a tap. */
export interface KeptStop {
  readonly id: number
  readonly code: string
  readonly via: boolean
  /** Handed in by a press that sells nothing there (openSend's `keep`). */
  readonly keep: boolean
}

/** Why a press on the chart added nothing, for the tray to say: a city after the sea point, the stop cap, land, a closed square. */
export type RouteSaid = 'seaLast' | 'max' | 'land' | 'shut'

interface Draft {
  /** The fleet these stops are for: a draft for another fleet (or none) is no draft. */
  fleetId: string | null
  kept: readonly KeptStop[]
  next: string | null
  /** The point of open sea she ends at (the Send tray only). */
  sea: LatLon | null
  refusal: string | null
  said: RouteSaid | null
}

const EMPTY: Draft = { fleetId: null, kept: [], next: null, sea: null, refusal: null, said: null }
const NO_STOPS: readonly KeptStop[] = []
const NO_VIA: readonly string[] = []
const NO_LINES: readonly never[] = []
let serial = 0
const stop = (code: string, via = false, keep = false): KeptStop => ({ id: ++serial, code, via, keep })

/** The route mode of ONE fleet; null when the chart is not in route mode (the hook is then inert and asks nothing). */
export function useRouteBuilder(fleet: FleetView | null, { send = false }: { send?: boolean } = {}) {
  const replaceLines = useWorld((s) => s.replaceLines)
  const refresh = useWorld((s) => s.refresh)
  const navOf = useFleetNav()
  const issueLines = useWorld((s) => s.issueLines)
  const stopMax = useWorld((s) => s.routes?.stop_max ?? null)
  const book = useWorld((s) => s.routes)
  const seaNav = useWorld((s) => s.seaNav)
  const portByCode = useWorld((s) => s.portByCode)
  const [draft, setDraft] = useState<Draft>(EMPTY)
  const [sending, setSending] = useState(false)
  // THE LOAD OF EACH LEG (0606): the tons of goods her plan carries on it, said by the tray that knows her plan (`setLoads`). The
  // legs are then asked with them, and each answers the time it takes at that load. Null: nobody said, the legs are asked plain.
  const [loads, setLoadsOf] = useState<{ fleetId: string | null; tuns: readonly number[] | null }>({ fleetId: null, tuns: null })
  const laden = fleet !== null && loads.fleetId === fleet.id ? loads.tuns : null
  const mine = fleet !== null && draft.fleetId === fleet.id
  const next = mine ? draft.next : null
  const sea = mine ? draft.sea : null
  const refusal = mine ? draft.refusal : null
  const said = mine ? draft.said : null
  /** A change to THIS fleet's draft (a draft left from another fleet starts over). */
  const edit = (change: (d: Draft) => Partial<Draft>) => {
    if (!fleet) return
    setDraft((d) => {
      const own = d.fleetId === fleet.id ? d : { ...EMPTY, fleetId: fleet.id }
      return { ...own, said: null, ...change(own) }
    })
  }

  // STOP 0, "Now": her harbour, or where her voyage ends; null when she lies at anchor on open water.
  const where = fleet ? whereabouts(fleet) : null
  // the Send tray's route starts where she IS: under way she turns for the first stop, so no harbour is behind her
  const turning = send && where?.kind === 'sailing'
  const bound = turning && where.kind === 'sailing' ? where.to : null
  const start = where?.kind === 'docked' ? where.port : where?.kind === 'sailing' && !turning ? where.to : null
  // A FIRST STOP WHERE SHE ALREADY LIES is no stop (a place handed in, another fleet picked, or she made it while the tray stood open)
  const drafted = mine ? draft.kept : NO_STOPS
  const stops = useMemo(() => {
    if (!send) return drafted
    const i = drafted.findIndex((s) => s.code !== start)
    return i < 0 ? NO_STOPS : i === 0 ? drafted : drafted.slice(i)
  }, [send, drafted, start])
  const kept = useMemo(() => stops.map((s) => s.code), [stops])
  const last = kept.length > 0 ? kept[kept.length - 1] : start
  const same = next !== null && next === last
  const codes = useMemo(() => (next !== null && !same ? [...kept, next] : kept), [kept, next, same])
  const legs = useSailLegs(fleet, codes, turning)

  // THE SERVER'S JUDGEMENT of every leg, asked whenever the stops change (and on the world's beat while the bar is up)
  const ask = useMemo<RouteLegAsk[]>(
    () => legs.map((l, i) => ({ from: l.from ?? (i === 0 ? start : null), to: l.to, course: l.path })),
    [legs, start],
  )
  const question = legs.length > 0 ? `${start ?? '-'}>${legs.map((l) => l.to).join('>')}` : null

  // THE LOOP (Repeat): her harbour, then the kept stops; a trip that already ends at her harbour closes itself. A
  // standing route starts only from one of its own stops with the fleet in port (cmd.standing_route_assign), so a
  // fleet at sea has no loop to offer. THE CLOSING LEG — last stop → her harbour — is proposed by the one course
  // author between the two roadsteads, as the editor's save proposes it (standingRouteDraft.ts), and judged by the
  // server in the SAME read as the other legs.
  const home = where?.kind === 'docked' ? where.port : null
  const loopKey = !send && home !== null && kept.length > 0 ? [home, ...(last === home ? kept.slice(0, -1) : kept)].join(' ') : ''
  const loop = useMemo(() => (loopKey.includes(' ') ? loopKey.split(' ') : null), [loopKey])
  const closeFrom = loop !== null && last !== null && last !== home ? last : null
  const closeCourse = useMemo(() => {
    if (closeFrom === null || home === null || !seaNav) return null
    const from = sailTarget({ dest: closeFrom }, portByCode)
    const to = sailTarget({ dest: home }, portByCode)
    return from && to ? proposeCourse(seaNav, from, to) : null
  }, [closeFrom, home, seaNav, portByCode])
  const asked = useMemo<RouteLegAsk[]>(
    () => {
      const timed = laden === null ? ask : ask.map((l, i) => (laden[i] === undefined ? l : { ...l, load: laden[i] }))
      return closeFrom !== null && home !== null && closeCourse ? [...timed, { from: closeFrom, to: home, course: closeCourse }] : timed
    },
    [ask, laden, closeFrom, home, closeCourse],
  )
  const loadKey = laden === null ? '' : `#${laden.slice(0, ask.length).join(',')}`
  const closing = asked.length > ask.length
  const read = useServedRead(fleet?.id ?? null, () => worldRouteLegs(fleet?.id ?? '', asked), {
    name: 'worldRouteLegs',
    question: question === null ? null : `${closing ? `${question}|${home}` : question}${loadKey}`,
  })
  // AN ANSWER FOR THE SAME STOPS AT ANOTHER LOAD STANDS while the new one is on its way (0606): a step of a buy's count changes only
  // the times, so the legs' judgement, the harbours between and the figures do not blink out for it. `timed` says whether the times
  // are for the loads now asked. An answer for other stops is never shown.
  const sameStops = read.view !== null && read.view.legs.length === asked.length && read.view.legs.every((l, i) => l.to === asked[i].to && (l.from ?? null) === (asked[i].from ?? null))
  const answer = read.view && sameStops && (read.stale ? loadKey !== '' : !read.loading) ? read.view.legs : null
  const timed = answer !== null && !read.stale && !read.loading
  const served = useMemo(() => (answer ? answer.slice(0, legs.length) : null), [answer, legs.length])
  const closeLeg = closing ? (answer?.[legs.length] ?? null) : null

  // THE SEND TRAY'S "VIA": a shut leg the server can break at harbours between takes them in, once (a leg that already calls at one
  // is never broken again, so this settles). Derived from the answer on the render that has it, never by a second press.
  const shutAt = send && served ? served.findIndex((l, i) => l.shut !== null && (l.via?.length ?? 0) > 0 && stops[i] !== undefined && !stops[i].via && !(i > 0 && stops[i - 1].via)) : -1
  if (shutAt >= 0 && served) {
    const between = served[shutAt].via ?? NO_VIA
    if (stopMax === null || stops.length + between.length <= stopMax) {
      setDraft((d) => ({ ...d, kept: [...stops.slice(0, shutAt), ...between.map((c) => stop(c, true)), ...stops.slice(shutAt)] }))
    }
  }

  // THE LEG TO THE SEA POINT: the one course author's, from the last stop (or where she is); its days are its miles at her speed, as every
  // plan's are (domain/passage daysAt), for the server serves none for a leg that ends at sea.
  const held = useHeldFleet(fleet)
  const seaFrom = legs.length > 0 ? legs[legs.length - 1].to : null
  const seaLeg = useMemo(() => {
    const nav = held ? (navOf(held.id) ?? seaNav) : null
    if (!sea || !held || !nav) return null
    const from = seaFrom !== null ? sailTarget({ dest: seaFrom }, portByCode) : fleetNow(held, portByCode)
    const path = from ? proposeCourse(nav, from, sea) : null
    if (!path) return null
    const nm = pathLengthNm(path.map(([lat, lon]) => ({ lat, lon })))
    return { path, days: held.speed_kn > 0 ? daysAt(nm, held.speed_kn) : null }
  }, [sea, held, navOf, seaNav, portByCode, seaFrom])

  const nextLeg = next !== null && !same && legs.length === codes.length ? (served?.[legs.length - 1] ?? null) : null
  const hold: RouteHold =
    next === null
      ? { kind: 'none' }
      : same
        ? { kind: 'same' }
        : stopMax !== null && kept.length >= stopMax
          ? { kind: 'max', n: stopMax }
          : legs.length < codes.length
            ? { kind: 'noWater' }
            : !nextLeg || stopMax === null
              ? { kind: 'checking' }
              : !nextLeg.shut
                ? { kind: 'open' }
                : nextLeg.via && nextLeg.via.length > 0 && kept.length + nextLeg.via.length + 1 <= stopMax
                  ? { kind: 'via', leg: nextLeg, stops: nextLeg.via }
                  : { kind: 'shut', leg: nextLeg }

  // A KEPT STOP THE TRIP CANNOT USE: no water to it, or a leg the server calls shut. Final and Repeat wait for Undo.
  const blocked = legs.length < kept.length || (served?.slice(0, kept.length).some((l) => l.shut !== null) ?? false) || (sea !== null && seaLeg === null)
  const repeat: RouteRepeat =
    !fleet || loop === null || blocked || !book?.enabled || routeOfFleet(book, fleet.id) !== null
      ? { kind: 'none' }
      : stopMax !== null && loop.length > stopMax
        ? { kind: 'max', n: stopMax }
        : closeFrom === null
          ? { kind: 'open', stops: loop }
          : !closing
            ? { kind: 'noWater' }
            : !closeLeg
              ? { kind: 'checking' }
              : closeLeg.shut
                ? { kind: 'shut', leg: closeLeg }
                : { kind: 'open', stops: loop }

  const tap = (code: string) => edit(() => ({ next: code, refusal: null }))
  const confirm = () => {
    if ((hold.kind !== 'open' && hold.kind !== 'via') || next === null) return
    // "Via N": the server's harbours between, then the city
    const between = hold.kind === 'via' ? hold.stops : NO_VIA
    edit((d) => ({ kept: [...d.kept, ...between.map((c) => stop(c)), stop(next)], next: null }))
  }
  /** THE SEND TRAY: a tap is a stop. The same city twice is one stop; after the sea point, or past the cap, the tray says why. */
  const add = (code: string) => {
    if (sea !== null) return edit(() => ({ said: 'seaLast' }))
    if (code === last) return
    if (stopMax !== null && stops.length >= stopMax) return edit(() => ({ said: 'max' }))
    edit(() => ({ kept: [...stops, stop(code)], refusal: null }))
  }
  /** THE SEND TRAY: a stop put BEFORE the others, selling nothing unless she says so: the city she left while the tray stood open,
   *  which she turns back for (app/SendBody.tsx `left`). Its id, for what she chose there; null at the cap (the tray says why). */
  const lead = (code: string): number | null => {
    if (!fleet) return null
    if (stopMax !== null && stops.length >= stopMax) {
      edit(() => ({ said: 'max' }))
      return null
    }
    const first = stop(code, false, true)
    edit(() => ({ kept: [first, ...stops], refusal: null }))
    return first.id
  }
  /** THE SEND TRAY: the point of open sea she ends at; another point takes its place. */
  const setSea = (at: LatLon) => edit(() => ({ sea: at, refusal: null }))
  /** A press on the chart that could not be a stop, and why. */
  const say = (what: RouteSaid) => edit(() => ({ said: what }))
  const undo = () =>
    edit((d) => {
      if (d.next !== null) return { next: null, refusal: null }
      if (d.sea !== null) return { sea: null, refusal: null }
      // the last tap, with the harbours between that came with it
      const rest = d.kept.slice(0, -1)
      while (rest.length > 0 && rest[rest.length - 1].via) rest.pop()
      return { kept: rest, refusal: null }
    })
  /** 0606: the tons of goods her plan carries on each leg, in the legs' order (null: not said). The same loads said again ask nothing. */
  const fleetId = fleet?.id ?? null
  const setLoads = useCallback(
    (tuns: readonly number[] | null) => {
      if (fleetId === null) return
      setLoadsOf((was) => {
        const same = was.fleetId === fleetId && (was.tuns === tuns || (was.tuns !== null && tuns !== null && was.tuns.length === tuns.length && was.tuns.every((n, i) => n === tuns[i])))
        return same ? was : { fleetId, tuns }
      })
    },
    [fleetId],
  )
  /** Out of route mode: the draft is dropped, nothing is sent. */
  const reset = () => setDraft(EMPTY)
  /** A draft handed in from outside the map (routeSeed.ts): these stops are kept, up to the cap. Every leg is judged
   *  by the server like a confirmed one; a shut leg holds Final back and says why, and Undo takes it away. */
  const seed = (fleetId: string, codes: readonly string[], at: LatLon | null = null, keep = false) =>
    setDraft({ ...EMPTY, fleetId, kept: (stopMax !== null ? codes.slice(0, stopMax) : codes).map((c) => stop(c, false, keep)), sea: at })
  /** The same stops for another fleet of hers: the harbours between were the first one's, so they are asked again. */
  const hand = (fleetId: string) => setDraft((d) => ({ ...d, fleetId, kept: d.kept.filter((s) => !s.via), refusal: null, said: null }))
  /** Every kept stop, one SAIL line each with its proposed course, queued all or none. True when queued. `atStop[i]`: the lines to run
   *  at kept stop i once she is there (owner row 411: Buy / Sell per stop, the My route card's plan), queued after its SAIL in the same
   *  all-or-none send; `before`: the lines she runs where she lies, before the first SAIL. */
  const final = async (atStop: readonly (readonly PlanLine[])[] = NO_LINES, before: readonly PlanLine[] = NO_LINES): Promise<boolean> => {
    if (!fleet || sending || (kept.length === 0 && sea === null) || blocked) return false
    const keptLegs = legs.slice(0, kept.length)
    if (keptLegs.length !== kept.length) return false
    setSending(true)
    edit(() => ({ refusal: null }))
    const each: PlanLine[][] = [
      ...keptLegs.map((l, i) => [{ text: `SAIL ${l.to}`, path: l.path }, ...(atStop[i] ?? NO_LINES)]),
      ...(sea && seaLeg ? [[{ text: `SAIL TO ${pointToken(sea)}`, path: seaLeg.path }]] : []),
    ]
    const done = send ? await replace(fleet, each, before) : await issueLines(fleet.id, [...before, ...each.flat()])
    setSending(false)
    if (!done) {
      const said = useWorld.getState().refusal
      // a sea closed to her is said in the one wording (components/ui/seaWallWords.ts), every other refusal in the server's
      edit(() => ({ refusal: said?.sea ? seaWallWords(getLocale(), said.sea) : (said?.sentence ?? null) }))
    }
    return done
  }

  /** THE SEND: her new route in place of what she was doing, in ONE act of the server (cmd.replace_lines, 0582): a route it refuses
   *  leaves her old orders standing. READ, THEN TURN: at speed she makes real way between two reads, and a course proposed from where
   *  she was can clip a coast she has cleared (E_LAND). The first stop is plotted again from where she is NOW. */
  const replace = async (was: FleetView, each: PlanLine[][], before: readonly PlanLine[]): Promise<boolean> => {
    await refresh()
    const now = useWorld.getState().fleets.find((f) => f.id === was.id) ?? was
    const nav = navOf(now.id) ?? seaNav
    const first = kept[0] ?? null
    const target = first !== null ? sailTarget({ dest: first }, portByCode) : sea
    const from = now.voyage ? fleetNow(now, portByCode) : sailOrigin(now, portByCode)
    const course = nav && from && target ? proposeCourse(nav, from, target) : null
    const rest = [...each[0].slice(1), ...each.slice(1).flat()]
    /** Her waiting orders go and these lines take their place; with neither, there is nothing to ask. */
    const inPlace = (lines: readonly PlanLine[]) => (now.queue.length === 0 && lines.length === 0) || replaceLines(now.id, lines, null)
    if (now.voyage) {
      const to = whereabouts(now)
      // already bound there: she keeps her course, and only what she does after it is new
      if (first !== null && to.kind === 'sailing' && to.to === first) return inPlace(rest)
      return replaceLines(now.id, rest, {
        dest: first !== null ? (portByCode[first]?.id ?? null) : null,
        point: first === null && sea ? { lat: sea.lat, lon: sea.lon } : null,
        path: course,
      })
    }
    // she made the first stop between the press and the read: she is there, and only what follows is sent
    if (first !== null && now.port === first && was.port !== first) return inPlace(rest)
    return inPlace([...before, ...(course ? [{ ...each[0][0], path: course }] : [each[0][0]]), ...rest])
  }

  return {
    start,
    /** Where she is bound now (the Send tray: a first stop there is no turn). */
    bound,
    /** Every kept stop with its name and how it came: the same order as `kept`. */
    stops,
    sea,
    seaLeg,
    said,
    kept,
    next: same ? null : next,
    legs,
    served,
    /** 0606: the served times are for the loads last said (`setLoads`); false while an answer for the same stops at another load stands. */
    timed,
    /** 0606: the loads the legs are asked with now (null: none said). */
    loads: laden,
    setLoads,
    hold,
    blocked,
    repeat,
    sending,
    refusal,
    tap,
    confirm,
    add,
    lead,
    setSea,
    say,
    hand,
    undo,
    final,
    reset,
    seed,
  }
}

export type RouteBuilder = ReturnType<typeof useRouteBuilder>
