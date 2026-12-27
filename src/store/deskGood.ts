// WHICH CITY AND WHICH GOOD THE COMMAND DESK IS READING (docs/COMMAND_DESK.md §6; owner row 218, 2026-10-26).
//
// The Buy and Sell faces (features/command/buysell) read ONE city — pressed on the mini map, else where she lies,
// else her next port — and, on it, ONE good pressed (its prices, its chart, who bought what). Both faces read the
// same pair, so turning from Buy to Sell keeps the city in hand.
//
// A store, not a prop chain, because it has two writers: the desk (a city or a good pressed) and the map's city
// panel (a good's price tray hands the city and the good over: "Open in Command", live/PriceTray.tsx). The desk has one
// face since 2026-11-16, so a hand-over needs no turn: the caller navigates to the desk and the Trade face reads this.
// Session storage: what you were looking at survives a reload and dies with the tab.

import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

export interface DeskGoodState {
  /** The good's CODE pressed on the city's list, or null. */
  code: string | null
  /** The port CODE the desk reads, or null for "where she lies, else her next port". */
  focus: string | null
  /** The side the desk's panel opens on for a good handed over (X1: a Sell pressed on the HQ Market opens the desk on Sell). */
  side: 'buy' | 'sell'
  /** Trade's third face, Jobs, is the one open (the city's ship jobs: features/command/buysell/JobsFace.tsx). Not kept over a reload. */
  jobs: boolean
  /** A city or a good was handed over from another screen and Trade has not opened on it yet (Trade takes it once, and clears it). Not
   *  kept over a reload: Trade then opens as it always does, at the city she lies in. */
  asked: boolean
  /** From outside the desk: read this good at this city (on Buy unless a side is named). */
  open: (code: string, focus?: string | null, side?: 'buy' | 'sell') => void
  /** A good pressed (null: none). */
  pick: (code: string | null) => void
  /** From outside the desk: read this city. The good pressed belongs to the city it was pressed at, so it is let go. */
  setFocus: (port: string | null) => void
  /** From outside the desk: Trade opens on its Jobs face, at the city it reads (where the fleet in hand lies, else her next port). */
  seeJobs: () => void
  close: () => void
}

export const useDeskGood = create<DeskGoodState>()(
  persist(
    (set) => ({
      code: null,
      focus: null,
      side: 'buy',
      jobs: false,
      asked: false,
      open: (code, focus = null, side = 'buy') => set({ code, focus, side, jobs: false, asked: true }),
      pick: (code) => set({ code }),
      setFocus: (focus) => set((s) => (s.focus === focus ? { asked: true } : { focus, code: null, asked: true })),
      seeJobs: () => set({ jobs: true, code: null, asked: true }),
      close: () => set({ code: null, focus: null }),
    }),
    {
      name: 'byeharu-voyage.desk-good.v1',
      storage: createJSONStorage(() => sessionStorage),
      partialize: (s) => ({ code: s.code, focus: s.focus }),
    },
  ),
)
