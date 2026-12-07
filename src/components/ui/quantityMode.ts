import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

// THE QUANTITY CONTROL'S MEMORY (owner row 406, Leg 0; docs/design/ux-convenience-2026-12-07/PLAN.md "Quantity control").
//
// The Stepper (Stepper.tsx) is the one quantity control. This is the one place its LAST CHOICE is kept: the chip she pressed (a
// quarter, a half, the most) or the count she set by hand, under the name its caller gave it (`remember`: "trade.buy"). A bill that
// opens again starts from that choice, sized to what may be taken NOW: "Half" is half of the new most, a count is that count, clamped.
// Kept across reloads (localStorage). A control with no name remembers nothing.

/** A chip, or a count set by hand. */
export type QuantityMode = 'quarter' | 'half' | 'most' | number

interface QuantityModeState {
  modes: Record<string, QuantityMode>
  set: (key: string, mode: QuantityMode) => void
}

export const useQuantityMode = create<QuantityModeState>()(
  persist(
    (set) => ({
      modes: {},
      set: (key, mode) => set((s) => (s.modes[key] === mode ? s : { modes: { ...s.modes, [key]: mode } })),
    }),
    {
      name: 'byeharu-voyage.quantity.v1',
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ modes: s.modes }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<QuantityModeState>
        const modes: Record<string, QuantityMode> = {}
        for (const [k, v] of Object.entries(p.modes && typeof p.modes === 'object' ? p.modes : {})) {
          if (v === 'quarter' || v === 'half' || v === 'most' || (typeof v === 'number' && Number.isFinite(v) && v >= 0)) modes[k] = v
        }
        return { ...current, modes }
      },
    },
  ),
)

/** THE COUNT A CHOICE MEANS between a floor and the most that may be taken: a chip is its share of the most (whole, never under the
 *  floor), a count is itself, clamped. The one sum the chips and every caller's first count read. */
export function quantityOf(mode: QuantityMode, floor: number, most: number): number {
  const top = Math.max(floor, most)
  const n = mode === 'most' ? top : mode === 'half' ? Math.floor(top / 2) : mode === 'quarter' ? Math.floor(top / 4) : Math.round(mode)
  return Math.max(floor, Math.min(top, n))
}

/** The count her last choice under `key` means now, or null when she has made none (the caller's own first count stands). */
export function useRememberedQuantity(key: string | null, floor: number, most: number): number | null {
  const mode = useQuantityMode((s) => (key === null ? undefined : s.modes[key]))
  return mode === undefined || most <= 0 ? null : quantityOf(mode, floor, most)
}
