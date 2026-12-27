import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { LOCAL_AUTH_UID, openLocalDb, type LocalDb } from '../src/lib/db/localDb'
import { loadChain } from '../src/lib/db/chainSource.node.mjs'
import { builtWorldImage } from './builtWorld.fixture'
import { readMapSquares, squareAt } from '../src/chart/squares'
import { proposeCourse } from '../src/domain/passage'
import { squareWays } from '../src/domain/squares'
import { coastLand, coastMaskFrom, navFromServed, shutSquares, type CoastMaskPayload, type SeaNav } from '../src/lib/sea'
import { t } from '../src/lib/i18n'
import { clearBackend, createLocalBackend, expectOk, setBackend, worldFleets, worldMySquares, worldRouteLegs, worldSeaRaster, worldSnapshot } from '../src/lib/rpc'
import { shutSentence } from '../src/live/route/routeWords'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// A SQUARE SHE PAID FOR IS SAILED TO ROUND THE CLOSED ONES (the play-test of 2026-12-28)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// SHE PAID 50,000 FOR THE CANARIES' SQUARE AND TWO OF ITS THREE HARBOURS READ "Shut": the straight course from Setubal to Las Palmas
// and to Saint-Louis clips the corner of the Sahara coast's square, which is closed, and the door refuses a course by the squares its
// points lie in (public.course_squares). Going by way of Tenerife worked, and nothing said so. Now her course is proposed on the water
// with the squares closed to her shut (src/lib/sea/shut.ts `shutSquares`, through src/live/useFleetNav.ts), as it already was for the
// seas shut to her, and a leg that still cannot sail names the square.
//
// THIS HOLDS, on the build's own world with the squares lit and the Canaries' square opened for the company the local world founds:
//   R1  the server's leg judge (world.route_legs) refuses the straight course from Setubal to Las Palmas by the Sahara coast's square,
//       and the tray's sentence for it is "Crosses The Sahara coast, not open"; the course proposed on HER water is open, to all three
//       harbours of the square she paid for, and not a tenth longer than the straight one.
//   R2  every course the browser proposes on her water between a harbour of hers and every other harbour open to her is one the door
//       finds no closed square on (public.square_refusal of public.course_squares: the door's own two steps).
//   R3  the sheet of a closed square tells its ports apart by the water to them: all three of the Canaries' are within reach of a new
//       company; the harbours of the Gulf of Guinea, behind two closed squares, are not.
// PURE SPEC: no page; the world is the build's image in Node.

let db: LocalDb
let me: string

test.beforeAll(async () => {
  test.setTimeout(360_000)
  db = await openLocalDb({ loadChain, loadImage: builtWorldImage, dataDir: 'memory://', log: () => {} })
  setBackend(createLocalBackend(db))
  await db.pg.exec(`update public.world_config set value = 'true'::jsonb where key in ('map_squares_on', 'sea_courses_enabled')`)
  me = (await db.pg.query<{ id: string }>(`select p.id from public.players p where p.auth_uid = $1`, [LOCAL_AUTH_UID])).rows[0].id
})
test.afterAll(async () => {
  clearBackend()
  await db?.close()
})

async function world() {
  const snap = expectOk(await worldSnapshot())
  const raster = navFromServed(expectOk(await worldSeaRaster()))
  const mask = coastMaskFrom(JSON.parse(readFileSync(path.resolve('public', 'coast', 'mask.json'), 'utf8')) as CoastMaskPayload)
  const nav: SeaNav = { ...raster, coast: coastLand(mask, raster) }
  const squares = readMapSquares(expectOk(await worldMySquares()))!
  const port = (code: string) => snap.ports.find((p) => p.code === code)!
  const road = (code: string) => ({ lat: port(code).roadstead.lat, lon: port(code).roadstead.lon })
  return { snap, nav, squares, port, road }
}
const closedOf = (squares: NonNullable<ReturnType<typeof readMapSquares>>, but: string | null = null) => squares.squares.filter((s) => !s.open && s.id !== but)

test('R3: before she pays, the Canaries\' three ports are within reach and the Gulf of Guinea\'s are behind other closed squares', async () => {
  test.setTimeout(300_000)
  const { snap, nav, squares, road } = await world()
  expect(squares.squares.find((s) => s.id === 'N15W030')!.open, 'the Canaries\' square is open to a new company: this proves nothing').toBe(false)
  const harboursOf = (id: string) => snap.ports.filter((p) => p.kind === 'HARBOUR' && squareAt(squares, p)?.id === id).map((p) => ({ code: p.code, ...road(p.code) }))
  const canaries = harboursOf('N15W030')
  expect(canaries.map((p) => p.code).sort()).toEqual(['LPA', 'SAI', 'TEN'])
  // the chart's count of a square's harbours is the server's (the sheet names them only then)
  const served = (await db.pg.query<{ n: number }>(`select count(*)::int as n from public.ports p where p.kind = 'HARBOUR' and public.harbour_square(p.id) = 'N15W030'`)).rows[0].n
  expect(canaries.length).toBe(served)
  expect(squareWays(nav, closedOf(squares, 'N15W030'), squares.size, road('LIS'), canaries)).toEqual({ LPA: true, SAI: true, TEN: true })
  const guinea = harboursOf('N00W015')
  expect(guinea.length).toBeGreaterThan(0)
  expect(Object.values(squareWays(nav, closedOf(squares, 'N00W015'), squares.size, road('LIS'), guinea))).toEqual(guinea.map(() => false))
})

test('R1 and R2: with the Canaries\' square hers, every harbour of it is sailed to round the Sahara coast, and no course on her water crosses a closed square', async () => {
  test.setTimeout(900_000)
  await db.pg.query(`insert into public.company_squares (player_id, square_id, price) values ($1, 'N15W030', 50000)`, [me])
  const { snap, nav, squares, road } = await world()
  expect(squares.squares.find((s) => s.id === 'N15W030')!.open).toBe(true)
  expect(squares.squares.find((s) => s.id === 'N15W015')!.open).toBe(false)
  const hers = shutSquares(nav, closedOf(squares), squares.size)
  expect(hers).not.toBe(nav)
  const fleet = expectOk(await worldFleets())[0]

  // R1: the straight course is refused by the Sahara coast's square, and says so; hers is open
  const straight = proposeCourse(nav, road('SET'), road('LPA'))!
  const judged = expectOk(await worldRouteLegs(fleet.id, [{ from: 'SET', to: 'LPA', course: straight }]))!.legs[0]
  expect(judged.shut?.code).toBe('E_SEA_CLOSED')
  // the door says "A map square on the way to Las Palmas" and which square it is; her chart has its name
  const nameOf = (id: string) => squares.squares.find((q) => q.id === id)?.name ?? null
  expect(shutSentence(t, judged, squareAt(squares, snap.ports.find((p) => p.code === 'LPA')!)?.id ?? null, nameOf)).toBe('Crosses The Sahara coast, not open')
  const miles = (c: readonly (readonly [number, number])[]) => c.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - c[i][0], (p[1] - c[i][1]) * Math.cos((p[0] * Math.PI) / 180)) * 60, 0)
  for (const to of ['TEN', 'LPA', 'SAI']) {
    for (const from of ['SET', 'LIS']) {
      const round = proposeCourse(hers, road(from), road(to))!
      const leg = expectOk(await worldRouteLegs(fleet.id, [{ from, to, course: round }]))!.legs[0]
      expect(leg.shut?.code === 'E_SEA_CLOSED' ? leg.shut.sentence : null, `${from} to ${to} on her water is refused by a square`).toBeNull()
      expect(miles(round), `${from} to ${to} round the corner is far longer than the straight course`).toBeLessThan(miles(proposeCourse(nav, road(from), road(to))!) * 1.1)
    }
  }

  // R2: the door's own two steps, asked of every course proposed on her water from her own coast and from the square she paid for
  const open = snap.ports.filter((p) => p.kind === 'HARBOUR' && (squareAt(squares, p)?.open ?? false)).map((p) => p.code).sort()
  const refused: string[] = []
  let asked = 0
  let whole = 0
  for (const a of ['SET', 'LIS', 'AGA', 'FNC', 'TEN', 'LPA', 'SAI']) {
    for (const b of open) {
      if (a === b) continue
      for (const [from, to] of [[a, b], [b, a]]) {
        const course = proposeCourse(hers, road(from), road(to))
        if (!course) continue
        asked += 1
        const r = (
          await db.pg.query<{ r: { sentence: string } | null }>(
            `select public.square_refusal($1, public.course_squares($2::jsonb, (select p.id from public.ports p where p.code = $3 and p.kind = 'HARBOUR'))) as r`,
            [me, JSON.stringify(course), to],
          )
        ).rows[0].r
        if (r === null) continue
        // no way round was found (or an end lies within a cell of a closed square): the whole water's course, which the door may refuse
        if (JSON.stringify(course) === JSON.stringify(proposeCourse(nav, road(from), road(to)))) whole += 1
        else refused.push(`${from} to ${to}: ${r.sentence}`)
      }
    }
  }
  console.log(`${asked} courses proposed on her water (${closedOf(squares).length} squares closed): ${refused.length} sailed round and still cross a closed square; ${whole} are the whole water's course and cross one (no way round)`)
  expect(asked).toBeGreaterThan(1000)
  expect(refused, `the door finds a closed square on ${refused.length} of ${asked} courses the browser proposed round them`).toEqual([])
  // between harbours open to her a way round is the rule: the whole water's course is the rare case
  expect(whole).toBeLessThan(asked / 20)
})
