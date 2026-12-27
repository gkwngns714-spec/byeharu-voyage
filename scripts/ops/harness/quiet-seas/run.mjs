// run.mjs: the cached world at the chain's head, for 0558 (quiet seas). LOCAL ONLY; not in CI. Nothing is written to the cache.
//   BYEHARU_PREFIX_CACHE=required node scripts/ops/harness/quiet-seas/run.mjs [--before=20260818000558] [--apply=<migration.sql>]...
//        [--dump=<out.sql> --fns=a,b,c] [--sql=<file.sql>]... [--proof=<proof.sql>]... [--q="select ..."]
//   --before   stop the chain short of this version (default: 0558, so the world is the one the file is written on)
//   --apply    apply a migration file on top (committed in this throwaway database)
//   --dump     write the live bodies of --fns (names, any schema) and print the cron table
//   --sql      run a file statement by statement in a rolled-back transaction and print each answer
//   --proof    run a proof file in a rolled-back transaction and print its notices
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { MIGRATIONS_DIR, PREFIX_CACHE_DIR, migrationFiles, preambleVariant } from '../../../db/apply-chain.mjs'
import { applyWithPrefixCache } from '../../../db/prefix-cache.mjs'
const args = process.argv.slice(2)
const one = (k) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3)
const all = (k) => args.filter((a) => a.startsWith(`--${k}=`)).map((a) => a.slice(k.length + 3))
const before = one('before') ?? '20260818000558'
const files = []
for (const name of await migrationFiles()) if (name < before) files.push({ name, sql: await readFile(path.join(MIGRATIONS_DIR, name), 'utf8') })
const notices = []
const out = await applyWithPrefixCache({ variant: await preambleVariant(), files, cacheDir: PREFIX_CACHE_DIR, log: () => {}, required: process.env.BYEHARU_PREFIX_CACHE === 'required', snapshots: false })
const db = out.db
console.log(`head ${files.at(-1).name.slice(0, 14)}, ${out.restored} of ${files.length} restored`)
const exec = async (sql) => { const t = Date.now(); const r = await db.exec(sql, { onNotice: (n) => notices.push(n.message) }); return { r, ms: Date.now() - t } }
for (const f of all('apply')) {
  notices.length = 0
  try { const { ms } = await exec((await readFile(f, 'utf8')).replaceAll('\r', '')); console.log(`applied ${path.basename(f)} in ${ms} ms`) }
  catch (e) { console.log(`APPLY FAILED ${path.basename(f)}: ${e.message}`); for (const n of notices) console.log('  notice:', n); process.exit(1) }
  for (const n of notices) console.log('  notice:', n)
}
if (one('dump')) {
  const r = await db.query(`select p.oid::regprocedure::text as fn, p.provolatile as vol, replace(pg_get_functiondef(p.oid), E'\r', '') as def
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public','cmd','world','voyage') and p.proname = any($1) order by 1`, [(one('fns') ?? '').split(',')])
  await writeFile(one('dump'), r.rows.map((x) => `===== ${x.fn} [${x.vol}] =====\n${x.def}\n`).join('\n'))
  console.log(`${r.rows.length} bodies -> ${one('dump')}`)
  const j = await db.query(`select jobname, schedule, command from cron.job order by jobname`).catch((e) => ({ rows: [{ err: e.message }] }))
  for (const x of j.rows) console.log(' ', x.jobname ?? x.err, '|', x.schedule, '|', String(x.command).slice(0, 110))
}
for (const q of all('q')) { const r = await db.query(q); console.log(JSON.stringify(r.rows, null, 1)) }
for (const f of [...all('sql'), ...all('proof')]) {
  notices.length = 0
  await db.exec('begin')
  try {
    const res = await db.exec((await readFile(f, 'utf8')).replaceAll('\r', '').replace(/^\s*begin transaction read only;/im, '').replace(/^\s*set local statement_timeout = '15s';/im, '').replace(/^\s*(commit|rollback);\s*$/im, ''), { onNotice: (n) => notices.push(n.message) })
    for (const n of notices) console.log('  notice:', n)
    for (const x of res) if (x.rows?.length) console.log(JSON.stringify(x.rows, null, 1))
    console.log(`ok ${path.basename(f)}`)
  } catch (e) { for (const n of notices) console.log('  notice:', n); console.log(`FAILED ${path.basename(f)}: ${e.message}`); process.exitCode = 1 }
  await db.exec('rollback')
}
await db.close(); process.exit(process.exitCode ?? 0)
