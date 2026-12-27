import { create } from 'zustand'
import type { FirstVoyageCode, MasterySale } from '../lib/rpc'
import type { LevelLine } from './levelLines'

// THE REWARD QUEUE (2026-12-14, owner: "level-up text must never overlay the working screen": a level card in the glass's middle
// ghosted through the Trade basket). Every small reward the ledger announces by itself (a level crossed, a good's mastery risen at the
// quay, a starter step's coins) is ONE item here, and RewardStrip.tsx is the one place that draws them: a single line in the top bar's own place (the bar's
// 52 px / 36 px, opaque), one item at a time. The strip is chrome, never a page, so it covers no working text; it takes no press;
// it never moves the page. Its writers: RewardStrip's reader of the ledger, and useStarterPay.ts. One reader (its presenter).

export type RewardItem =
  | { id: number; kind: 'level'; lines: LevelLine[] }
  | { id: number; kind: 'mastery'; m: MasterySale }
  | { id: number; kind: 'coins'; ducats: number; /** The starter steps these coins were paid for, in order (the served `just`). */ steps: readonly FirstVoyageCode[] }

type NewReward = { kind: 'level'; lines: LevelLine[] } | { kind: 'mastery'; m: MasterySale } | { kind: 'coins'; ducats: number; steps: readonly FirstVoyageCode[] }

let nextId = 1

export const useRewardQueue = create<{ queue: RewardItem[] }>(() => ({ queue: [] }))

/** Add a reward at the back of the queue. */
export function pushReward(r: NewReward): void {
  const item: RewardItem = { ...r, id: nextId++ }
  useRewardQueue.setState((s) => ({ queue: [...s.queue, item] }))
}

/** The front reward has had its moment. */
export function shiftReward(id: number): void {
  useRewardQueue.setState((s) => (s.queue[0]?.id === id ? { queue: s.queue.slice(1) } : s))
}
