// THE MAP IN SQUARES AS THE CHARTS READ THEM (owner row 413, 0570): the served squares through the one reader
// (src/chart/squares.ts), and the box every chart of this screen is locked to. Null while the server's switch is dark.
// 0587: a company reads HER chart (world.my_squares, kept in the world store: read when the game opens and after she opens a
// square); a visitor with no company, or a server before 0587, reads the world's (the snapshot's).
import { useMemo } from 'react'
import type { GeoBounds } from '../lib/geo'
import { readMapSquares, squaresLimit, type MapSquares } from '../chart'
import { useWorld } from './worldStore'

export function useMapSquares(): { squares: MapSquares | null; limit: GeoBounds | null } {
  const raw = useWorld((s) => s.mySquares ?? s.snapshot?.map_squares ?? null)
  return useMemo(() => {
    const squares = readMapSquares(raw)
    return { squares, limit: squaresLimit(squares) }
  }, [raw])
}
