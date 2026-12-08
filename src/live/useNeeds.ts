import { useEffect } from 'react'
import { create } from 'zustand'
import { needKey, needNotifies } from '../domain/needs'
import { getLocale, tFor } from '../lib/i18n'
import { worldNeedsMe, type NeedItem } from '../lib/rpc'
import { sendNotice, useNotify } from './notify'
import { useJobEdits } from './useAwayReport'
import { useWorkEdits } from './useWorkers'
import { useWorld } from './worldStore'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// WHAT NEEDS HER (0567; owner row 406, Leg 5) — world.needs_me(), asked in ONE place and kept in ONE store.
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// The tab badges (app/NavBar.tsx), the "Needs you" lines of the While away card (app/AwayCard.tsx) and the browser notification all
// read `useNeeds`. Nothing else asks the read, and no screen works out "what needs her" for itself.
//
// WHEN IT IS ASKED (never on the world's beat):
//   · once the world is up, and when the game comes back into view;
//   · when one of her fleets acts (a new version in world.fleets: an arrival, an order run, a sale);
//   · after a press of hers that changes a job or the land party (useJobEdits, useWorkEdits), and when a caller says so (`askNeeds`);
//   · else no sooner than the served `ask_s` (60 s): a job that stops by itself moves no fleet, so a slow clock finds it.
//   Two asks are never closer than GAP_MS; a trigger inside the gap is asked at its end. Out of view it is asked only on the slow
//   clock, and only while notifications are on (they are its one reader then).
// A world without the read (the client landed before 0567) answers a refusal: nothing is drawn and it is not asked again this visit.

/** The least time between two asks, whatever triggers them. */
const GAP_MS = 4_000
/** The slow clock until the read serves its own (`ask_s`). */
const SLOW_MS = 60_000

interface NeedsState {
  /** What needs her now; empty until the first answer and when nothing does. */
  items: readonly NeedItem[]
  /** When the server read them (ms; null before the first answer): how long a stale job has waited is counted to here. */
  at: number | null
  /** True once the read has answered for this company. */
  ready: boolean
  /** Moved by `askNeeds`: the watcher asks again. */
  asks: number
}

export const useNeeds = create<NeedsState>()(() => ({ items: [], at: null, ready: false, asks: 0 }))

/** A press changed what may need her (a choice answered, a collect): ask again. */
export function askNeeds(): void {
  useNeeds.setState((s) => ({ asks: s.asks + 1 }))
}

/** The things already said by a notification, or seen on the glass, this visit (by `needKey`): each is said once. */
const said = new Set<string>()

function notify(items: readonly NeedItem[], first: boolean): void {
  const t = tFor(getLocale())
  for (const it of items) {
    const key = needKey(it)
    if (said.has(key)) continue
    said.add(key)
    // the first answer of a visit is what was already so when she opened the game: nothing new to tell
    if (first || !needNotifies(it) || !it.name) continue
    sendNotice(t(it.kind === 'stopped' ? 'needs.noteStopped' : it.kind === 'cargo' ? 'needs.noteCargo' : 'needs.noteIdle', { name: it.name }), key)
  }
  // a thing that no longer waits may be said again if it comes back
  const now = new Set(items.map(needKey))
  for (const key of said) if (!now.has(key)) said.delete(key)
}

/** THE ONE ASKER. Mounted once by each shell (app/NeedsWatch.tsx). */
export function useNeedsWatch(): void {
  const company = useWorld((s) => (s.phase === 'ready' ? (s.player?.id ?? null) : null))
  const moved = useWorld((s) => s.fleets.map((f) => `${f.id}.${f.version}`).join(','))
  const jobs = useJobEdits((s) => s.edits)
  const work = useWorkEdits((s) => s.edits)
  const asks = useNeeds((s) => s.asks)

  useEffect(() => {
    if (company === null) return
    return watch.join(company)
  }, [company])

  // a fleet acted, a job or the party was changed, or a caller asked
  useEffect(() => {
    if (company !== null) watch.poke()
  }, [company, moved, jobs, work, asks])
}

/** The asker's own state, outside React: one clock and one request on the wire however many shells are mounted. */
const watch = (() => {
  let company: string | null = null
  let mounts = 0
  let lastAt = 0
  let asking = false
  let again = false
  let gone = false
  let first = true
  let slowMs = SLOW_MS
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
    const r = await worldNeedsMe()
    asking = false
    if (company !== forCompany) return
    if (!r.ok) {
      // a world without the read, or a fault: draw nothing, and do not ask a missing door again
      gone = r.refusal.code === 'E_NO_SUCH_RPC'
      useNeeds.setState({ items: [], at: null, ready: false })
    } else {
      const items = r.value.company ? r.value.items : []
      if (r.value.company && r.value.ask_s > 0) slowMs = Math.max(GAP_MS, r.value.ask_s * 1000)
      notify(items, first)
      first = false
      useNeeds.setState({ items, at: r.value.company ? Date.parse(r.value.at) : null, ready: true })
    }
    if (again) {
      again = false
      poke()
    }
  }

  const poke = () => {
    if (company === null || gone || trail !== null) return
    // out of view nothing is drawn: the slow clock alone asks then (and only for a notification)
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
    if (Date.now() - lastAt < slowMs) return
    if (document.visibilityState === 'visible') poke()
    // out of view the read has one reader: the notification, when her switch is on
    else if (useNotify.getState().on) void ask()
  }

  return {
    poke,
    join(id: string): () => void {
      if (company !== id) {
        company = id
        gone = false
        first = true
        lastAt = 0
        said.clear()
        useNeeds.setState({ items: [], at: null, ready: false })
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
