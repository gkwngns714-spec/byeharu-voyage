// build-leg-squares.mjs: THE SQUARES EVERY STORED COURSE CROSSES, WALKED ONCE BY THE DATABASE'S OWN WALK (0591). LOCAL; not in CI.
//
//   node scripts/build-leg-squares.mjs --into=supabase/migrations/<0591's file> [--jobs=4]
//
// Why: the door (public.sea_gate) refuses a course that crosses a square shut to her, and it walks the course to know
// (public.course_squares: about 15 ms a course in PGlite). The boards (voyage.reach_passage) judge thousands of legs a call and
// cannot walk them, so they did not ask: Lisbon to Las Palmas read as direct and the door refused it. 0591 keeps the answer of that
// same walk for every stored course (public.sea_leg_squares), and the boards and the route tags read it.
//
// What it does, with no second author of anything:
//   1. restores the cached world at the head before the named migration (the prefix cache; never from zero; the cache is only read);
//   2. asks THAT WORLD'S OWN functions for every ordered pair of harbours with a stored course: the square of the harbour she leaves
//      (public.harbour_square), then public.course_squares(public.sea_course(a, b), b), each square once, in passage order. This is
//      the text public.leg_squares_walked has in the migration, and the migration asks that function again of a sample of the seed
//      and refuses when one row differs;
//   3. packs each leg as two letters a square (its place among public.map_squares by id: AA, AB, ...), a harbour's legs joined by
//      commas in the order of the other harbours by code ("C" order; an empty place: no stored course);
//   4. writes the seed between the two SEED markers of --into, with the digest of the world it was walked on (the harbours, their
//      places, the stored courses, the squares and the sample distance): the migration refuses another world.
// About 5 minutes on 4 processes (64,256 walks). RE-RUN IT (and ship the table again) after any migration that re-ships the stored
// courses, moves a harbour or changes world_config sea_sample_nm. One course re-written by hand is re-walked by the table's trigger.
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { migrationFiles, MIGRATIONS_DIR, preambleVariant, PREFIX_CACHE_DIR, REPO_ROOT } from './db/apply-chain.mjs'
import { applyWithPrefixCache } from './db/prefix-cache.mjs'

export const SEED_BEGIN = '  -- ═══ THE SEED: written by scripts/build-leg-squares.mjs, never by hand (BEGIN) ═══'
export const SEED_END = '  -- ═══ THE SEED (END) ═══'

/** The digest of the world a seed was walked on. The migration computes the same text and refuses another world. */
export const WORLD_DIGEST_SQL = `
  select md5(
    (select string_agg(p.code || ':' || p.lat::text || ':' || p.lon::text, ',' order by p.code collate "C") from public.ports p where p.kind = 'HARBOUR')
    || '|' || (select string_agg(p.code || ':' || array_to_string(c.tos, ' ') || ':' || md5(c.pts), ',' order by p.code collate "C")
                 from public.sea_courses c join public.ports p on p.id = c.port_id)
    || '|' || (select string_agg(s.id, ',' order by s.id) from public.map_squares s)
    || '|' || public.wc_num('sea_sample_nm')::text) as digest`

/** One harbour's legs: for every other harbour by code, the squares of the leg to it, packed; empty where no course is stored. */
const LEGS_SQL = `
  with sq as materialized (select s.id, row_number() over (order by s.id) - 1 as n from public.map_squares s)
  select string_agg(coalesce(k.enc, ''), ',' order by b.code collate "C") as legs
    from public.ports b
   cross join lateral (select public.sea_course($1::uuid, b.id) as course offset 0) c
    left join lateral (
      select string_agg(chr(65 + (i.n / 26)::int) || chr(65 + (i.n % 26)::int), '' order by y.o) as enc
        from (select x.s, min(x.o) as o
                from unnest(array[public.harbour_square($1::uuid)] || public.course_squares(c.course, b.id)) with ordinality x(s, o)
               where x.s is not null
               group by x.s) y
        join sq i on i.id = y.s) k on c.course is not null
   where b.kind = 'HARBOUR' and b.id <> $1::uuid`

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3)

async function world(into) {
  const target = path.basename(into)
  const names = (await migrationFiles()).filter((n) => n < target)
  const files = []
  for (const name of names) files.push({ name, sql: await readFile(path.join(MIGRATIONS_DIR, name), 'utf8') })
  const out = await applyWithPrefixCache({ variant: await preambleVariant(), files, cacheDir: PREFIX_CACHE_DIR, log: () => {}, snapshots: false })
  if (out.restored !== names.length) {
    throw new Error(`build-leg-squares: the prefix cache holds ${out.restored} of the ${names.length} files before ${target}; build that world first (npm run db:proof)`)
  }
  return out.db
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const into = arg('into')
  if (!into) {
    console.error('usage: node scripts/build-leg-squares.mjs --into=supabase/migrations/<file> [--jobs=4]')
    process.exit(1)
  }
  const part = arg('part')
  if (part) {
    // a child: walks every harbour whose place among the harbours, modulo the job count, is its own
    const [i, n] = part.split('/').map(Number)
    const db = await world(into)
    const ports = (await db.query(`select p.id, p.code from public.ports p where p.kind = 'HARBOUR' order by p.code collate "C"`)).rows
    const out = {}
    for (let k = i; k < ports.length; k += n) out[ports[k].code] = (await db.query(LEGS_SQL, [ports[k].id])).rows[0].legs ?? ''
    await writeFile(arg('out'), JSON.stringify(out))
    process.exit(0)
  }
  const jobs = Number(arg('jobs') ?? 4)
  const t0 = Date.now()
  const outs = Array.from({ length: jobs }, (_, i) => path.join(REPO_ROOT, 'node_modules', '.cache', `leg-squares-part-${i}.json`))
  const parts = outs.map(
    (out, i) =>
      new Promise((resolve, reject) => {
        const child = spawn(process.execPath, [fileURLToPath(import.meta.url), `--into=${into}`, `--part=${i}/${jobs}`, `--out=${out}`], { stdio: 'inherit' })
        child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`part ${i} exited ${code}`))))
      }),
  )
  const db = await world(into)
  const codes = (await db.query(`select p.code from public.ports p where p.kind = 'HARBOUR' order by p.code collate "C"`)).rows.map((r) => r.code)
  const squares = (await db.query(`select s.id from public.map_squares s order by s.id`)).rows.map((r) => r.id)
  const digest = (await db.query(WORLD_DIGEST_SQL)).rows[0].digest
  await Promise.all(parts)
  const legs = {}
  for (const out of outs) Object.assign(legs, JSON.parse(await readFile(out, 'utf8')))
  if (codes.some((c) => typeof legs[c] !== 'string' || legs[c].split(',').length !== codes.length - 1)) {
    throw new Error('build-leg-squares: a harbour has no legs, or not one place for every other harbour')
  }
  const n = codes.reduce((sum, c) => sum + legs[c].split(',').filter(Boolean).length, 0)
  const seed = JSON.stringify({ world: digest, squares, codes, legs: codes.map((c) => legs[c]), rows: n })
  const file = path.resolve(into)
  const text = await readFile(file, 'utf8')
  const a = text.indexOf(SEED_BEGIN)
  const b = text.indexOf(SEED_END)
  if (a < 0 || b < a || text.includes('$seed$', a + SEED_BEGIN.length) === false) {
    throw new Error(`build-leg-squares: ${into} has no SEED markers`)
  }
  await writeFile(file, `${text.slice(0, a)}${SEED_BEGIN}\n  v_seed constant jsonb := $seed$${seed}$seed$::jsonb;\n${text.slice(b)}`)
  console.log(`build-leg-squares: ${n} legs of ${codes.length} harbours over ${squares.length} squares, world ${digest}, ${(seed.length / 1024).toFixed(0)} KB, ${((Date.now() - t0) / 1000).toFixed(0)} s -> ${into}`)
  process.exit(0)
}
