import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { worldFirstCargo, type FirstCargo } from '../lib/rpc'
import { SESSION_MS } from '../store/resourceCache'
import { useServedRead } from './useServedRead'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// HER FIRST CARGO (0569; the gameplay plan of 2026-12-07, "First cargo, not a quest")
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// Lit (`first_cargo_enabled`), a company founded at the sign-up door starts with one good of her founding city in her hold, bought for
// her there at its price (public.first_cargo_load). The server says which, and the city it sells at (`world.first_cargo`); Trade opens ONCE
// on that sale, the same city the quest line names (world.quests, 0581: one answer, never a second pick), so her first profit is a
// press or two away. No words: the hold, the bill and its figures say it (owner row 311: no guide text yet).
//
// ONCE: a device remembers each first cargo it has opened on (by its fleet and the instant it was bought), so Trade is handed it on the
// first visit only, and never again after she has looked elsewhere.

interface Opened {
  done: Record<string, true>
  mark: (key: string) => void
}

const useOpened = create<Opened>()(
  persist(
    (set) => ({
      done: {},
      mark: (key) => set((s) => (s.done[key] ? s : { done: { ...s.done, [key]: true } })),
    }),
    {
      name: 'byeharu-voyage.first-cargo.v1',
      storage: createJSONStorage(() => {
        try {
          return localStorage
        } catch {
          return sessionStorage
        }
      }),
    },
  ),
)

/** The first cargo Trade should open on for this fleet, ONCE: `{key, good, sellAt}` while it is lit, bought for this fleet and not yet opened on
 *  this device; else null. `fleetId` null: not asked. `opened(key)` records it. Asked once a session (no beat). */
export function useFirstCargo(fleetId: string | null): { want: { key: string; good: string; sellAt: string | null } | null; opened: (key: string) => void } {
  const { view } = useServedRead<FirstCargo>(fleetId, () => worldFirstCargo(), { name: 'worldFirstCargo', trigger: 0, freshMs: SESSION_MS })
  const done = useOpened((s) => s.done)
  const mark = useOpened((s) => s.mark)
  const key = view && view.on && view.good && fleetId !== null && view.fleet === fleetId ? `${view.fleet}:${view.at ?? ''}` : null
  const want = key && view && view.on && view.good && !done[key] ? { key, good: view.good, sellAt: view.sell_at ?? null } : null
  return { want, opened: mark }
}
