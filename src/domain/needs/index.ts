// ═══════════════════════════════════════════════════════════════════════════════════════════════
// WHAT NEEDS HER — where each thing the server names is acted on (owner row 406, Leg 5 "Needs you")
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// §7B (docs/NO_SPAGHETTI.md), answered before the first line:
//   CONCEPT       `world.needs_me()` (0567) serves one ITEM for each thing she can act on now. WHAT needs her is the server's, whole:
//                 nothing here adds an item, drops one or decides a state. This file is the one table of WHERE an item is acted on:
//                 the tab that wears its badge, and the press that mends it.
//   LIVES HERE    src/domain/needs, pure: no React, no store, no router. The tab bar (app/NavBar.tsx) counts with `needCounts`; the
//                 While away card (app/AwayCard.tsx) draws a line an item with `needFix`; live/useNeeds.ts asks the read.
//   ONE AUTHORITY the press that mends a job's code is domain/fleet `fixOf`, as HQ's rows use it; a wreck's is its own (`wreck`).
//   WRONG SHAPE   a screen that works out "is this fleet idle / stopped" for a badge; a second table of code -> press.

import { fixOf, type WorkerFix } from '../fleet'
import type { NeedItem, NeedKind } from '../../lib/rpc'

/** The tabs that can wear a badge, by route. */
export type NeedTab = '/city' | '/command' | '/cargo' | '/fleets' | '/land'

/** THE ONE TABLE: the tab each kind is acted on. A job is mended and a fleet is put to work on Fleets (her card carries her job, her
 *  fix and Send); landed cargo is sold on Trade; a choice at sea is answered on HQ's board; the party is collected on Land; a full
 *  Storage is emptied from Cargo. */
const TAB: Record<NeedKind, NeedTab> = {
  stopped: '/fleets',
  waiting: '/fleets',
  stale: '/fleets',
  wrecked: '/fleets',
  route: '/fleets',
  idle: '/fleets',
  cargo: '/command',
  choice: '/city',
  collect: '/land',
  shed: '/land',
  storage: '/cargo',
}

/** The tab an item's badge stands on. `cargoTab`: whether the bar has a Cargo tab (row 406, Leg 2); without one a full Storage is
 *  HQ's, where the home city's Storage is. */
export function needTab(item: Pick<NeedItem, 'kind'>, cargoTab: boolean): NeedTab {
  const tab = TAB[item.kind]
  return tab === '/cargo' && !cargoTab ? '/city' : tab
}

/** How many things wait behind each tab. A tab with none has no entry. */
export function needCounts(items: readonly NeedItem[], cargoTab: boolean): Partial<Record<NeedTab, number>> {
  const out: Partial<Record<NeedTab, number>> = {}
  for (const it of items) {
    const tab = needTab(it, cargoTab)
    out[tab] = (out[tab] ?? 0) + 1
  }
  return out
}

/** A stale job's mend (0567 `stale`: a job that has waited on prices past `needs_stale_wait_minutes`): the Best run, the job the
 *  server picks a sale for each time. The same job Assign's Best run sets (world.actions `sea:best`: kind best, no settings). Its
 *  other press is Change (Assign). */
export const BEST_RUN_JOB = { kind: 'best', params: {} } as const

/** How long a stale job has waited, in ms, at `now` (0 when the server named no start). */
export function staleFor(item: Pick<NeedItem, 'since'>, now: number): number {
  const at = item.since ? Date.parse(item.since) : NaN
  return Number.isFinite(at) ? Math.max(0, now - at) : 0
}

/** The one press that mends an item in place, or null (it is acted on where its tab lands): a job's code by `fixOf`, a wreck's own. */
export function needFix(item: Pick<NeedItem, 'kind' | 'code'>): WorkerFix | null {
  if (item.kind === 'wrecked') return 'wreck'
  return item.kind === 'stopped' || item.kind === 'waiting' ? fixOf(item.code) : null
}

/** An item's identity: the same thing still waiting is the same line (a list key, and what a notification is sent once for). */
export function needKey(item: NeedItem): string {
  return `${item.kind}:${item.fleet ?? item.party ?? item.port ?? ''}:${item.choice ?? item.code ?? ''}`
}

/** The first item behind a tab: what a press on the badged tab lands on. */
export function firstNeed(items: readonly NeedItem[], tab: NeedTab, cargoTab: boolean): NeedItem | null {
  return items.find((it) => needTab(it, cargoTab) === tab) ?? null
}

/** The items worth a browser notification (owner: "only for arrivals and stopped jobs"): a job stopped, cargo landed, a fleet idle in port. */
export function needNotifies(item: Pick<NeedItem, 'kind'>): boolean {
  return item.kind === 'stopped' || item.kind === 'cargo' || item.kind === 'idle'
}
