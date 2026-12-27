import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { openLocalDb, type LocalDb } from '../src/lib/db/localDb'
import { loadChain } from '../src/lib/db/chainSource.node.mjs'
import { builtWorldImage } from './builtWorld.fixture'
import { coastLand, coastMaskFrom, navFromServed, shutSeas, type CoastMaskPayload, type SeaNav } from '../src/lib/sea'
import { proposeCourse } from '../src/domain/passage'
import { unpackZoneMap } from '../src/domain/seas'
import { clearBackend, createLocalBackend, expectOk, readSeaWall, setBackend, worldSeaConditions, worldSeaRaster, worldSeaZoneMap, worldSnapshot } from '../src/lib/rpc'

// ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
// A COURSE PROPOSED ROUND THE SEAS SHUT TO HER IS ONE THE SERVER TAKES (the play-test of 2026-12-27, finding 7)
// ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
//
// A NEWCOMER AT SAFI COULD NOT SAIL TO GIBRALTAR: "The course touches land near 33.25°, -9.00° (segment 1)", and Sail was dead. The
// same to Ceuta, Tangier and Malaga. Her course is proposed in the browser (src/domain/passage `proposeCourse`) on the grid with the seas
// shut to her closed (src/lib/sea/shut.ts, 0514), and judged by the server (`voyage.path_refusal`, sample by sample). That grid is
// sampled four times finer (`fine`), and the finer count was no multiple of the server's: the two read different points of the same line,
// and a line the browser passed crossed a corner of land at a point only the server read. On the whole water (`fine` absent) the counts
// are the same and the fault could not happen, which is why every stored course and every earlier guard was clean.
//
// THIS HOLDS, on the build's own world with the sea conditions lit as production has them, for the company the local world founds (a
// new one: title 1, the starting hull): every course the browser proposes between harbours of the open squares, on HER grid, is one
// `voyage.path_refusal` takes. PURE SPEC: no page; the world is the build's image in Node.

let db: LocalDb

test.beforeAll(async () => {
  test.setTimeout(360_000)
  db = await openLocalDb({ loadChain, loadImage: builtWorldImage, dataDir: 'memory://', log: () => {} })
  setBackend(createLocalBackend(db))
})
test.afterAll(async () => {
  clearBackend()
  await db?.close()
})

/** The harbours every course is proposed from and to: the newcomer's own coast and the far ends of the open squares. */
const ENDS = ['SAF', 'AGA', 'LIS', 'GIB', 'CEU', 'TAN', 'MLG', 'LON', 'AMS', 'VEN', 'IST', 'BER']

test('with the seas shut to a new company, no course the browser proposes is refused by the server for land', async () => {
  test.setTimeout(600_000)
  await db.pg.exec(`update public.world_config set value = 'true'::jsonb where key in ('sea_conditions_bite', 'map_squares_on', 'sea_courses_enabled')`)
  const snap = expectOk(await worldSnapshot())
  const world = navFromServed(expectOk(await worldSeaRaster()))
  const mask = coastMaskFrom(JSON.parse(readFileSync(path.resolve('public', 'coast', 'mask.json'), 'utf8')) as CoastMaskPayload)
  const nav: SeaNav = { ...world, coast: coastLand(mask, world) }
  const cond = expectOk(await worldSeaConditions())
  expect(cond.bite, 'the sea conditions do not bite: this proves nothing').toBe(true)
  const shut = Object.entries(cond.fleets[0]?.seas ?? {})
    .filter(([, figures]) => readSeaWall(figures))
    .map(([code]) => code)
    .sort()
  expect(shut.length, 'no sea is shut to the new company: this proves nothing').toBeGreaterThan(0)
  const her = shutSeas(nav, unpackZoneMap(expectOk(await worldSeaZoneMap())), shut)
  expect(her, 'her grid is the whole water: no sea was closed on it').not.toBe(nav)

  const open = (
    await db.pg.query<{ code: string }>(`select p.code from public.ports p where p.kind = 'HARBOUR' and not public.square_shut(public.harbour_square(p.id)) order by p.code`)
  ).rows.map((r) => r.code)
  const port = (code: string) => snap.ports.find((p) => p.code === code)!
  const road = (code: string) => ({ lat: port(code).roadstead.lat, lon: port(code).roadstead.lon })
  const refused: string[] = []
  let asked = 0
  for (const a of ENDS) {
    for (const b of open) {
      if (a === b) continue
      for (const [from, to] of [[a, b], [b, a]]) {
        const course = proposeCourse(her, road(from), road(to))
        if (!course) continue
        asked += 1
        const r = (
          await db.pg.query<{ r: string | null }>(`select voyage.path_refusal($1::jsonb, $2, $3, $4, $5, public.wc_num('course_join_nm'), 25, 25) as r`, [
            JSON.stringify(course),
            road(from).lat,
            road(from).lon,
            road(to).lat,
            road(to).lon,
          ])
        ).rows[0].r
        if (r !== null) refused.push(`${from} to ${to}: ${r}`)
      }
    }
  }
  console.log(`${asked} courses proposed on her grid (${shut.length} seas shut), ${refused.length} refused by the server`)
  expect(asked).toBeGreaterThan(1000)
  expect(refused, `the server refuses ${refused.length} of ${asked} courses the browser proposed`).toEqual([])
})
