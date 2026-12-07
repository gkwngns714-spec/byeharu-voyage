// THE ASSIGNED CARGO LINE's plain parts (CargoLine.tsx draws them): her run's good and harbours as served, and the line's height.

/** Where her run buys and sells: the good and the two harbours' CODES, as her worker row serves them. Null: no run, no good named. */
export interface RunLeg {
  good: string | null
  buy: string | null
  sell: string | null
}

/** Her run's good and harbours as her served action names them (world.workers): `sell` is a sale harbour only when the run sells (a
 *  bring-home's `sell` is her home shed, where nothing is sold). Null when she has no run. */
export function legOf(a: { good?: string; buy?: string; sell?: string; end?: string } | null | undefined): RunLeg | null {
  if (!a || (!a.good && !a.sell)) return null
  return { good: a.good ?? null, buy: a.buy ?? null, sell: a.end === 'store' ? null : (a.sell ?? null) }
}

/** The line's height: one row of cells (word over figure), whatever is in it. */
export const CARGO_LINE_HEIGHT = 'min-h-[3.25rem]'

