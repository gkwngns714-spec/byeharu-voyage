import { useEffect } from 'react'
import { create } from 'zustand'
import { cmdHideQuests, worldQuests, type QuestStep } from '../lib/rpc'
import { useWorld } from './worldStore'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE GUIDED FIRST WEEK (0571) — world.quests(), asked in ONE place and kept in ONE store.
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// The quest bar (app/QuestBar.tsx) and the Menu's hide press read `useQuests`. Nothing else asks the read. Her progress is the
// server's (each step's done, read from what she did); this store keeps only its last answer and what she PASSED on this device
// (a look step she looked at: domain/quests says why that is not progress).
//
// WHEN IT IS ASKED (never on the world's beat): once the world is up; when the game comes back into view; when one of her fleets
// acts (a new version in world.fleets: a buy, a sale, a sailing, an arrival, a move); after her hide press; else every SLOW_MS while
// in view. Two asks are never closer than GAP_MS. A world without the read (the client landed before 0571) answers a refusal:
// nothing is drawn and it is not asked again this visit.

const GAP_MS = 3_000
const SLOW_MS = 60_000

interface QuestsState {
  /** True once the read has answered for this company (a refusal too: then `served` is false). */
  ready: boolean
  /** True when the world serves the chain (the read answered for a company). */
  served: boolean
  hidden: boolean
  steps: readonly QuestStep[]
  /** Steps she passed on this device (look steps looked at; steps skipped before Skip went, 2026-12-15), by id. */
  passed: ReadonlySet<string>
  company: string | null
}

export const useQuests = create<QuestsState>()(() => ({ ready: false, served: false, hidden: false, steps: [], passed: new Set(), company: null }))

const passedKey = (company: string) => `bv.quests.passed.${company}`

function loadPassed(company: string): Set<string> {
  try {
    const raw = window.localStorage.getItem(passedKey(company))
    const list: unknown = raw ? JSON.parse(raw) : []
    return new Set(Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : [])
  } catch {
    return new Set()
  }
}

/** She passed a look step on this device (she looked at it). */
export function passQuest(id: string): void {
  const { company, passed } = useQuests.getState()
  if (company === null || passed.has(id)) return
  const next = new Set(passed)
  next.add(id)
  useQuests.setState({ passed: next })
  try {
    window.localStorage.setItem(passedKey(company), JSON.stringify([...next]))
  } catch {
    // a browser that keeps nothing: passed for this visit only
  }
}

/** Her one flag: hide the chain (Menu), or bring it back. Bringing it back also forgets what she passed on this device. */
export async function hideQuests(hidden: boolean): Promise<boolean> {
  const r = await cmdHideQuests(hidden)
  if (!r.ok) return false
  const { company } = useQuests.getState()
  if (!hidden && company !== null) {
    try {
      window.localStorage.removeItem(passedKey(company))
    } catch {
      // nothing kept
    }
    useQuests.setState({ passed: new Set() })
  }
  useQuests.setState({ hidden })
  watch.poke()
  return true
}

/** THE ONE ASKER. Mounted once by each shell (app/questLine.ts). */
export function useQuestsWatch(): void {
  const company = useWorld((s) => (s.phase === 'ready' ? (s.player?.id ?? null) : null))
  const moved = useWorld((s) => s.fleets.map((f) => `${f.id}.${f.version}`).join(','))

  useEffect(() => {
    if (company === null) return
    return watch.join(company)
  }, [company])

  useEffect(() => {
    if (company !== null) watch.poke()
  }, [company, moved])
}

const watch = (() => {
  let company: string | null = null
  let mounts = 0
  let lastAt = 0
  let asking = false
  let again = false
  let gone = false
  let trail: number | null = null
  let slow: number | null = null

  const ask = async () => {
    if (company === null || gone) return
    if (asking) {
      again = true
      return
    }
    asking = true
    lastAt = Date.now()
    const forCompany = company
    const r = await worldQuests()
    asking = false
    if (company !== forCompany) return
    if (!r.ok) {
      gone = r.refusal.code === 'E_NO_SUCH_RPC'
      // a fault keeps what was last read; a world without the read is answered once: nothing to show
      if (gone || !useQuests.getState().ready) useQuests.setState({ ready: true, served: false, steps: [] })
    } else if (!r.value.company) {
      useQuests.setState({ ready: true, served: false, hidden: false, steps: [] })
    } else {
      useQuests.setState({ ready: true, served: true, hidden: r.value.hidden, steps: r.value.steps })
    }
    if (again) {
      again = false
      poke()
    }
  }

  const poke = () => {
    if (company === null || gone || trail !== null) return
    if (document.visibilityState !== 'visible') return
    const wait = Math.max(0, lastAt + GAP_MS - Date.now())
    trail = window.setTimeout(() => {
      trail = null
      void ask()
    }, wait)
  }

  const onVisible = () => {
    if (document.visibilityState === 'visible') poke()
  }

  const tick = () => {
    if (Date.now() - lastAt >= SLOW_MS) poke()
  }

  return {
    poke,
    join(id: string): () => void {
      if (company !== id) {
        company = id
        gone = false
        lastAt = 0
        useQuests.setState({ ready: false, served: false, hidden: false, steps: [], passed: loadPassed(id), company: id })
      }
      mounts += 1
      if (mounts === 1) {
        document.addEventListener('visibilitychange', onVisible)
        slow = window.setInterval(tick, 10_000)
      }
      poke()
      return () => {
        mounts -= 1
        if (mounts > 0) return
        document.removeEventListener('visibilitychange', onVisible)
        if (slow !== null) window.clearInterval(slow)
        if (trail !== null) window.clearTimeout(trail)
        slow = null
        trail = null
      }
    },
  }
})()
