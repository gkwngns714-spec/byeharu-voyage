// THE MAP IN SQUARES AS THE CHARTS READ THEM (owner row 413, 0570): the snapshot's squares through the one reader
// (src/chart/squares.ts), and the box every chart of this screen is locked to. Null while the server's switch is dark.
import { useMemo } from 'react'
import type { GeoBounds } from '../lib/geo'
import { readMapSquares, squaresLimit, type MapSquares } from '../chart/squares'
import { useWorld } from './worldStore'

export function useMapSquares(): { squares: MapSquares | null; limit: GeoBounds | null } {
  const raw = useWorld((s) => s.snapshot?.map_squares ?? null)
  return useMemo(() => {
    const squares = readMapSquares(raw)
    return { squares, limit: squaresLimit(squares) }
  }, [raw])
}
