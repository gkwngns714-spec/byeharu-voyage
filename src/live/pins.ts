import { useEffect } from 'react'
import { create } from 'zustand'
import { cmdPinGood, worldPins, type Refusal } from '../lib/rpc'

// HER PINNED GOODS (0563; owner row 406, the convenience plan's Leg 3): the ONE holder of `world.pins()` and the one door to
// `cmd.pin_good`. A pinned good stands first on Trade and colours the Map (its Prices layer); her fleets note its price wherever they
// call. The server keeps the list and the cap and judges every pin: nothing is counted here.
//
// `on` is the server's switch (`seen_prices_enabled`): null until the first answer, false while dark. Dark, no screen draws a Prices
// press or a pin (the read says `{on: false}`), and nothing here asks again.

export interface PinnedGood {
  readonly id: string
  readonly code: string
  readonly name: string
}

interface PinsState {
  /** null: not answered yet. false: dark. */
  readonly on: boolean | null
  /** Her pins, the newest first, as served. */
  readonly goods: readonly PinnedGood[]
  /** The good (its code) the Map's Prices layer colours by: the one she chose, else her newest pin. */
  readonly mapGood: string | null
  load: () => Promise<void>
  /** Pin or unpin; the server's refusal (the cap) is handed back to be said where it was pressed. */
  set: (goodId: string, on: boolean) => Promise<Refusal | null>
  chooseMapGood: (code: string) => void
}

let asked = false

export const usePinsStore = create<PinsState>((set, get) => ({
  on: null,
  goods: [],
  mapGood: null,
  load: async () => {
    const r = await worldPins()
    if (!r.ok) return
    const v = r.value
    if (!v.on) return set({ on: false, goods: [] })
    set({ on: true, goods: v.company ? v.goods.map((g) => ({ id: g.good_id, code: g.code, name: g.name })) : [] })
  },
  set: async (goodId, on) => {
    const r = await cmdPinGood(goodId, on)
    if (!r.ok) return r.refusal
    await get().load()
    return null
  },
  chooseMapGood: (code) => set({ mapGood: code }),
}))

/** Her pins, read once a session (and again after each pin). */
export function usePins(): { on: boolean; goods: readonly PinnedGood[] } {
  const on = usePinsStore((s) => s.on)
  const goods = usePinsStore((s) => s.goods)
  useEffect(() => {
    if (asked) return
    asked = true
    void usePinsStore.getState().load()
  }, [])
  return { on: on === true, goods }
}

/** PRICES ARE NOT KNOWN TO BE DARK: lit, or not answered yet. For a line that must hold its place from the first frame (where a good
 *  sells, live/prices/PricesCell.tsx): it stands while the switch is still being read, and goes only if the answer is dark. */
export function usePricesMayBeLit(): boolean {
  usePins()
  return usePinsStore((s) => s.on) !== false
}

/** The good the Map's Prices layer colours by: her choice while it is still pinned, else her newest pin; null with none. */
export function useMapPin(): PinnedGood | null {
  const { goods } = usePins()
  const chosen = usePinsStore((s) => s.mapGood)
  return goods.find((g) => g.code === chosen) ?? goods[0] ?? null
}
