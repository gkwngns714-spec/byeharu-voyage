import { useMemo, useState } from 'react'
import { Field, Figure, Note, Row } from '../components/ui'
import { FulfilTray } from './FulfilTray'
import { QuayLedger } from './QuayLedger'
import { RequestBoard } from './RequestBoard'
import { StepQuestion } from './StepQuestion'
import { TradeFaces } from './TradeFaces'
import { useTradeFace } from './tradeFace'
import { useStepOrder } from './useStepOrder'
import { fleetCargoByCode } from '../domain/fleet'
import { useRequests } from './useRequests'
import { fold, foldedMatch } from '../lib/text'
import { formatVoyageDays } from '../lib/format'
import type { FleetView, MarketGood, SnapshotPort, TradeRequest } from '../lib/rpc'
import { useManifest } from '../store/manifest'
import { useT } from '../lib/i18n'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// TRADE, AT THE PORT YOU ARE DOCKED IN — the Quay Ledger's board (owner row 76), on the face
// row 53 put it on, redrawn to docs/QUAY_LEDGER.md §3 A, with the BASKET beside it (rows 76, 80).
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// The owner: *"since each port, city will have different market - trade goods, i want buy and sell
// on port tab, the market in port tab - where i press market, then choose to trade."* 0061 and 0062
// made the market a fact about the PORT, so what is on the market belongs on the harbour, and since
// 2026-09-09 (*"Buy and sell should be in port - market"*) this is the ONLY place a good is bought
// or sold from. The two things that came with that: THE HAGGLE (`HaggleThread`, one row inside
// the tray that unfolds into the merchant's turns — on BOTH sides since slice 3, 2026-09-13) and
// RESUPPLY (the supplies row, opening the step tray).
//
// ── ONE ROW PER GOOD (2026-09-11) ──────────────────────────────────────────────────────────────
// The tile grid is gone. Row 76's approved board is a ledger (QuayLedger.tsx): a `TradeRow` per
// good — the name, the served rarity mark, `N units on board`, the tide inside the range, and the
// two price cells that are the two acts (row 6). A press opens the ONE tray — docked to the bottom
// edge on a phone, standing beside the column from `lg` — so nothing above the finger moves.
//
// ── THE BASKET, AND THE ONE STATE THAT SAYS WHICH TRAY STANDS (slice 2, 2026-09-13) ────────────
// The reference's centre is its basket: several lines staged, one total, one press. Here it is
// `ManifestPanel`, and on a wide glass it is what the right-hand slot ALWAYS shows on this face —
// empty, with lines, or as the receipt. A price press opens the trade tray IN THAT SLOT (it
// replaces the basket; closing the pick returns to it), and the tray's second act, `Add to
// basket`, stages the line here. PR #59's first cut let two docked trays mount at once (the
// review's MUST-FIX 3: three independent booleans), so which tray stands is now ONE state:
//     slot.kind = 'pick'     → TradeTray for that good, at half
//                 'supplies' → the resupply step tray
//                 'basket'   → ManifestPanel (its face is the store's: receipt · lines · empty)
//                 'none'     → nothing docked — a phone put the basket away; the lines are kept,
//                              and the next press on the board brings it back. A wide glass
//                              never shows an empty slot, so there 'none' reads as 'basket'.
// The basket is priced ONCE here (`useManifestPreview`) and the panel prints that answer.
//
// ── THE THREE FACES, AND THE REQUEST BOARD (slice 4, 2026-09-14, migration 0087) ────────────────
// docs/QUAY_LEDGER.md §3 A: `Segmented` Buy · Sell · Requests. Buy and Sell are two faces of the
// ONE ledger — every row keeps both its cells (owner row 6); Sell narrows the rows to what the
// ship carries, so a captain with cargo to move sees only that. Requests is the reference's 의뢰
// board: what this port asks for (`world.contracts`, read by `useRequests` on the world's beat),
// one row per request shaped like the ledger's, ONE cell `fulfil` carrying the premium, dead with
// its reason when the lot is not all on board. A press opens `FulfilTray` in the SAME slot —
//     slot.kind = 'request'  → FulfilTray for that request, at half
// and on success the served receipt (0083's, with the premium as its own line) is settled onto the
// basket store so the slot turns over to the RECEIPT face exactly as a landed basket does. Which
// face is up is `useTradeFace` (tradeFace.ts), shared with the read-only board.
//
// ── WHAT IS DRAWN HERE IS NOT THIS SCREEN'S ───────────────────────────────────────────────────
// The ledger is `QuayLedger`, shared with the read-only face; the row and the trays are the design
// system's; the act — the grammar, the door, the ceiling, the dry run, the server's refusal — is
// `useTrade`'s; the trend is `usePriceSeries`'s; the basket's faces are `ManifestPanel`'s. What
// this file owns is the text FILTER, the pick, the quantity, the supplies row, and the slot.
//
// ── WHAT IT DOES NOT OWN ───────────────────────────────────────────────────────────────────────
// No price arithmetic, no legality check, no grammar, no quantity rule, no ledger order.
// `fleetCargoByCode` is the one fold of a cargo list; `useTrade` owns the capacity read, the dry
// run and the one door (`cmd.issue`); `issueManifest` is the basket's. A port with nobody of yours
// docked is not this file's at all — PortScreen mounts the read-only ledger (PortPrices.tsx).
// ═══════════════════════════════════════════════════════════════════════════════════════════════

// 2026-12-03 (the port renewal): A PRICE PRESSED OPENS THE ONE TRADE SURFACE (features/command/buysell/Bill.tsx) through `onTrade`, on
// every caller (HQ's sheet, the Office's City). The tray this face opened itself (TradeTray, its haggle thread and its basket stage) is
// deleted: it could no longer be reached. What stays here is the ledger, the supplies row and the request board.
type Slot = { kind: 'none' } | { kind: 'supplies' } | { kind: 'request'; request: TradeRequest }

const NONE: Slot = { kind: 'none' }

export function PortTrade({
  goods,
  fleet,
  port,
  onTrade,
}: {
  /** `world.market(port)`'s goods for THIS harbour — the read PortScreen already makes. */
  goods: readonly MarketGood[]
  /** The fleet of yours docked here — the one that trades (`docked[0]`, PortScreen). */
  fleet: FleetView
  /** This harbour — its culture, printed only where it refuses a good (§6). */
  port: SnapshotPort
  /** A price pressed: THE trade surface opens for that good and side (HQ's sheet). */
  onTrade: (good: MarketGood, intent: 'buy' | 'sell') => void
}) {
  const t = useT()
  const [filter, setFilter] = useState('')
  const [slot, setSlot] = useState<Slot>(NONE)
  const aboard = useMemo(() => fleetCargoByCode(fleet), [fleet])
  // WHICH FACE — shared with the read-only board (tradeFace.ts). The request board is read on
  // the world's beat whatever face is up: a fresh board on turning to it is the reader's due.
  const face = useTradeFace((s) => s.face)
  const board = useRequests(port.id)
  // THE TEXT FILTER is this face's chrome; the ledger's own membership and order are QuayLedger's.
  // On the Sell face the same rows are narrowed to what the ship carries — a filter, not a second
  // ledger; on Requests it narrows the board by the same three words.
  const q = fold(filter.trim())
  const matching = useMemo(
    () => goods.filter((g) => foldedMatch(q, g.name, g.code, g.category) && (face !== 'sell' || (aboard[g.code] ?? 0) > 0)),
    [goods, q, face, aboard],
  )
  const requests = useMemo(
    () => (board.view ? board.view.contracts.filter((r) => foldedMatch(q, r.name, r.good, r.category)) : null),
    [board.view, q],
  )
  // THE OPEN REQUEST, as the board now serves it: its price and its budget move while the tray stands. One gone from the board keeps its last row; the tray's dry run says why.
  const openRequest = slot.kind === 'request' ? (board.view?.contracts.find((r) => r.id === slot.request.id) ?? slot.request) : null
  const settleReceipt = useManifest((s) => s.settle)
  const shut = () => setSlot(NONE)
  const provision = useStepOrder(fleet, 'PROVISION', slot.kind === 'supplies', shut)

  return (
    <>
      {/* SUPPLIES — how many days it has, and the press that buys more. */}
      <Row
        label={t('trade.supplies')}
        value={<Figure value={formatVoyageDays(fleet.endurance_days)} />}
        chevron
        onClick={() => setSlot({ kind: 'supplies' })}
        data-testid="quay-stores"
      />

      <TradeFaces />

      <Field
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        onClear={() => setFilter('')}
        aria-label={t('trade.filterGoods')}
        placeholder={t('trade.filterGoods')}
        spellCheck={false}
        autoCorrect="off"
        className="mt-3"
      />

      {face === 'requests' ? (
        <RequestBoard
          requests={requests}
          loading={board.loading}
          aboard={aboard}
          docked
          pick={slot.kind === 'request' ? slot.request.id : null}
          onPick={(request) => setSlot({ kind: 'request', request })}
          at={port.code}
        />
      ) : (
        <QuayLedger
          goods={matching}
          aboard={aboard}
          pick={null}
          onPick={onTrade}
          empty={
            <Note tone="neutral" className="mt-3">
              {t(face === 'sell' ? 'trade.noCargoSell' : 'trade.noMatch')}
            </Note>
          }
        />
      )}

      {openRequest && (
        <FulfilTray
          fleet={fleet}
          request={openRequest}
          aboard={aboard[openRequest.good] ?? 0}
          onClose={shut}
          onSettled={(receipt) => {
            settleReceipt(fleet.id, port.code, receipt)
            shut()
          }}
        />
      )}

      {slot.kind === 'supplies' && (
        <StepQuestion
          fleet={fleet}
          port={port}
          step={provision}
          onClose={() => {
            shut()
            provision.reset()
          }}
        />
      )}
    </>
  )
}
