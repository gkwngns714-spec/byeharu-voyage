import { CHART_WIDTH, project, type ViewBox } from '../../lib/geo'
import type { ChromeBox, FleetOnChart } from '../../chart'

// WHERE HER FLEETS' PLATES STAND ON THE GLASS (./FleetPlates.tsx draws them): over her point, stacked at a shared harbour, and
// the boxes they take, which the name plan keeps every harbour's name out of.

/** How far above her point the plate's foot stands, and the room one plate takes (CSS px), for the name plan's keep-out. */
export const LIFT = 26
export const PLATE_H = 50
const plateWidth = (name: string) => Math.max(104, Math.round(name.length * 8.2 + 58))

/** Her place on the glass, in CSS px, on whichever copy of the sheet is in view. */
export function glassAt(at: { lat: number; lon: number }, box: ViewBox, unitsPerPx: number) {
  const p = project(at)
  const mid = box.x + box.width / 2
  const k = Math.round((mid - p.x) / CHART_WIDTH)
  return { x: (p.x + k * CHART_WIDTH - box.x) / unitsPerPx, y: (p.y - box.y) / unitsPerPx }
}

/** Fleets lying at one harbour stack their plates upward, so none covers another. */
export function stackOf(fleets: readonly FleetOnChart[]): Map<string, number> {
  const seen = new Map<string, number>()
  const out = new Map<string, number>()
  for (const f of fleets) {
    const key = f.fleet.kind === 'docked' ? f.fleet.portCode : f.fleet.id
    const n = seen.get(key) ?? 0
    seen.set(key, n + 1)
    out.set(f.fleet.id, n)
  }
  return out
}

/** The boxes the plates stand in, for the name plan (`ChartCanvas`'s `keepOut`): no harbour's name is set under a plate. */
export function plateBoxes(fleets: readonly FleetOnChart[], box: ViewBox | null, unitsPerPx: number): ChromeBox[] {
  if (!box) return []
  const stack = stackOf(fleets)
  return fleets.map((f) => {
    const g = glassAt(f.at, box, unitsPerPx)
    const w = plateWidth(f.fleet.name)
    const foot = g.y - LIFT - (stack.get(f.fleet.id) ?? 0) * (PLATE_H + 4)
    return { x: g.x - w / 2, y: foot - PLATE_H, width: w, height: PLATE_H }
  })
}
