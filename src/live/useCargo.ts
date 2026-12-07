// ═══════════════════════════════════════════════════════════════════════════════════════════════
// EVERYTHING SHE HOLDS AND WHAT IT IS WORTH (0562; owner row 406, Leg 2 "Cargo"): asked, not worked out.
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// `world.cargo()` is ONE read: her purse, each fleet's hold, each city's Storage, her ships' worth and Worth. No screen adds a
// line's value or a total: the Cargo tab and the good panel draw what it serves.
//
// NOT ON THE BEAT (the read's own promise, docs/dev-log/2026-12-07-ux-cargo.md: "asked when the Cargo tab opens; no read on the beat
// calls it"). It is asked when a face that draws it mounts, and again only when what it reads has changed: an act of hers through
// the good panel (`cargoMoved`), or the world's own fleets reading differently (a fleet arrived, sailed, loaded or landed cargo).
// The world's beat alone, with nothing changed, asks nothing.

import { create } from 'zustand'
import { worldCargo } from '../lib/rpc'
import type { CargoRead, FleetView } from '../lib/rpc'
import { useServedRead, type ServedRead } from './useServedRead'
import { useWorld } from './worldStore'

/** Her acts on cargo that the world's fleets do not show (a Storage sale): each one re-asks the read. */
const useCargoActs = create<{ n: number }>(() => ({ n: 0 }))

/** She moved, stored, took or sold something: the read is asked again. */
export function cargoMoved(): void {
  useCargoActs.setState((s) => ({ n: s.n + 1 }))
}

/** What the read depends on in the world's fleets, as one number: where each lies and what each carries. */
function fleetsMark(fleets: readonly FleetView[]): number {
  let h = 0
  const add = (s: string) => {
    for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0
  }
  for (const f of fleets) {
    add(`${f.id}|${f.status}|${f.port ?? ''}|${f.free_hold}|`)
    for (const s of f.ships) add(`${s.cargo_tuns}|`)
  }
  return h
}

export function useCargo(on = true): ServedRead<CargoRead> {
  const mark = useWorld((s) => fleetsMark(s.fleets))
  const acts = useCargoActs((s) => s.n)
  return useServedRead<CargoRead>(on ? 'cargo' : null, () => worldCargo(), { name: 'worldCargo', keep: true, trigger: mark * 64 + acts })
}
