import { useMemo, useState } from 'react'
import { useTradeEachPreview, type TradeEachPreview } from '../../../live/useTradeEach'
import { useWorld } from '../../../live/worldStore'
import type { FleetView, ManifestLine, Refusal } from '../../../lib/rpc'
import { linesFor, useManifest } from '../../../store/manifest'
import { purseMove } from './billRules'
import type { SheetDone } from './useSellSheet'

// THE BASKET (BuyBasket.tsx draws it): the lines staged for this fleet at this port (store/manifest.ts), their dry run and the press.

export interface Basket {
  /** The basket's port (where she lies, the city in hand); null: no basket here (another city's board, or at sea). */
  port: string | null
  /** The goods in the basket, in the order they were added. */
  goods: readonly string[]
  has: (code: string) => boolean
  qtyOf: (code: string) => number
  add: (code: string) => void
  drop: (code: string) => void
  setQty: (code: string, n: number) => void
  /** The lines the press sends: the sized ones. */
  lines: readonly ManifestLine[]
  preview: TradeEachPreview
  refusalOf: (code: string) => Refusal | null
  whole: Refusal | null
  busy: boolean
  send: () => void
  again: () => void
}

/**
 * @param port   The port CODE of the basket: where she lies, when that is the city in hand; else null.
 * @param stamp  What the market last read as (useTradeEachPreview).
 */
export function useBasket(fleet: FleetView, port: string | null, active: boolean, stamp: string, onDone: (d: SheetDone) => void): Basket {
  const tradeEach = useWorld((s) => s.tradeEach)
  const staged = useManifest((s) => (port ? linesFor(s, fleet.id, port) : linesFor(s, '', '')))
  const stage = useManifest((s) => s.stage)
  const remove = useManifest((s) => s.remove)
  const [busy, setBusy] = useState(false)
  const [whole, setWhole] = useState<Refusal | null>(null)
  const [kept, setKept] = useState<Readonly<Record<string, Refusal>>>({})
  const [tries, setTries] = useState(0)

  const lines = useMemo(() => staged.filter((l) => l.side === 'buy' && l.qty > 0), [staged])
  const preview = useTradeEachPreview(fleet, 'buy', active && port ? lines : [], `${stamp}|${tries}`)
  const forget = (code: string) => setKept((k) => (code in k ? Object.fromEntries(Object.entries(k).filter(([c]) => c !== code)) : k))

  const send = () => {
    if (busy || lines.length === 0 || !port) return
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
      const stays: Record<string, Refusal> = {}
      for (const x of r.refused) if (sent[x.index]) stays[sent[x.index].good] = x.refusal
      // what was bought leaves the basket; a refused line stays, with its reason
      for (const l of r.receipt?.lines ?? []) if (sent[l.index]) remove(sent[l.index].good)
      setKept(stays)
      onDone({
        side: 'buy',
        lines: (r.receipt?.lines ?? []).map((l) => ({ good: l.name, qty: l.qty })),
        total: r.receipt ? purseMove(r.receipt) : 0,
        kept: r.refused.length,
        from,
      })
    })
  }
  return {
    port,
    goods: staged.map((l) => l.good),
    has: (code) => staged.some((l) => l.good === code),
    qtyOf: (code) => staged.find((l) => l.good === code)?.qty ?? 0,
    add: (code) => {
      if (!port) return
      setWhole(null)
      stage(fleet.id, port, { side: 'buy', good: code, qty: 0 })
    },
    drop: (code) => {
      setWhole(null)
      forget(code)
      remove(code)
    },
    setQty: (code, n) => {
      if (!port) return
      setWhole(null)
      forget(code)
      stage(fleet.id, port, { side: 'buy', good: code, qty: n })
    },
    lines,
    preview,
    refusalOf: (code) => preview.byGood.get(code)?.refusal ?? kept[code] ?? null,
    whole,
    busy,
    send,
    again: () => setTries((n) => n + 1),
  }
}
