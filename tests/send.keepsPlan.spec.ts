// PURE UNIT SPEC (the play-test of 2026-12-28): what she planned in Send is never dropped without a word; a shut leg names the
// closed square; the course author keeps out of the squares closed to her; a square's ports are told apart by the water to them.
import { test, expect } from '@playwright/test'
import { KEEP_ALL, quayChose, quayMoved, SELL_ALL, type StopChoice } from '../src/domain/route'
import { proposeCourse } from '../src/domain/passage'
import { squareWays } from '../src/domain/squares'
import { findPath, shutSquares, type SeaNav } from '../src/lib/sea'
import { t } from '../src/lib/i18n'
import type { RouteLeg } from '../src/lib/rpc'
import { shutSentence, shutWord } from '../src/live/route/routeWords'

const HERE = 0
const raisins: StopChoice = { buy: { raisins: 89 }, keep: 'all' }

test('she left the quay with a buy chosen there: it is held, not dropped; nothing chosen, nothing held', () => {
  const sells: StopChoice = { buy: {}, keep: [] }
  const later = { 7: SELL_ALL }
  // a buy at the quay she left is held with the city's code, and her later stops keep what she chose
  expect(quayMoved('TEN', null, null, { [HERE]: raisins, ...later }, null, HERE)).toEqual({ choices: later, left: { code: 'TEN', choice: raisins } })
  // a sale too
  expect(quayMoved('TEN', null, null, { [HERE]: sells }, null, HERE).left).toEqual({ code: 'TEN', choice: sells })
  // nothing chosen at the quay (or only "keep all", or a buy of nought): nothing was lost, nothing is held
  expect(quayMoved('TEN', null, null, later, null, HERE)).toEqual({ choices: later, left: null })
  expect(quayMoved('TEN', null, null, { [HERE]: KEEP_ALL }, null, HERE).left).toBeNull()
  expect(quayChose({ buy: { raisins: 0 }, keep: 'all' })).toBe(false)
  // she has not moved: the very same objects
  const same = { [HERE]: raisins }
  expect(quayMoved('TEN', 'TEN', null, same, null, HERE).choices).toBe(same)
})

test('she is back where she lay: her choice stands again; she lands elsewhere: it stays held', () => {
  const held = { code: 'TEN', choice: raisins }
  expect(quayMoved(null, 'TEN', null, {}, held, HERE)).toEqual({ choices: { [HERE]: raisins }, left: null })
  expect(quayMoved(null, 'LPA', null, {}, held, HERE)).toEqual({ choices: {}, left: held })
  // and a choice made at the quay she then leaves never follows her to the next quay
  expect(quayMoved('TEN', 'LPA', null, { [HERE]: raisins }, null, HERE)).toEqual({ choices: {}, left: held })
})

test('she made her first stop while the tray stood open: what she chose at it is what she does where she lies', () => {
  const hats: StopChoice = { buy: { felt_hats: 150 }, keep: ['wool'] }
  const first = { id: 4, code: 'ANR', via: false, keep: false }
  expect(quayMoved(null, 'ANR', first, { 4: hats, 5: SELL_ALL }, null, HERE)).toEqual({ choices: { [HERE]: hats, 5: SELL_ALL }, left: null })
  // a stop she tapped and chose nothing at sells all she carries, as it would have; a call on the way, or a stop handed in to keep, sells nothing
  expect(quayMoved(null, 'ANR', first, {}, null, HERE).choices).toEqual({ [HERE]: SELL_ALL })
  expect(quayMoved(null, 'ANR', { ...first, via: true }, {}, null, HERE).choices).toEqual({ [HERE]: KEEP_ALL })
  expect(quayMoved(null, 'ANR', { ...first, keep: true }, {}, null, HERE).choices).toEqual({ [HERE]: KEEP_ALL })
  // she landed somewhere that is not her first stop: nothing is carried
  expect(quayMoved(null, 'BRU', first, { 4: hats }, null, HERE).choices).toEqual({ 4: hats })
})

// ── a shut leg says why ──
const leg = (shut: RouteLeg['shut']): RouteLeg => ({ from: 'SET', to: 'LPA', nm: 700, days: 3, supplies: null, shut, via: null })
const square = (id: string, name: string) => ({
  code: 'E_SEA_CLOSED',
  sentence: `${name} is closed for now`,
  figures: { zone: id, zone_name: name, needs_title: 0, needs_wave: 0, title: null, wave: null, short_title: false, short_wave: false, square: id, closed_for_now: true },
})

test('a leg shut by a closed square names the square, and whether her course only crosses it', () => {
  const sahara = leg(square('N15W015', 'The Sahara coast') as never)
  expect(shutWord(t, sahara)).toBe('Shut')
  expect(shutSentence(t, sahara, 'N15W030')).toBe('Crosses The Sahara coast, not open')
  expect(shutSentence(t, sahara)).toBe('Crosses The Sahara coast, not open')
  // the door's own name for a square on the way of a company that holds one gives way to the chart's name for that square
  const onWay = leg({ ...square('N15W015', 'A map square on the way to Las Palmas'), sentence: 'x' } as never)
  expect(shutSentence(t, onWay, 'N15W030', (id) => (id === 'N15W015' ? 'The Sahara coast' : null))).toBe('Crosses The Sahara coast, not open')
  // the harbour itself lies in the closed square
  expect(shutSentence(t, leg(square('N15W030', 'The Canaries and Senegal') as never), 'N15W030')).toBe('The Canaries and Senegal is not open')
  // a leg shut for its length has its word and no sentence; an open leg has neither
  expect(shutSentence(t, leg({ code: 'E_LEG_TOO_FAR', sentence: 'too far' }))).toBeNull()
  expect(shutSentence(t, leg(null))).toBeNull()
  // a sea closed by her level or hull is said in the sea wall's one wording
  const wall = leg({ code: 'E_SEA_CLOSED', sentence: 'x', figures: { zone: 'NOR-MID', zone_name: 'The Western Ocean', needs_title: 0, needs_wave: 30, title: 1, wave: 12, short_title: false, short_wave: true } } as never)
  expect(shutSentence(t, wall)!.replace(/[\u00a0\u202f]/g, ' ')).toContain('The Western Ocean closed · Wave resistance 12 / 30')
})

// ── the course author and the closed squares: 1 degree cells, all water but a wall of land at column 0 ──
const cols = 360
const rows = 180
function sea(): SeaNav {
  const cells = new Uint8Array(cols * rows).fill(1)
  for (let r = 0; r < rows; r++) cells[r * cols] = 0
  return { cols, rows, cellDeg: 1, cells }
}
const inBox = (b: { lat: number; lon: number }, size: number, lat: number, lon: number) => lat >= b.lat && lat < b.lat + size && lon >= b.lon && lon < b.lon + size
/** Does any point of the course lie in the box, walked far finer than the door walks it. */
const crosses = (path: readonly (readonly [number, number])[], b: { lat: number; lon: number }, size: number) => {
  for (let i = 0; i + 1 < path.length; i++)
    for (let k = 0; k <= 400; k++) {
      if (inBox(b, size, path[i][0] + ((path[i + 1][0] - path[i][0]) * k) / 400, path[i][1] + ((path[i + 1][1] - path[i][1]) * k) / 400)) return true
    }
  return false
}

test('no square closed: the very same grid; a closed square is gone round, and the world grid is untouched', () => {
  const nav = sea()
  expect(shutSquares(nav, [], 15)).toBe(nav)
  const before = nav.cells.slice()
  const box = { lat: 15, lon: -15 }
  const from = { lat: 22.5, lon: -20.5 }
  const to = { lat: 22.5, lon: 5.5 }
  expect(crosses(proposeCourse(nav, from, to)!, box, 15)).toBe(true)
  const hers = shutSquares(nav, [box], 15)
  const round = proposeCourse(hers, from, to)!
  expect(crosses(round, box, 15)).toBe(false)
  expect(findPath(nav, from, to)!.nm).toBeLessThan(findPath(hers, from, to)!.nm)
  expect(nav.cells).toEqual(before)
  // the square's cells are closed, 15 by 15 of them, and the one ring round them (17 by 17 in all); the cells past the ring are water
  expect(before.reduce((n, c) => n + c, 0) - hers.cells.reduce((n, c) => n + c, 0)).toBe(289)
  for (const [lat, lon] of [[30.5, -10.5], [14.5, -10.5], [20.5, -15.5], [20.5, 0.5]]) expect(hers.cells[Math.floor(90 - lat) * cols + Math.floor(lon + 180)]).toBe(0)
  for (const [lat, lon] of [[31.5, -10.5], [13.5, -10.5], [20.5, -16.5], [20.5, 1.5]]) expect(hers.cells[Math.floor(90 - lat) * cols + Math.floor(lon + 180)]).toBe(1)
})

test('a square not on the grid lines closes every cell it touches; the last column wraps', () => {
  const nav = sea()
  const hers = shutSquares(nav, [{ lat: 10.5, lon: 20.5 }], 2)
  // 2 degrees a side laid half a cell off: three cells each way hold a part of it, five with the ring
  expect(nav.cells.reduce((n, c) => n + c, 0) - hers.cells.reduce((n, c) => n + c, 0)).toBe(25)
  const edge = shutSquares(nav, [{ lat: 0, lon: 165 }], 15)
  expect(edge.cells[80 * cols + 359]).toBe(0)
  expect(edge.cells[80 * cols + 344]).toBe(0)
  expect(edge.cells[80 * cols + 343]).toBe(1)
  expect(edge.cells[80 * cols + 1]).toBe(1)
})

test('bound into a closed square, or with no way round, she proposes the whole water (the door then names the square)', () => {
  const nav = sea()
  const box = { lat: 15, lon: -15 }
  const hers = shutSquares(nav, [box], 15)
  expect(proposeCourse(hers, { lat: 22.5, lon: -20.5 }, { lat: 22.5, lon: -5.5 })).toEqual(proposeCourse(nav, { lat: 22.5, lon: -20.5 }, { lat: 22.5, lon: -5.5 }))
  // a wall of closed squares from pole to pole
  const wall = shutSquares(nav, Array.from({ length: 12 }, (_, i) => ({ lat: -90 + i * 15, lon: -15 })), 15)
  expect(proposeCourse(wall, { lat: 22.5, lon: -20.5 }, { lat: 22.5, lon: 5.5 })).toEqual(proposeCourse(nav, { lat: 22.5, lon: -20.5 }, { lat: 22.5, lon: 5.5 }))
})

test('a square\'s ports are told apart by the water to them: behind another closed square, no way', () => {
  const nav = sea()
  // her ship lies west of a wall of closed squares; the square asked about (lon 0 to 15) is not among the closed ones handed in
  const wall = Array.from({ length: 12 }, (_, i) => ({ lat: -90 + i * 15, lon: -15 }))
  const eye = { lat: 22.5, lon: -20.5 }
  const ports = [{ code: 'NEAR', lat: 22.5, lon: -18.5 }, { code: 'FAR', lat: 22.5, lon: 5.5 }]
  expect(squareWays(nav, wall, 15, eye, ports)).toEqual({ NEAR: true, FAR: false })
  // with a gap in the wall there is water to both
  expect(squareWays(nav, wall.filter((b) => b.lat !== 30), 15, eye, ports)).toEqual({ NEAR: true, FAR: true })
  expect(squareWays(nav, [], 15, eye, ports)).toEqual({ NEAR: true, FAR: true })
})
