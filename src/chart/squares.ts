// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE MAP IN SQUARES (owner row 413, 2026-12-11: "make the map into sections by rectangle or square, only open part
// at start"; server 0570). The ONE reading of the served squares on this side of the wire.
//
// The server owns the list (public.map_squares) and serves it in world.snapshot().map_squares while its switch is lit;
// for a company it serves HER chart in the same shape (0589, world.my_squares: the world's open squares and the ones she
// opened, her next price, and which closed squares are for sale), and src/live/useMapSquares.ts hands that one in instead;
// dark it serves null and every function here answers "no squares": the chart is the whole world, as before. Nothing
// here decides which square is open: it reads `open`. A port, a ship or a name in a closed square is not on the chart,
// and the view is locked to the open squares' box with half a square of margin, so the locked squares at the edge are
// seen (decided by default: a strict lock would never show a lock).
// ═══════════════════════════════════════════════════════════════════════════════════════════════

import type { GeoBounds, LatLon } from '../lib/geo'
import type { ChartModel } from './chartModel'

export interface MapSquare {
  readonly id: string
  readonly name: string
  /** The south-west corner, degrees. */
  readonly lat: number
  readonly lon: number
  readonly open: boolean
  /** 0589: closed, and it touches her map: her company may open it for `MapSquares.price` (the server's word, world.my_squares). */
  readonly forSale: boolean
  /** 0589: how many harbours lie in a square that is for sale; null for any other square. */
  readonly harbours: number | null
  /** 0589: what a square for sale would be to her (the server's word, public.squares_use): 'ports' (it holds a harbour her ships can
   *  enter) or 'step' (it holds none and leads to a square that does); null for any other square. */
  readonly use: 'ports' | 'step' | null
}

export interface MapSquares {
  /** The side of a square, degrees (15). */
  readonly size: number
  readonly squares: readonly MapSquare[]
  /** 0589: what her company's next square costs, in coins; null for the world's squares (no company) and before 0589. */
  readonly price: number | null
  /** By corner, `${lat},${lon}`. */
  readonly byCorner: ReadonlyMap<string, MapSquare>
}

/** How far past the open squares the chart may look, as a share of a square. */
export const SQUARES_MARGIN = 0.5

/** The served squares, or null for anything that is not exactly their shape (dark, or a world before 0570). */
export function readMapSquares(raw: unknown): MapSquares | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as { size?: unknown; squares?: unknown; price?: unknown }
  if (typeof r.size !== 'number' || !(r.size > 0) || !Array.isArray(r.squares)) return null
  const squares: MapSquare[] = []
  for (const s of r.squares as unknown[]) {
    if (!s || typeof s !== 'object') return null
    const q = s as Record<string, unknown>
    if (typeof q.id !== 'string' || typeof q.name !== 'string' || typeof q.lat !== 'number' || typeof q.lon !== 'number' || typeof q.open !== 'boolean') return null
    squares.push({
      id: q.id, name: q.name, lat: q.lat, lon: q.lon, open: q.open,
      forSale: !q.open && q.for_sale === true,
      harbours: typeof q.harbours === 'number' ? q.harbours : null,
      use: !q.open && q.for_sale === true && (q.use === 'ports' || q.use === 'step') ? q.use : null,
    })
  }
  if (squares.length === 0) return null
  return { size: r.size, squares, price: typeof r.price === 'number' ? r.price : null, byCorner: new Map(squares.map((s) => [`${s.lat},${s.lon}`, s])) }
}

/** The square a point lies in: the server's own arithmetic (public.square_of: half-open corners, the pole in the top row,
 *  a longitude wrapped). */
export function squareAt(sq: MapSquares, at: LatLon): MapSquare | null {
  const n = sq.size
  const lat = Math.min(90 - n, Math.max(-90, Math.floor(at.lat / n) * n))
  const lon = Math.floor((((at.lon + 180) % 360) + 360) % 360 / n) * n - 180
  return sq.byCorner.get(`${lat},${lon}`) ?? null
}

/** THE ONE TEST on this side: a point is on the chart when there are no squares, or its square is open. */
export function pointOpen(sq: MapSquares | null, at: LatLon): boolean {
  if (!sq) return true
  return squareAt(sq, at)?.open ?? false
}

/** The box the chart is locked to: the open squares' box and its margin; null when there are no squares (or none open). */
export function squaresLimit(sq: MapSquares | null): GeoBounds | null {
  if (!sq) return null
  const open = sq.squares.filter((s) => s.open)
  if (open.length === 0) return null
  const m = sq.size * SQUARES_MARGIN
  return {
    minLon: Math.max(-180, Math.min(...open.map((s) => s.lon)) - m),
    maxLon: Math.min(180, Math.max(...open.map((s) => s.lon + sq.size)) + m),
    minLat: Math.max(-90, Math.min(...open.map((s) => s.lat)) - m),
    maxLat: Math.min(90, Math.max(...open.map((s) => s.lat + sq.size)) + m),
  }
}

/** The closed squares that touch a box (the ones the layer draws). */
export function closedSquaresIn(sq: MapSquares | null, box: GeoBounds): MapSquare[] {
  if (!sq) return []
  return sq.squares.filter(
    (s) => !s.open && s.lon < box.maxLon && s.lon + sq.size > box.minLon && s.lat < box.maxLat && s.lat + sq.size > box.minLat,
  )
}

/** Only the places in open squares (ports, sea names: anything with a place). */
export function inOpenSquares<P extends LatLon>(items: readonly P[], sq: MapSquares | null): readonly P[] {
  if (!sq) return items
  return items.filter((p) => pointOpen(sq, p))
}

/** The model with no fleet or merchant in a closed square. */
export function squaresModel(model: ChartModel, sq: MapSquares | null): ChartModel {
  if (!sq) return model
  return {
    ...model,
    fleets: model.fleets.filter((f) => pointOpen(sq, f.at)),
    traffic: model.traffic.filter((f) => pointOpen(sq, f.at)),
  }
}
