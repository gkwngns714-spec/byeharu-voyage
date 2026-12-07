import { useMemo } from 'react'
import { cmdPreviewTradeEach, ok } from '../lib/rpc'
import type { FleetView, ManifestLine, ManifestReceipt, ManifestReceiptLine, Refusal } from '../lib/rpc'
import { useServedRead } from './useServedRead'
import { useSettled } from './useSettled'

// THE BILL BEFORE THE PRESS, FOR SEVERAL LINES (0564, `cmd.trade_each` asked dry; owner row 406, Leg 1). Trade's two faces (the hold on
// Sell, the basket on Buy) ask this once for the lines as they stand: each line's figures, or the server's own reason why it cannot
// go, and the purse and the hold after. Every figure is served; nothing is priced or summed here.
//
// ASKED ON A SETTLED BASKET, NEVER ON A KEY (docs/dev-log/2026-12-07-ux-trade-server.md "Load": the dry run costs a pass of the runner
// for the lines and one more for each refused line): the lines must stand still for SETTLE_MS before the server is asked, and the
// same lines are asked again only when what they are priced against has moved: her fleet's version (a trade landed) or the market's
// own read (`stamp`, a price step). It does not ride the world's beat.

/** How long the lines must stand still before they are priced. Longer than one line's (useSettled): a count typed is several keys. */
const SETTLE_MS = 400

/** What one line of the lines sent came to: its served figures, or the server's refusal. Neither while the answer is on the wire. */
export interface EachLine {
  line: ManifestReceiptLine | null
  refusal: Refusal | null
}

export interface TradeEachPreview {
  /** By the good's code, for the lines as they stand now; empty until their answer lands. */
  byGood: ReadonlyMap<string, EachLine>
  /** The receipt of the lines that can go (totals, the purse, the hold after); null when none can, or none is asked. */
  receipt: ManifestReceipt | null
  /** The server refused the whole question (not her fleet, too many lines): its reason. */
  refusal: Refusal | null
  /** The figures on screen answer other lines than the ones now standing (or none have landed yet): dim them, do not send on them. */
  pending: boolean
}

interface Answer {
  asked: string
  sent: readonly ManifestLine[]
  receipt: ManifestReceipt | null
  refused: readonly { index: number; refusal: Refusal }[]
  refusal: Refusal | null
}

const NONE: ReadonlyMap<string, EachLine> = new Map()

/**
 * @param face   Which face asks ('buy' / 'sell'): the two never show each other's answer.
 * @param lines  The lines as they stand; none: nothing is asked.
 * @param stamp  What the market last read as (any string that changes when its prices do).
 */
export function useTradeEachPreview(fleet: FleetView, face: 'buy' | 'sell', lines: readonly ManifestLine[], stamp: string): TradeEachPreview {
  const text = lines.length > 0 ? JSON.stringify(lines) : ''
  const settled = useSettled(text, SETTLE_MS)
  // ASKED ONLY ONCE THE LINES STAND STILL: while they are being changed (or have just been spent by the press: the world read after a
  // sale lands with the old lines still settling) nothing is asked, and the last answer stands, dim
  const asking = settled !== '' && settled === text
  const read = useServedRead<Answer>(
    `${fleet.id}:each:${face}`,
    async () => {
      const sent = JSON.parse(settled) as ManifestLine[]
      const r = await cmdPreviewTradeEach(fleet.id, sent)
      return ok<Answer>(
        r.ok
          ? { asked: settled, sent, receipt: r.value.receipt, refused: r.value.refused.map((x) => ({ index: x.index, refusal: x.refusal })), refusal: null }
          : { asked: settled, sent, receipt: null, refused: [], refusal: r.refusal },
      )
    },
    { question: asking ? `${fleet.version}|${stamp}|${settled}` : null, trigger: fleet.version, name: 'cmdPreviewTradeEach', cache: false },
  )
  const view = read.view
  return useMemo<TradeEachPreview>(() => {
    if (text === '') return { byGood: NONE, receipt: null, refusal: null, pending: false }
    if (view === null) return { byGood: NONE, receipt: null, refusal: null, pending: true }
    // THE LAST ANSWER STANDS, DIM, WHILE THE NEXT IS ASKED (no blink on every count): a line still standing keeps its last figures until
    // the new ones land; a line taken out is not shown. `pending` says the figures are not yet for the lines as they stand.
    const now = new Set((JSON.parse(text) as ManifestLine[]).map((l) => l.good))
    const byGood = new Map<string, EachLine>()
    for (const l of view.receipt?.lines ?? []) {
      const sent = view.sent[l.index]
      if (sent && now.has(sent.good)) byGood.set(sent.good, { line: l, refusal: null })
    }
    for (const x of view.refused) {
      const sent = view.sent[x.index]
      if (sent && now.has(sent.good)) byGood.set(sent.good, { line: null, refusal: x.refusal })
    }
    return { byGood, receipt: view.receipt, refusal: view.refusal, pending: view.asked !== text || read.stale || read.loading }
  }, [text, view, read.stale, read.loading])
}
