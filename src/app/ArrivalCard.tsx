import { useCommandDraft } from '../domain/order'
import { arrivedFleetId } from './arrivalFleet'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Button, Icon, FLOAT_CARD_CLASS, glassBesideRailClass, masteredTone } from '../components/ui'
import { formatInt, moneyFigure, moneyWord } from '../lib/format'
import { str } from '../lib/json'
import { useLocale, useT } from '../lib/i18n'
import { levelName } from '../live/levelWords'
import { levelLines, type LevelLine } from './levelLines'
import type { LedgerEvent, LogbookFound, LogbookSetDone, PlayerHouse } from '../lib/rpc'
import { goodWordOf, portNameOf, useWorld } from '../live/worldStore'
import { ArrivalRaids } from '../live/ArrivalRaids'
import { bountyOf, type PaidBounty } from '../live/bountyPaid'
import { bountyName } from '../live/bountyWords'
import { ArrivalRepeat } from '../live/ArrivalRepeat'
import { ArrivalShort } from '../live/ArrivalShort'
import { ArrivalSighting } from '../live/ArrivalSighting'
import { sightingOf, type Sighting } from '../live/sightingOf'
import { ArrivalChoice } from '../live/ArrivalChoice'
import { ArrivalPirates } from '../live/ArrivalPirates'
import { raidEndOf, type RaidEnd } from '../live/raidEndOf'
import { seaChoiceOf, type SeaEnd } from '../live/seaChoiceOf'
import { wreckEndOf, wreckEndWords, type WreckEnd } from '../live/wreckWords'
import { arrivalLogbookOf } from '../live/logbookOf'
import { saleOf, type Sale } from '../live/saleOf'
import { ArrivalFound, ArrivalNewGood, ArrivalSetDone } from '../live/ArrivalLogbook'
import { MasteryUpChip } from '../live/MasteryUp'
import { TRADE_TAB, tabWord } from './navTabs'
import { setArrivalShown } from './arrivalShown'
import { cardWaits, oneAFleet } from './arrivalWaits'
import { useMapReady } from './mapReady'
import { knownPortsOf, newHarbours } from './arrivalPorts'
import { shown } from './launchList'

// THE ARRIVAL CARD (owner row 307, the remaster's S3): a fleet comes in, sells, and the player was told nothing. One
// card, over whatever tab is open, says what the arrival did. It reads FACTS THE SERVER ALREADY REPORTS and adds none:
//   - an arrival is a new VOYAGE_REPORT event (the player's OWN ledger, so another player's fleet is never in it);
//   - its sales are the new SOLD events of that fleet at that port: qty, good and the server's own `trip_net` (0474: the sale's profit
//     less its profit tax, the wages it paid and the dock fee of this call: what her purse moved for the trip, the Buy & sell sheet's
//     figure; an event before 0474 has none, and its `profit` (0081) is printed as before);
//   - a level-up is a LEVEL_UP event (0356: `public.level_marks_settle` writes one a level crossed, with the Reputation it
//     gave): the ones on the read that brings the arrival, the ones that land while the card is open, and the ones that came
//     since the last card (a level crossed at the quay has no card of its own);
//   - "New port" is the served `ports_reached` going up on that same read, AND an arrival at a harbour she had truly never been to
//     (2026-12-06 desktop review 6: Lisbon, the founding city, was greeted "New port"; the served count counts arrivals, and she
//     was founded there without arriving). A harbour is not new when it is one of her HQ cities (the served `hq.list`) or when an
//     earlier event of hers names it (founded, bought or sold there, sailed from or to it: `knownPortsOf`).
// It never computes profit or a level. A sale whose profit the server did not record prints the sale's total instead
// (also served), never a guess. Arrivals that land while a card is open MERGE into it. Its first press goes to the Trade desk
// and is named by that tab's own word ("Trade"; it said "Next", which read as Close in the 2026-11-22 play-test).
// WHAT IT DOES NOT DO: announce what happened while the page was closed (nothing served says "unseen"; the first read
// after a load is the baseline; the "While away" card, AwayCard.tsx, says what the routes and the purse did meanwhile) or a
// sale made by pressing Sell at the quay (the Trade panel's own toast says that).
// 2026-12-06 (the play reviews, desktop 6): ITS BRASS PRESS NEVER LEADS TO THE TAB SHE IS ON. On Trade it stood as "Trade" and did
// nothing but close; there it is not drawn, and Close is the card's one press. The reward strip waits while this card stands
// (arrivalShown.ts): the sale first, the level next.
// SLICE B (2026-11-16): a profitable trip between two harbours offers "Repeat" (a standing job; owner row 402) or, where jobs are dark,
// "Make route" (src/live/ArrivalRepeat.tsx).
// 0468 (P2, each level opens something): what a level OPENS stood under its line here ("Opens: Ships a fleet +1"). Since roadmap slice 10
// it stands on the reward strip (RewardStrip.tsx), the one moment a level has; this card keeps the level's line and its gift.
// The card is held while she stands on the map and its chart has not painted (app/mapReady.ts).
// An overlay: fixed, never in the flow, pointer-events only on the card itself; reduced motion is index.css's rule.
// 0477 (roadmap slice 7): an EARLY_SIGHTING event (a weak pirate's sighting, told at its close) is said on the card of her next arrival
// (src/live/ArrivalSighting.tsx: what happened, what insurance and guns would have done). Told while her fleet is still at sea it waits for
// that arrival; told after she came in (or while a card is open) it is said at once.
// 0478 (roadmap slice 9, the logbook): a VOYAGE_REPORT's `logbook.found` is the "Discovered" moment at the card's head (it replaces
// "New port"), a SOLD event's `logbook` is "New: Cinnamon · Spice 3 / 22" under its sale, and a set finished is its own line with the
// Reputation it paid (src/live/ArrivalLogbook.tsx; that Reputation is not counted again in the card's Reputation line). Dark: never there.
// 0486 (roadmap slice 16, choices at sea): a SEA_CHOICE event (public.sea_choice_settle, written at her arrival in the same act as the
// VOYAGE_REPORT) is one line on that arrival's card (src/live/ArrivalChoice.tsx): the event, the option (hers or the default), the coin.
// 0554 (owner row 402): a raid on her fleet (her BATTLE_REPORT, written at sea) is one line on the card of her next arrival
// (src/live/ArrivalPirates.tsx: "Pirates: paid 1,200"). It never brings a card up by itself; one an early sighting already tells is not said twice.
// 0479 (roadmap slice 11, goods mastery): a SOLD event's mastery names the sale line in gold when the good stands at the top of its
// ladder (the server's `next` is null), and a level it raised is a chip under the line (src/live/MasteryUp.tsx). Dark: never there.

// 2026-12-27: THE CARD WAITS FOR HER while a sale on it is one she may not have seen (arrivalWaits.ts): the fleet that sold lies idle at
// that harbour and she has pressed nothing since. Any press outside it, a key or a change of tab starts the 20 s clock, as does the
// fleet sailing on; a card holds one arrival a fleet. The clock itself was the first card's own choice (#572), not an owner's word.

const SHOWN_MS = 20_000

/** The page stands on this tab (its path, or a page under it). */
const onTab = (pathname: string, tab: string) => pathname === tab || pathname.startsWith(`${tab}/`)

interface Arrival {
  id: string
  /** Port CODE, or null for open water. */
  to: string | null
  /** Port CODE she sailed from, or null for open water (or a report that does not name it). */
  from: string | null
  /** The fleet's NAME, as the events carry it. */
  fleet: string | null
  sales: Sale[]
  /** 0478: a first harbour (the "Discovered" moment) and the sets it finished, when the logbook is lit. */
  found: LogbookFound | null
  sets: LogbookSetDone[]
}

interface Card {
  arrivals: Arrival[]
  /** 0356: each track's LEVEL_UP events on this card, as one line: the highest level reached and the Reputation they gave. */
  levels: LevelLine[]
  /** How many new ports the served count gained on the read(s) this card holds. */
  newPorts: number
  /** 0352: the Reputation the served book gained on the read(s) this card holds (earns only). */
  reputation: number
  /** 0471: the bounties collected on the read(s) this card holds (a fight's BATTLE_REPORT that paid one). */
  bounties: PaidBounty[]
  /** 0477: the early sightings told (EARLY_SIGHTING), held until her arrival when told at sea. */
  sightings: Sighting[]
  /** 0486: the choices at sea settled at these arrivals (SEA_CHOICE). */
  seaEnds: SeaEnd[]
  /** 0613: the wrecks she dived on the trips of these arrivals (WRECK). */
  wrecks: WreckEnd[]
  /** 0554: the raids on her fleets since her last card (BATTLE_REPORT, raid). */
  raids: RaidEnd[]
}

/** The facts of one read: the events not seen before, against the house as it stood on the read before. `known`: the harbours the
 *  events before this read name (knownPortsOf). */
function readArrival(fresh: LedgerEvent[], before: PlayerHouse | null, now: PlayerHouse | null, held: LevelLine[], sightings: Sighting[], raids: RaidEnd[], known: ReadonlySet<string>): Card | null {
  const reports = fresh.filter((e) => e.kind === 'VOYAGE_REPORT')
  // 0471: a fight that paid a bounty brings the card up on its own, as an arrival does
  const bounties = fresh.flatMap((e) => bountyOf(e) ?? [])
  if (reports.length === 0 && bounties.length === 0) return null
  const arrivals = reports.map((r): Arrival => {
    const to = str(r.payload, 'to')
    const fleet = str(r.payload, 'fleet')
    const lb = arrivalLogbookOf(r)
    return {
      id: r.id,
      found: lb?.found ?? null,
      sets: lb?.sets ?? [],
      to,
      from: str(r.payload, 'from'),
      fleet,
      sales: fresh.filter((e) => e.kind === 'SOLD' && str(e.payload, 'fleet') === fleet && str(e.payload, 'port') === to).map(saleOf),
    }
  })
  const levels = levelLines(fresh, held)
  // the served count went up, and only by as many arrivals as came to a harbour truly new to her
  const served = before && now ? Math.max(0, now.levels.exploration.ports_reached - before.levels.exploration.ports_reached) : 0
  const newPorts = Math.min(served, newHarbours(arrivals, known, now ?? before))
  // 0352: the served book's rows past the row the read before ended on. Earns only; the server's own amounts, added.
  // 0356: a level's gift is not in this sum: it stands on its own level line.
  // Reputation is hidden with the levels (launchList.ts `levels`, as the top bar's figure is): no line says it.
  const seenSeq = before?.reputation?.seq ?? 0
  const reputation = !shown('levels') ? 0 : (now?.reputation?.recent ?? []).reduce((n, r) => (r.seq > seenSeq && r.delta > 0 && r.kind !== 'level' && r.kind !== 'logbook' ? n + r.delta : n), 0)
  return { arrivals, levels, newPorts, reputation, bounties, sightings, seaEnds: fresh.flatMap((e) => seaChoiceOf(e) ?? []), wrecks: fresh.flatMap((e) => wreckEndOf(e) ?? []), raids }
}

function merge(a: Card | null, b: Card): Card {
  if (!a) return b
  return {
    arrivals: oneAFleet(a.arrivals, b.arrivals),
    levels: b.levels.reduce(
      (lines, y) =>
        lines.some((x) => x.track === y.track)
          ? lines.map((x) =>
              x.track === y.track ? { track: x.track, level: Math.max(x.level, y.level), low: Math.min(x.low, y.low), reputation: x.reputation + y.reputation } : x,
            )
          : [...lines, y],
      a.levels,
    ),
    newPorts: a.newPorts + b.newPorts,
    reputation: a.reputation + b.reputation,
    bounties: [...a.bounties, ...b.bounties],
    sightings: [...a.sightings, ...b.sightings],
    seaEnds: [...a.seaEnds, ...b.seaEnds],
    wrecks: [...a.wrecks, ...b.wrecks],
    raids: [...a.raids, ...b.raids],
  }
}

/** A card with nothing on it but these sightings (told after she came in, or joining a card that is open). */
function sightingCard(sightings: Sighting[]): Card {
  return { arrivals: [], levels: [], newPorts: 0, reputation: 0, bounties: [], sightings, seaEnds: [], wrecks: [], raids: [] }
}

export function ArrivalCard() {
  const t = useT()
  const locale = useLocale()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const portByCode = useWorld((s) => s.portByCode)
  const [card, setCard] = useState<Card | null>(null)
  const seen = useRef<Set<string> | null>(null)
  const open = useRef(false)   // 0356: a card is on the glass (read by the store's listener, which outlives a render)
  const [logOpen, setLogOpen] = useState(false)   // 0353: a raid's log is open on the card, and the card waits
  const [repeatHeld, setRepeatHeld] = useState(false)   // slice B: Make route is on the wire or refused, and the card waits
  // she has pressed outside the card, pressed a key or changed tab since its last arrival came: she is here, and the clock runs
  const [acted, setActed] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const fleets = useWorld((s) => s.fleets)

  useEffect(() => {
    let before: PlayerHouse | null = null
    // 0356: the level-ups that came on a read with no arrival and no open card. The next arrival's card says them.
    let held: LevelLine[] = []
    // 0477: the sightings told while her fleet was at sea, for her next arrival's card
    let heldSightings: Sighting[] = []
    // 0554: the raids on her fleets since her last card, for her next arrival's card; and the battles an early sighting tells itself
    let heldRaids: RaidEnd[] = []
    const sightedBattles = new Set<string>()
    // the harbours her events named before this read (a "New port" is only one she had never been to)
    const known = new Set<string>()
    const read = (s: ReturnType<typeof useWorld.getState>) => {
      if (s.phase !== 'ready') return
      if (seen.current === null) {
        // THE BASELINE: the first ready read is what the player already had. Nothing in it is announced.
        seen.current = new Set(s.events.map((e) => e.id))
        knownPortsOf(s.events).forEach((c) => known.add(c))
        before = s.player
        return
      }
      const fresh = s.events.filter((e) => !seen.current!.has(e.id))
      fresh.forEach((e) => seen.current!.add(e.id))
      const sighted = fresh.flatMap((e) => sightingOf(e) ?? [])
      fresh.forEach((e) => {
        const b = e.kind === 'EARLY_SIGHTING' ? str(e.payload, 'battle_id') : null
        if (b) sightedBattles.add(b)
      })
      heldRaids = [...heldRaids, ...fresh.flatMap((e) => raidEndOf(e) ?? [])].filter((r) => r.battle === null || !sightedBattles.has(r.battle))
      const found = readArrival(fresh, before, s.player, held, [...heldSightings, ...sighted], heldRaids, known)
      knownPortsOf(fresh).forEach((c) => known.add(c))
      before = s.player
      if (found) {
        held = []
        heldSightings = []
        heldRaids = []
        if (found.arrivals.length > 0) setActed(false)
        setCard((c) => merge(c, found))
        return
      }
      // 0477: a sighting with no arrival on this read: said on the open card, or at once when her fleet is not at sea, else held
      if (sighted.length > 0) {
        const atSea = (x: Sighting) => s.fleets.some((f) => f.name === x.fleet && f.voyage != null)
        const now = open.current ? sighted : sighted.filter((x) => !atSea(x))
        heldSightings = [...heldSightings, ...sighted.filter((x) => !now.includes(x))]
        if (now.length > 0) setCard((c) => merge(c, sightingCard(now)))
      }
      // No arrival on this read. A level-up joins the card that is open; with no card open it is held for the next one.
      const lines = levelLines(fresh)
      if (lines.length === 0) return
      if (open.current) setCard((c) => (c ? merge(c, { arrivals: [], levels: lines, newPorts: 0, reputation: 0, bounties: [], sightings: [], seaEnds: [], wrecks: [], raids: [] }) : c))
      else held = levelLines(fresh, held)
    }
    read(useWorld.getState())
    return useWorld.subscribe(read)
  }, [])

  // THE MAP FIRST (2026-12-14, the UI audit: the card opened over a black, unloaded map): while she stands on the map and its chart has not
  // painted (app/mapReady.ts) the card is held, not drawn, and its clock does not run.
  const mapReady = useMapReady((s) => s.ready)
  const waitsForMap = onTab(pathname, '/map') && !mapReady

  // SHE MOVED ON: a change of tab (the page under the card is another one)
  const [path, setPath] = useState(pathname)
  if (path !== pathname) {
    setPath(pathname)
    if (card !== null) setActed(true)
  }
  // THE CARD WAITS FOR HER (arrivalWaits.ts): no clock while a sale on it is of a fleet lying idle there and she has not acted
  const waits = card !== null && !acted && cardWaits(fleets, card.arrivals)
  useEffect(() => {
    if (!waits) return
    const press = (e: Event) => {
      if (e.type === 'pointerdown' && e.target instanceof Node && box.current?.contains(e.target)) return
      setActed(true)
    }
    document.addEventListener('pointerdown', press, true)
    document.addEventListener('keydown', press, true)
    return () => {
      document.removeEventListener('pointerdown', press, true)
      document.removeEventListener('keydown', press, true)
    }
  }, [waits])

  useEffect(() => {
    if (card === null || logOpen || repeatHeld || waitsForMap || waits) return
    const id = window.setTimeout(() => setCard(null), SHOWN_MS)
    return () => window.clearTimeout(id)
  }, [card, logOpen, repeatHeld, waitsForMap, waits])

  useEffect(() => {
    open.current = card !== null
  }, [card])

  // the level-up card waits while this card stands (arrivalShown.ts); a LAYOUT effect, so the two never share a painted frame
  useLayoutEffect(() => {
    setArrivalShown(card !== null)
  }, [card])
  useLayoutEffect(() => () => setArrivalShown(false), [])

  if (card === null || waitsForMap) return null
  const sales = card.arrivals.flatMap((a) => a.sales)
  const net = sales.reduce((n, s) => n + (s.figure ?? 0), 0)
  const only = card.arrivals.length === 1 ? card.arrivals[0].to : null
  const port = only ? portNameOf(portByCode, only) : null
  // SLICE B (2026-11-16): one trip, between two harbours, sold at a served profit, may be repeated as a route
  // (src/live/ArrivalRepeat.tsx decides the rest, once, when the card comes up).
  const one = card.arrivals.length === 1 ? card.arrivals[0] : null
  const repeat =
    shown('jobs') && one && one.to && one.from && one.fleet && sales.length > 0 && sales.every((s) => s.kind === 'profit') && net > 0
      ? { id: one.id, trip: { fleet: one.fleet, here: one.to, there: one.from } }
      : null
  return (
    // Over the page, clear of the bar on a phone (bottom-24) and beside the rail from `lg`, centred on the page and not the window
    // (screenLayout.ts `glassBesideRailClass`, THE SHELL).
    <div className={`pointer-events-none ${glassBesideRailClass()} bottom-24 z-60 flex justify-center px-4 lg:bottom-10`} data-testid="arrival-card-wrap">
      <div
        role="status"
        aria-live="polite"
        data-testid="arrival-card"
        data-net={sales.length ? net : undefined}
        data-waits={waits}
        ref={box}
        className={FLOAT_CARD_CLASS}
      >
        <p className="text-t-label font-semibold">
          {card.arrivals.length === 0
            ? card.bounties.length > 0 ? t('bounty.title') : t('battle.sightTitle')
            : port ? t('feed.arrivedAt', { port }) : t('feed.arrived')}
        </p>
        {/* 0478: a first harbour's "Discovered" moment, at the head of the card */}
        {card.arrivals.map((a) => (a.found ? <ArrivalFound key={`found-${a.id}`} f={a.found} /> : null))}
        {sales.map((s) => (
          <div key={s.id}>
          <p className="mt-1 flex justify-between gap-3 text-t-body" data-testid="arrival-sale" data-profit={s.profit ?? undefined}>
            <span className={`min-w-0 break-words ${masteredTone(s.mastery?.next === null, '')}`} data-mastered={s.mastery?.next === null ? 'true' : undefined}>
              {t('feed.arrSold', { n: s.qty === null ? '' : formatInt(s.qty), good: goodWordOf(s.good) })}
            </span>
            {/* THE FIGURE HAS ITS WORD (2026-11-11, the trade-flow slice): "−1,182" stood bare. It is the trip's served net (0474:
                "Profit" / "Loss": the sale's money less what the goods cost, the profit tax, the wages and the dock fee; the sheet's
                figure and what the purse moved), or its total. */}
            {s.figure !== null && (
              <span className="flex shrink-0 items-baseline gap-2" data-testid="arrival-figure" data-kind={s.kind}>
                <span className="text-t-caption text-ink-muted" data-testid="arrival-figure-word">
                  {moneyWord(s.kind, s.figure)}
                </span>
                <span className={`font-semibold tabular-nums ${s.kind !== 'profit' ? '' : s.figure < 0 ? 'text-danger' : 'text-success'}`}>{moneyFigure(s.kind, s.figure)}</span>
              </span>
            )}
          </p>
          {/* 0478: the good's first sale: "New: Cinnamon · Spice 3 / 22" */}
          {s.logbook && <ArrivalNewGood s={s.logbook} />}
          {/* 0479: the good's mastery rose with this sale */}
          {s.mastery?.up && <MasteryUpChip m={s.mastery} className="mt-0.5" />}
          </div>
        ))}
        <ArrivalShort arrivals={card.arrivals} />
        <ArrivalRaids ids={card.arrivals.map((a) => a.id)} onOpen={setLogOpen} />
        {card.sightings.map((s) => (
          <ArrivalSighting key={s.id} s={s} />
        ))}
        {card.raids.map((r) => (
          <ArrivalPirates key={r.id} r={r} />
        ))}
        {card.seaEnds.map((s) => (
          <ArrivalChoice key={s.id} s={s} />
        ))}
        {/* 0613: a wreck she dived on this trip: what came aboard (it is in her hold, and in the sale above when she sold it), or what a failed dive lost */}
        {card.wrecks.map((w) => (
          <p key={w.id} className={`mt-1 flex flex-wrap items-center gap-x-1.5 break-words text-t-body ${w.result === 'lost' ? 'text-danger' : 'text-success'}`} data-testid="arrival-wreck" data-result={w.result} data-qty={w.qty}>
            <Icon name="hull" size={16} aria-hidden />
            <span className="text-ink">{t('hq.seaWreck')}</span>
            <span>· {wreckEndWords(t, w)}</span>
          </p>
        ))}
        {card.bounties.map((b, i) => (
          <p key={`${b.battle}-${i}`} className="mt-1 text-t-body text-accent" data-testid="arrival-bounty" data-paid={b.paid}>
            {t('bounty.claimed', { n: formatInt(b.paid) })} · {bountyName(locale, b, portByCode)}
          </p>
        ))}
        {/* 0478: a logbook set finished by this card's arrivals or sales (its Reputation paid once) */}
        {[...card.arrivals.flatMap((a) => a.sets), ...sales.flatMap((s) => s.logbook?.sets ?? [])].map((x) => (
          <ArrivalSetDone key={`${x.set}-${x.code}`} s={x} />
        ))}
        {/* the served count's "New port"; the logbook's Discovered moment says it better, so it stands alone only when that is not there */}
        {card.newPorts > 0 && !card.arrivals.some((a) => a.found) && (
          <p className="mt-1 text-t-body text-accent" data-testid="arrival-newport">
            {t('feed.newPort')}
          </p>
        )}
        {card.levels.map((l) => (
          <p key={l.track} className="mt-1 text-t-body text-accent" data-testid="arrival-level" data-track={l.track} data-level={l.level} data-reputation={l.reputation}>
            {l.reputation > 0
              ? t('feed.levelUpRep', { track: levelName(locale, l.track), n: l.level, rep: formatInt(l.reputation) })
              : t('feed.levelUp', { track: levelName(locale, l.track), n: l.level })}
          </p>
        ))}
        {card.reputation > 0 && (
          <p className="mt-1 text-t-body text-accent" data-testid="arrival-reputation" data-reputation={card.reputation}>
            {t('feed.repEarned', { n: formatInt(card.reputation) })}
          </p>
        )}
        {repeat && <ArrivalRepeat key={repeat.id} trip={repeat.trip} onHold={setRepeatHeld} />}
        <div className="mt-3 flex gap-2">
          {/* never a press to the tab she is on: on Trade, Close is the one press */}
          {!onTab(pathname, TRADE_TAB) && (
            <Button
              variant="primary"
              size="sm"
              className="flex-1"
              data-testid="arrival-next"
              onClick={() => {
                // TRADE OPENS FOR THE FLEET THAT ARRIVED (arrivalFleet.ts): she is put in hand (the one store Trade reads: domain/order
                // `useCommandDraft`). It opened the fleet in hand, which could be another one.
                const arrived = arrivedFleetId(card.arrivals, useWorld.getState().fleets)
                if (arrived !== null) useCommandDraft.getState().selectFleet(arrived)
                setCard(null)
                navigate(TRADE_TAB)
              }}
            >
              {tabWord(locale, TRADE_TAB)}
            </Button>
          )}
          <Button variant="secondary" size="sm" className="flex-1" data-testid="arrival-close" onClick={() => setCard(null)}>
            {t('feed.close')}
          </Button>
        </div>
      </div>
    </div>
  )
}
