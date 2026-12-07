// THE BASKET BEING STAGED — the lines a player has put on the market's basket and not yet bought.
// docs/QUAY_LEDGER.md §3 C (owner row 76, slice 2); since 2026-12-07 the Buy face of the Trade tab is its one face
// (features/command/buysell/BuyBasket.tsx, owner row 406 Leg 1), and its door is `cmd.trade_each` (0564).
//
// ── THE CONCEPT, IN ONE NOUN PHRASE (docs/NO_SPAGHETTI.md §7B) ─────────────────────────────────
// "What the player has staged, and not yet traded." It is a CHOICE, like the harbour beside it
// (harbour.ts) — not a fact the server holds (`src/live` keeps only what the server last said, and
// no payload carries a half-written basket), and not a rule of the game (`src/domain` decides
// nothing, and this decides nothing either: legality is the dry run's, one line per good
// is `E_MANIFEST_DUPLICATE`'s, and `stageLine` below merely keeps the list tidy for the eye).
//
// ── NOT PERSISTED, ON PURPOSE ───────────────────────────────────────────────────────────────────
// harbourStore survives a reload because a harbour you are reading is still the same harbour
// tomorrow. A basket is priced against a market that STEPS every fifteen minutes and against a
// ship that may have sailed; a line remembered across a reload is a stale byte dressed as a
// choice. So this lives in memory and dies with the tab.
//
// ── ONE KEY: (fleet, port) ──────────────────────────────────────────────────────────────────────
// A basket is one fleet's, at one market — the fleet the door takes, at the port she lies in.
// Staging a line for a different key DROPS the old lines rather than mixing them: a basket that
// straddled two ports could never land as one order, so it must never exist here either.
//
// ── WHAT IS NOT HERE ANY MORE (2026-12-07) ──────────────────────────────────────────────────────
// The last basket's receipt (`receipt`, `settle`, `receiptFor`, `dismissReceipt`) and `clear`: the
// receipt was written by one caller and read by none since the tray that printed it was deleted
// (2026-12-03), and the Buy face says what a press did in its toast and takes the bought lines out
// one by one (`remove`).

import { create } from 'zustand'
import type { ManifestLine } from '../lib/rpc'

export interface ManifestKey {
  fleet: string
  port: string
}

export interface ManifestState {
  /** Whose basket this is, or null while nothing is staged. */
  key: ManifestKey | null
  /** In the order they were staged — the order the door answers each line against. */
  lines: ManifestLine[]
  /** Put a line on the basket. Replaces the line for the same good; a new key drops old lines. */
  stage: (fleet: string, port: string, line: ManifestLine) => void
  remove: (good: string) => void
}

/** The ONE empty list, so a selector that finds nothing returns the same reference every time
 *  (zustand compares by identity; a fresh `[]` per read is a render loop). */
const NONE: ManifestLine[] = []

const sameKey = (key: ManifestKey | null, fleet: string, port: string): boolean =>
  key !== null && key.fleet === fleet && key.port === port

/**
 * ONE LINE PER GOOD, replaced in place. A second line for a good already staged — on either side —
 * takes that line's position rather than appending, so re-choosing a quantity does not shuffle
 * the list under the finger. Pure and exported so a Node spec pins it.
 */
export function stageLine(lines: readonly ManifestLine[], line: ManifestLine): ManifestLine[] {
  const at = lines.findIndex((l) => l.good === line.good)
  if (at < 0) return [...lines, line]
  return lines.map((l, i) => (i === at ? line : l))
}

/** The staged lines, but ONLY for this fleet at this port — any other board reads an empty basket. */
export function linesFor(s: Pick<ManifestState, 'key' | 'lines'>, fleet: string, port: string): ManifestLine[] {
  return sameKey(s.key, fleet, port) ? s.lines : NONE
}

export const useManifest = create<ManifestState>()((set) => ({
  key: null,
  lines: NONE,
  stage: (fleet, port, line) =>
    set((s) => ({
      key: { fleet, port },
      lines: stageLine(sameKey(s.key, fleet, port) ? s.lines : NONE, line),
    })),
  remove: (good) =>
    set((s) => {
      const lines = s.lines.filter((l) => l.good !== good)
      return lines.length === 0 ? { key: null, lines: NONE } : { lines }
    }),
}))
