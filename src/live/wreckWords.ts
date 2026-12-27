import { formatInt } from '../lib/format'
import type { T } from '../lib/i18n'
import { num, str } from '../lib/json'
import type { LedgerEvent, Wreck } from '../lib/rpc'

// A WRECK IS DIVED (0613): WHAT HER FLEET'S ROW SAYS, AND WHAT HER ARRIVAL TELLS. NOTHING IS WORKED OUT HERE: the pile, the next dive's
// odds and units and what a failure takes are the server's one reading (public.wreck_next through world.wrecks; the door draws by the
// same reading). No dive is marked as wise or unwise and no average is printed (owner row 411: the game gives no answers).
//
//     Pile 5 Abalone                                   what she has found and not yet taken ("Pile empty" before the first dive)
//     Dive 75%: +5 Abalone · 25%: lose pile, 5% damage   the next dive, as the server will draw it
//     On board: 10 Abalone                               she took it
//     Lost 10 Abalone  /  5% damage                     a dive failed (the row's two lines; her arrival says both in one)

/** A good's name as served; her own word for it is never cut. */
const goodOf = (w: Pick<Wreck, 'good' | 'good_name'>) => w.good_name ?? w.good
/** A per cent as served: whole, or with its one decimal (2.5). */
const pct = (x: number) => (Number.isInteger(x) ? formatInt(x) : (Math.round(x * 10) / 10).toFixed(1))

/** Her fleet's wreck among the served ones, once it is shown (`appears_at`), or null. */
export function wreckOf(open: readonly Wreck[], fleetId: string, nowMs: number): Wreck | null {
  return open.find((w) => w.fleet === fleetId && w.state !== 'passed' && Date.parse(w.appears_at) <= nowMs) ?? null
}

/** Of two readings of one wreck (the read's, and a press's own answer) the later: more dives, or ended. */
export function laterWreck(a: Wreck | null, b: Wreck | null): Wreck | null {
  if (!a || !b || a.id !== b.id) return a ?? b
  if (a.dives !== b.dives) return a.dives > b.dives ? a : b
  return a.state !== 'open' ? a : b
}

/** The pile line. */
export function wreckPile(t: T, w: Wreck): string {
  if (w.state === 'taken') return t('hq.wreckAboard', { n: formatInt(w.pile), good: goodOf(w) })
  if (w.state === 'lost') {
    const lost = w.last?.lost ?? 0
    return lost > 0 ? t('hq.wreckLostRow', { n: formatInt(lost), good: goodOf(w) }) : t('hq.wreckLostNone')
  }
  return w.pile > 0 ? t('hq.wreckPile', { n: formatInt(w.pile), good: goodOf(w) }) : t('hq.wreckPileNone')
}

/** The next dive, as the server will draw it; or why there is none. Ended: the hull a failed dive took (taken: nothing more to say). */
export function wreckTerms(t: T, w: Wreck): string {
  if (w.state === 'lost') return t('hq.wreckHullLost', { hull: pct(w.last?.hull_pct ?? 0) })
  if (w.state !== 'open') return ''
  const n = w.next
  if (!n) return t('hq.wreckDeep')
  if (!n.can) return t(n.why === 'hull' ? 'hq.wreckHull' : 'hq.wreckHold')
  const up = Math.round(n.p * 100)
  const fail = w.pile > 0 ? t('hq.wreckFail', { pct: formatInt(100 - up), hull: pct(n.hull_pct) }) : t('hq.wreckFailBare', { pct: formatInt(100 - up), hull: pct(n.hull_pct) })
  return `${t('hq.wreckDive', { pct: formatInt(up), n: formatInt(n.units), good: goodOf(w) })} · ${fail}`
}

/** May she press Dive / Take it now? */
export const canDive = (w: Wreck) => w.state === 'open' && w.next?.can === true
export const canTake = (w: Wreck) => w.state === 'open' && w.pile > 0

export interface WreckEnd {
  id: string
  fleet: string | null
  result: 'taken' | 'lost'
  good: string
  qty: number
  dives: number
  hullPct: number
}

/** A WRECK event's line (public.wreck_tell, written at her arrival); null for any other event. */
export function wreckEndOf(e: LedgerEvent): WreckEnd | null {
  if (e.kind !== 'WRECK') return null
  const p = e.payload
  return {
    id: e.id,
    fleet: str(p, 'fleet'),
    result: str(p, 'result') === 'lost' ? 'lost' : 'taken',
    good: str(p, 'good_name') ?? str(p, 'good') ?? '',
    qty: num(p, 'qty') ?? 0,
    dives: num(p, 'dives') ?? 0,
    hullPct: num(p, 'hull_pct') ?? 0,
  }
}

/** What happened, in a few words: the arrival card's line and History's. */
export function wreckEndWords(t: T, e: WreckEnd): string {
  if (e.result === 'taken') return t('hq.wreckAboard', { n: formatInt(e.qty), good: e.good })
  return e.qty > 0 ? t('hq.wreckLost', { n: formatInt(e.qty), good: e.good, hull: pct(e.hullPct) }) : t('hq.wreckLostBare', { hull: pct(e.hullPct) })
}
