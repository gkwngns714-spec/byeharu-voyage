import { useMemo, useState } from 'react'
import type { TradeGoodRow } from '../../../domain/market'
import { useTradeEachPreview, type TradeEachPreview } from '../../../live/useTradeEach'
import { useWorld } from '../../../live/worldStore'
import { formatInt, moneyWords } from '../../../lib/format'
import type { FleetView, ManifestLine, Refusal } from '../../../lib/rpc'
import type { useT } from '../../../lib/i18n'
import { purseMove } from './billRules'

// THE HOLD'S SHEET (SellFace.tsx draws it): what is ticked, at what count, the lines the press sends, their dry run and the press.

export interface SellSheet {
  /** What she carries, in the market's order. */
  cargo: readonly TradeGoodRow[]
  ticked: (code: string) => boolean
  toggle: (code: string) => void
  /** The count a good's line stands at (all she carries until she sets less). */
  qtyOf: (code: string) => number
  setQty: (code: string, n: number) => void
  /** The lines the press sends: the ticked goods, each at its count. */
  lines: readonly ManifestLine[]
  /** Every good ticked, each at all she carries: the press reads "Sell all". */
  all: boolean
  preview: TradeEachPreview
  /** Why a line did not go: the dry run's reason for the lines as they stand, else the last press's. */
  refusalOf: (code: string) => Refusal | null
  /** The server refused the whole press (stale, busy): its reason. */
  whole: Refusal | null
  busy: boolean
  send: () => void
  /** A bargain was tried: the bill is asked again. */
  again: () => void
}

/** What a press did, for the toast: how many lines went through, what they came to, and how many stayed. */
export interface SheetDone {
  side: 'buy' | 'sell'
  /** The lines that went through. */
  lines: readonly { good: string; qty: number }[]
  total: number
  kept: number
  /** Her fleet's version when the press was sent: the world read after it carries another. */
  from: number
}

/** The words of a basket's or a hold's press: "Sold 3 goods · total 6,906 · 1 not sold". One line is named: "Sold 60 Wine · …". */
export function sheetWords(t: ReturnType<typeof useT>, d: SheetDone): string {
  const one = d.lines.length === 1 ? d.lines[0] : null
  const did = one
    ? t(d.side === 'buy' ? 'desk.toastBought' : 'desk.toastSold', { n: formatInt(one.qty), good: one.good })
    : t(d.side === 'buy' ? 'desk.toastBoughtGoods' : 'desk.toastSoldGoods', { n: formatInt(d.lines.length), count: d.lines.length })
  const parts = d.lines.length > 0 ? [did, moneyWords(d.side === 'buy' ? 'cost' : 'total', d.total)] : []
  if (d.kept > 0) parts.push(t(d.side === 'buy' ? 'desk.toastNotBought' : 'desk.toastNotSold', { n: formatInt(d.kept) }))
  return parts.join(' · ')
}

/**
 * @param cargo   Her hold where she lies, as the market's rows (a row per good aboard).
 * @param active  The face is open where she lies: only then is the bill asked.
 * @param stamp   What the market last read as (useTradeEachPreview).
 */
export function useSellSheet(fleet: FleetView, cargo: readonly TradeGoodRow[], active: boolean, stamp: string, onDone: (d: SheetDone) => void): SellSheet {
  const tradeEach = useWorld((s) => s.tradeEach)
  // HER CHOICES belong to the fleet: another fleet in hand starts from the whole hold again
  const [mine, setMine] = useState<{ fleet: string; off: readonly string[]; qty: Readonly<Record<string, number>>; kept: Readonly<Record<string, Refusal>> }>({ fleet: fleet.id, off: [], qty: {}, kept: {} })
  // THE FACE OPENED AGAIN STARTS FROM THE WHOLE HOLD: every good ticked, at all of it (while it stays open a good held back stays held
  // back, through a sale too: nothing ticks itself)
  const [wasActive, setWasActive] = useState(active)
  if (wasActive !== active) {
    setWasActive(active)
    if (active) setMine({ fleet: fleet.id, off: [], qty: {}, kept: {} })
  }
  const state = mine.fleet === fleet.id ? mine : { fleet: fleet.id, off: [], qty: {}, kept: {} }
  const [busy, setBusy] = useState(false)
  const [whole, setWhole] = useState<Refusal | null>(null)
  const [tries, setTries] = useState(0)

  const qtyOf = (code: string): number => {
    const has = cargo.find((r) => r.code === code)?.units ?? 0
    const set = state.qty[code]
    return set === undefined ? has : Math.max(1, Math.min(has, set))
  }
  const lines = useMemo<ManifestLine[]>(
    () =>
      cargo
        .filter((r) => r.units > 0 && !state.off.includes(r.code))
        .map((r) => ({ side: 'sell' as const, good: r.code, qty: state.qty[r.code] === undefined ? r.units : Math.max(1, Math.min(r.units, state.qty[r.code])) })),
    [cargo, state.off, state.qty],
  )
  const all = cargo.length > 0 && lines.length === cargo.length && lines.every((l, i) => l.qty === cargo[i].units)
  const preview = useTradeEachPreview(fleet, 'sell', active ? lines : [], `${stamp}|${tries}`)

  const without = (o: Readonly<Record<string, Refusal>>, code: string) => Object.fromEntries(Object.entries(o).filter(([k]) => k !== code))
  const toggle = (code: string) => {
    setWhole(null)
    setMine({ ...state, off: state.off.includes(code) ? state.off.filter((c) => c !== code) : [...state.off, code], kept: without(state.kept, code) })
  }
  const setQty = (code: string, n: number) => {
    setWhole(null)
    setMine({ ...state, qty: { ...state.qty, [code]: n }, kept: without(state.kept, code) })
  }
  const send = () => {
    if (busy || lines.length === 0) return
    const sent = lines
    const from = fleet.version
    setBusy(true)
    setWhole(null)
    void tradeEach(fleet.id, sent).then((r) => {
      setBusy(false)
      if (r === null) {
        setWhole(useWorld.getState().refusal)
        return
      }
      const kept: Record<string, Refusal> = {}
      for (const x of r.refused) if (sent[x.index]) kept[sent[x.index].good] = x.refusal
      // a count she set is spent with its sale: what is left of a good stands at all of it again
      setMine((m) => ({ fleet: fleet.id, off: m.fleet === fleet.id ? m.off : [], qty: {}, kept }))
      onDone({
        side: 'sell',
        lines: (r.receipt?.lines ?? []).map((l) => ({ good: l.name, qty: l.qty })),
        total: r.receipt ? purseMove(r.receipt) : 0,
        kept: r.refused.length,
        from,
      })
    })
  }
  return {
    cargo,
    ticked: (code) => !state.off.includes(code),
    toggle,
    qtyOf,
    setQty,
    lines,
    all,
    preview,
    refusalOf: (code) => preview.byGood.get(code)?.refusal ?? state.kept[code] ?? null,
    whole,
    busy,
    send,
    again: () => setTries((n) => n + 1),
  }
}
