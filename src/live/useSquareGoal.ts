import { useEffect, useMemo } from 'react'
import { create } from 'zustand'
import type { MapSquare } from '../chart/squares'
import { squareGoalOf, squareGoalOrder, squareGoalVerdict, type SquareGoal } from '../domain/squares'
import { worldSquareOffer, type SquareOffer } from '../lib/rpc'
import { useMapSquares } from './useMapSquares'
import { useWorld } from './worldStore'

// THE NEXT SQUARE AS A GOAL (domain/squares): asked in ONE place and kept in ONE store. The quest line (app/questLine.ts) is its one
// reader.
//
// WHAT IS READ   Her chart is the world store's (world.my_squares, read as the game opens and after she opens a square): no read is
//                made for it here. The one thing the chart does not say is whether a ship she OWNS could sail to a square for sale
//                (0592): that is the square's offer (world.square_offer), the read its tray makes.
// WHEN IT IS ASKED (never on a clock, never on the world's beat): only while the line wants the goal (her quests done or only the
//                week's countdown left, and not hidden), and once per ANSWER THAT COULD DIFFER: her company, her chart (the squares
//                for sale and their price) and the best wave resistance her fleets hold. Most companies cost one read: the first
//                square asked is hers to use. At most SQUARE_GOAL_ASKS, one after the other. Her purse is not asked: the line
//                compares the store's coins with the price.

interface GoalState {
  /** What the kept answer was asked for; null before the first ask. */
  key: string | null
  asking: boolean
  goal: SquareGoal | null
}

const useGoal = create<GoalState>()(() => ({ key: null, asking: false, goal: null }))

async function ask(key: string, size: number, order: readonly MapSquare[]): Promise<void> {
  useGoal.setState({ key, asking: true, goal: null })
  const asked: { square: MapSquare; offer: SquareOffer | null }[] = []
  for (const square of order) {
    const r = await worldSquareOffer(square.id)
    if (useGoal.getState().key !== key) return
    const offer = r.ok ? r.value : null
    asked.push({ square, offer })
    if (squareGoalVerdict(offer) === 'yes') break
  }
  useGoal.setState({ asking: false, goal: squareGoalOf(size, asked) })
}

/** The goal while `wanted`; `pending` while its first answer for this chart is on its way. */
export function useSquareGoal(wanted: boolean): { goal: SquareGoal | null; pending: boolean } {
  const { squares } = useMapSquares()
  const company = useWorld((s) => (s.phase === 'ready' ? (s.player?.id ?? null) : null))
  const wave = useWorld((s) => s.fleets.reduce((best, f) => Math.max(best, f.wave ?? 0), 0))
  const order = useMemo(() => squareGoalOrder(squares), [squares])
  const size = squares?.size ?? 0
  const key = company !== null && order.length > 0 ? `${company}|${wave}|${squares?.price ?? ''}|${order.map((s) => s.id).join(',')}` : null
  const kept = useGoal()

  useEffect(() => {
    if (wanted && key !== null && useGoal.getState().key !== key) void ask(key, size, order)
  }, [wanted, key, size, order])

  if (!wanted || key === null) return { goal: null, pending: false }
  if (kept.key !== key || kept.asking) return { goal: null, pending: true }
  return { goal: kept.goal, pending: false }
}
