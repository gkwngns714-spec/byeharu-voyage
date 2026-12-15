import { create } from 'zustand'
import type { LatLon } from '../../lib/geo'

// WHAT THE ONE SEND WAS ASKED (UX plan 2026-12-15, slice B3: "a fleet gets a route in exactly one place, the Send tray on the Map").
// A door never writes here itself: it calls `openSend` (src/live/openSend.ts), which puts the asking here and brings the Map up. The
// Map (useSendRoute.ts) takes it: the stops named stand in the tray as a draft she can undo, and Sail is still her press.

export interface SendAsk {
  /** Her fleet; null: the one in hand, else the first that can go. */
  readonly fleetId: string | null
  /** The cities the press named, port CODES in order; none: she taps them. */
  readonly stops: readonly string[]
  /** The point of open sea the press named: the last stop. */
  readonly at: LatLon | null
  /** Nothing is sold at the stops named (a delivery, goods fetched for a yard); every other stop sells all. */
  readonly keep: boolean
  /** Tells one asking from the next. */
  readonly n: number
}

interface RouteSheetState {
  readonly send: SendAsk | null
  readonly asked: number
  open: (ask: Omit<SendAsk, 'n'>) => void
  close: () => void
}

export const useRouteSheet = create<RouteSheetState>((set) => ({
  send: null,
  asked: 0,
  open: (ask) => set((s) => ({ send: { ...ask, n: s.asked + 1 }, asked: s.asked + 1 })),
  close: () => set({ send: null }),
}))
