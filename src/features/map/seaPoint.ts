import type { LatLon } from '../../lib/geo'
import type { SeaNav } from '../../lib/sea'
import { snapSeaPoint } from '../../domain/passage'
import { pointOpen, type MapSquares } from '../../chart'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// A POINT OF OPEN SEA TO SEND A FLEET TO (owner 2026-12-15: *"i want to send ship to any places on map. when i press an ocean two
// times? or with special method i want to be able to send a ship anywhere on the ocean with coordinates"*).
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// TWO DOORS, ONE RULE: the Map's double press on the water and the Send sheet's Sea point (latitude and longitude typed in) both
// ask `pickSeaPoint`, and both hand its water point to the one Send (`openSend({ at })` / SendBody): the SAIL TO <lat,lon> from a
// quay or an anchor, cmd.divert under way. Nothing here judges a passage; the server's dry run does (cmd.preview).
//
//   shut   the point's square is closed (the served squares, chart/squares.ts `pointOpen`: the one test on this side of
//          public.square_shut)
//   land   no sailable cell near it (the served raster's snap, domain/passage `snapSeaPoint`: the same snap the server's course
//          check allows)
//   water  the point, snapped to the nearest sailable cell, in an open square

export type SeaPick =
  | { readonly kind: 'water'; readonly at: LatLon }
  | { readonly kind: 'land'; readonly at: LatLon }
  | { readonly kind: 'shut'; readonly at: LatLon }

export function pickSeaPoint(nav: SeaNav | null, squares: MapSquares | null, at: LatLon): SeaPick {
  if (!pointOpen(squares, at)) return { kind: 'shut', at }
  const sea = nav ? snapSeaPoint(nav, at) : null
  if (!sea) return { kind: 'land', at }
  // the snap may step over a square's edge: the water she would sail to is judged, not the press
  if (!pointOpen(squares, sea)) return { kind: 'shut', at }
  return { kind: 'water', at: sea }
}

export type NorthSouth = 'N' | 'S'
export type EastWest = 'E' | 'W'

/** DEGREES AS TYPED, read into a point: a decimal number (a comma is read as the decimal point), its side chosen apart. Null when
 *  either is not a number, or is past 90 (latitude) or 180 (longitude). */
export function readCoords(lat: string, ns: NorthSouth, lon: string, ew: EastWest): LatLon | null {
  const num = (s: string): number | null => {
    const v = s.trim().replace(',', '.')
    return /^\d+(\.\d+)?$/.test(v) ? Number(v) : null
  }
  const a = num(lat)
  const o = num(lon)
  if (a === null || o === null || a > 90 || o > 180) return null
  return { lat: ns === 'N' ? a : -a, lon: ew === 'E' ? o : -o }
}
