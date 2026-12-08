import { create } from 'zustand'

// WHETHER THE SEARCH IS OPEN: one flag, so the bar's button and the `/` key open the one panel (Find.tsx). Not kept: a reload opens
// the game, not a search.

interface FindState {
  open: boolean
  show: () => void
  hide: () => void
}

export const useFind = create<FindState>((set) => ({
  open: false,
  show: () => set({ open: true }),
  hide: () => set({ open: false }),
}))
