// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE RECEIPT, READ ONCE AT THE BOUNDARY — every numeric a number, whatever the transport did
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// `cmd.run_manifest` (0083) builds its receipt from jsonb, and a jsonb numeric can arrive as a JSON
// number or as a string depending on the transport (src/lib/json.ts records the day two screens
// read the same payload two ways). `useBuyCapacity.ts` answers that with `Number()` at its own
// boundary; a receipt has forty such fields, and forty casts scattered over a tray and a hook would
// be forty places to forget one. So the receipt is read HERE, once, and every caller of
// `cmdPreviewBasket` / `cmdTradeBasket` receives a `ManifestReceipt` whose numbers are numbers.
//
// MACHINERY. It decides nothing and sums nothing: a field the server did not send reads as 0 (a
// magnitude) or null (a basis, a profit — where null is a meaning), and that is the whole rule.

import { num, str } from '../json'
import { fromPayload } from './result'
import type { MakeReady, ManifestReceipt, ManifestReceiptLine, ReadyFix, ReadyLine, ReceiptContract, TradeEach, TradeEachRefused } from './types'

type Obj = Record<string, unknown>

const obj = (v: unknown): Obj | undefined => (v && typeof v === 'object' ? (v as Obj) : undefined)
/** A magnitude the server always sends. Absent reads as 0 rather than NaN. */
const n0 = (o: Obj | undefined, k: string): number => num(o, k) ?? 0

function readLine(raw: unknown): ManifestReceiptLine {
  const l = obj(raw)
  return {
    index: n0(l, 'index'),
    side: str(l, 'side') === 'sell' ? 'sell' : 'buy',
    good: str(l, 'good') ?? '',
    name: str(l, 'name') ?? '',
    qty: n0(l, 'qty'),
    total: n0(l, 'total'),
    avg_price: n0(l, 'avg_price'),
    mid_total: n0(l, 'mid_total'),
    tax_total: n0(l, 'tax_total'),
    spread_total: n0(l, 'spread_total'),
    haggle_saved: n0(l, 'haggle_saved'),
    concession_spent: n0(l, 'concession_spent'),
    basis: num(l, 'basis'),
    cost: num(l, 'cost'),
    profit: num(l, 'profit'),
    tax: num(l, 'tax'),
    wages: num(l, 'wages'),
    dock_fee: num(l, 'dock_fee'),
    net: num(l, 'net'),
    trip_net: num(l, 'trip_net'),
  }
}

/**
 * WHAT A LINE DOES TO THE PURSE, SIGNED — a sold line is a credit, a bought line a debit. The server
 * serves `side` and an unsigned `total`; the sign is presentation, and it was spelt twice (the
 * basket face and the receipt face, PR #59 review SHOULD 4b), so it is spelt here, once, at the
 * boundary both faces read through.
 */
export function lineDelta(line: Pick<ManifestReceiptLine, 'side' | 'total'>): number {
  return line.side === 'sell' ? line.total : -line.total
}

/** 0087 — the request a delivery met, or undefined on a basket's receipt. */
function readContract(raw: unknown): ReceiptContract | undefined {
  const c = obj(raw)
  if (!c) return undefined
  return {
    id: str(c, 'id') ?? '',
    good: str(c, 'good') ?? '',
    name: str(c, 'name') ?? '',
    qty: n0(c, 'qty'),
    premium_pct: n0(c, 'premium_pct'),
    premium_per_unit: n0(c, 'premium_per_unit'),
    premium: n0(c, 'premium'),
    expires_day: n0(c, 'expires_day'),
  }
}

/** The served receipt (a preview's `estimate` or a commit's whole payload), numerics normalised. */
export function readManifestReceipt(payload: unknown): ManifestReceipt {
  const r = obj(payload)
  const totals = obj(r?.totals)
  const purse = obj(r?.purse)
  const hold = obj(r?.hold)
  const trading = obj(r?.trading)
  const version = num(r, 'version')
  const contract = readContract(r?.contract)
  return {
    ok: true,
    // 0087: a delivery is 0083's receipt with `kind: 'fulfil'`; anything else reads as a basket.
    kind: str(r, 'kind') === 'fulfil' ? 'fulfil' : 'manifest',
    port: str(r, 'port') ?? '',
    fleet: str(r, 'fleet') ?? '',
    game_day: n0(r, 'game_day'),
    at: str(r, 'at') ?? '',
    lines: Array.isArray(r?.lines) ? r.lines.map(readLine) : [],
    totals: {
      goods_at_mid: n0(totals, 'goods_at_mid'),
      tax: n0(totals, 'tax'),
      spread: n0(totals, 'spread'),
      haggle_saved: n0(totals, 'haggle_saved'),
      profit: num(totals, 'profit'),
      bought: n0(totals, 'bought'),
      sold: n0(totals, 'sold'),
      premium: n0(totals, 'premium'),
      net: n0(totals, 'net'),
    },
    ...(contract !== undefined ? { contract } : {}),
    purse: { before: n0(purse, 'before'), after: n0(purse, 'after') },
    hold: {
      free_before: n0(hold, 'free_before'),
      free_after: n0(hold, 'free_after'),
      tuns_delta: n0(hold, 'tuns_delta'),
    },
    trading: {
      points_before: n0(trading, 'points_before'),
      points_after: n0(trading, 'points_after'),
      delta: n0(trading, 'delta'),
      level_before: n0(trading, 'level_before'),
      level_after: n0(trading, 'level_after'),
      turnover_after: n0(trading, 'turnover_after'),
    },
    ...(version !== null ? { version } : {}),
  }
}

/** 0566 — one line of `cmd.make_ready`: the verb's own figures when it went through, else its refusal read by the ONE refusal
 *  reader (`fromPayload`), so a line's reason has the shape every other refusal has. A line with a fix word this client does not
 *  know is dropped (a newer server). */
function readReadyLine(raw: unknown): ReadyLine | null {
  const l = obj(raw)
  const fix = str(l, 'fix')
  if (!l || (fix !== 'crew' && fix !== 'supplies' && fix !== 'repair')) return null
  const went = l.ok === true
  const r = went ? null : fromPayload<never>({ ...l, ok: false })
  const hired = num(l, 'hired')
  const days = num(l, 'endurance_days')
  const hours = num(l, 'sim_hours')
  return {
    fleet_id: str(l, 'fleet_id') ?? '',
    fleet: str(l, 'fleet') ?? '',
    fix: fix satisfies ReadyFix,
    ok: went,
    cost: went ? num(l, 'cost') : null,
    // fromPayload answers a refusal for `ok: false`, always; the other arm is unreachable and says so rather than throwing
    refusal: r === null ? null : r.ok ? { code: 'E_REFUSED', sentence: 'The server refused, without a reason.', fixes: [], source: 'server' } : r.refusal,
    ...(hired !== null ? { hired } : {}),
    ...(days !== null ? { endurance_days: days } : {}),
    ...(hours !== null ? { sim_hours: hours } : {}),
  }
}

/** 0566 — `cmd.make_ready`'s answer (a whole refusal never reaches here: the backend reads `ok: false` as the call's refusal). */
export function readMakeReady(payload: unknown): MakeReady {
  const r = obj(payload)
  const purse = obj(r?.purse)
  return {
    dry: r?.dry === true,
    fleets: n0(r, 'fleets'),
    lines: Array.isArray(r?.lines) ? r.lines.map(readReadyLine).filter((l): l is ReadyLine => l !== null) : [],
    total: n0(r, 'total'),
    purse: { before: n0(purse, 'before'), after: n0(purse, 'after') },
  }
}

/** 0564 — one refused line of `cmd.trade_each`: what it asked, and the refusal read by the ONE refusal reader (`fromPayload`), so a
 *  line's reason has the shape every other refusal has. */
function readRefusedLine(raw: unknown): TradeEachRefused {
  const l = obj(raw)
  const side = str(l, 'side')
  const r = fromPayload<never>({ ...l, ok: false })
  return {
    index: n0(l, 'index'),
    side: side === 'buy' || side === 'sell' ? side : null,
    good: str(l, 'good') ?? '',
    name: str(l, 'name'),
    qty: num(l, 'qty'),
    // fromPayload answers a refusal for `ok: false`, always; the other arm is unreachable and says so rather than throwing
    refusal: r.ok ? { code: 'E_REFUSED', sentence: 'The server refused, without a reason.', fixes: [], source: 'server' } : r.refusal,
  }
}

/** 0564 — `cmd.trade_each`'s answer: the receipt (the basket's own, read by `readManifestReceipt`; null when no line went through)
 *  and the refused lines, in the order they were sent. */
export function readTradeEach(payload: unknown): TradeEach {
  const r = obj(payload)
  return {
    ok: true,
    dry: r?.dry === true,
    receipt: obj(r?.receipt) ? readManifestReceipt(r?.receipt) : null,
    refused: Array.isArray(r?.refused) ? r.refused.map(readRefusedLine) : [],
    version: num(r, 'version'),
  }
}
