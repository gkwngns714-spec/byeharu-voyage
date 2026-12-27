// THE SEAS SHUT TO A FLEET, AS WATER SHE DOES NOT SAIL (0514): the grid with those cells closed, so the one search (./pathfind.ts)
// goes the long way round. Machinery: it knows cells and codes, not why a sea is shut (the server's `world.sea_conditions` says
// which). The grid is the world's own: no cell of it moves, so no strait (scripts/straits.mjs) and no stored course does either.

import type { SeaNav } from './grid.ts'

/** The zone raster the server serves (domain/seas zoneMap): cell values into `codes`. */
export interface ZoneGrid {
  readonly cols: number
  readonly rows: number
  readonly cells: Uint8Array
  readonly codes: ReadonlyArray<string | null>
}

/** `nav` with every cell of the `shut` zones closed, `open` pointing at the whole water; `nav` itself when nothing is shut. */
export function shutSeas(nav: SeaNav, zones: ZoneGrid | null, shut: readonly string[]): SeaNav {
  if (!zones || shut.length === 0 || zones.cols !== nav.cols || zones.rows !== nav.rows) return nav
  const closed = new Set(shut)
  const byValue = zones.codes.map((c) => c !== null && closed.has(c))
  if (!byValue.some(Boolean)) return nav
  const cells = new Uint8Array(nav.cells)
  for (let i = 0; i < cells.length; i++) if (byValue[zones.cells[i]]) cells[i] = 0
  return { ...nav, cells, open: nav, fine: 4 }
}

/** A closed square of the map (0570): its south-west corner, degrees. */
export interface ShutBox {
  readonly lat: number
  readonly lon: number
}

/**
 * `nav` with every cell that lies in one of these squares closed, AND THE ONE RING OF CELLS ROUND EACH, `open` pointing at the whole
 * water; `nav` itself when there are none.
 *
 * THE DOOR WALKS A COURSE BY POINTS (public.course_squares: every vertex and a sample along each segment, each asked its square by
 * `floor(lat / size)`); the search walks a line by its own points, finer, and counts a point on a cell's edge to the cell south of
 * it. So a line between two open cells may still graze the corner of a closed square between two of the search's points, or touch
 * its southern edge exactly, and the door's sample there would refuse the whole course. With the ring closed too, every line the
 * search passes stays a cell's width off the square: nothing the door samples lies in it. The price is a harbour within one cell of
 * a closed square's edge: her course from there is proposed on the whole water, as before this file knew of squares.
 * Machinery: it knows boxes, not who closed them (her chart says which, world.my_squares).
 */
export function shutSquares(nav: SeaNav, boxes: readonly ShutBox[], size: number): SeaNav {
  if (boxes.length === 0 || !(size > 0)) return nav
  const d = nav.cellDeg
  const e = 1e-9
  let cells: Uint8Array | null = null
  for (const b of boxes) {
    const r0 = Math.max(0, Math.floor((90 - (b.lat + size)) / d + e) - 1)
    const r1 = Math.min(nav.rows - 1, Math.ceil((90 - b.lat) / d - e))
    const c0 = Math.floor((b.lon + 180) / d + e) - 1
    const c1 = Math.ceil((b.lon + size + 180) / d - e)
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const i = r * nav.cols + (((c % nav.cols) + nav.cols) % nav.cols)
        if (nav.cells[i] === 0) continue
        if (!cells) cells = new Uint8Array(nav.cells)
        cells[i] = 0
      }
    }
  }
  return cells ? { ...nav, cells, open: nav.open ?? nav, fine: 4 } : nav
}
