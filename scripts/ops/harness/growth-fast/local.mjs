// local.mjs: the chain's world up to 0556 (or UPTO=<version>), from the prefix cache. LOCAL ONLY (PGlite); not in CI; everything is rolled back.
//   BYEHARU_PREFIX_CACHE=required node scripts/ops/harness/growth-fast/local.mjs ["<sql>" | <file.sql> ...]
// Prints 0556's own receipt and the rows of any SQL given. A .sql file may hold several statements (the harness's own
// `begin transaction read only;` / `commit;` / `rollback;` lines are dropped here).
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { MIGRATIONS_DIR, PREFIX_CACHE_DIR, migrationFiles, preambleVariant } from '../../../db/apply-chain.mjs'
import { applyWithPrefixCache } from '../../../db/prefix-cache.mjs'

const ME = '20260818000556'
const upTo = process.env.UPTO ?? ME
const files = []
for (const name of await migrationFiles()) {
  if (name.slice(0, 14) > upTo) continue
  files.push({ name, sql: await readFile(path.join(MIGRATIONS_DIR, name), 'utf8') })
}
const w = await applyWithPrefixCache({ variant: await preambleVariant(), files, cacheDir: PREFIX_CACHE_DIR, log: () => {},
  required: process.env.BYEHARU_PREFIX_CACHE === 'required', snapshots: false })
for (const r of w.applied) if (r.name.startsWith(ME)) for (const n of r.notices) console.log('RECEIPT', n)
await w.db.exec('begin')
// the platform's own table, which the prod checks read for the head: a stand-in here (rolled back with the rest)
await w.db.exec(`create schema if not exists supabase_migrations; create table if not exists supabase_migrations.schema_migrations (version text);
  insert into supabase_migrations.schema_migrations values ('${upTo}')`)
for (const q of process.argv.slice(2)) {
  if (q.endsWith('.sql')) {
    const sql = (await readFile(q, 'utf8')).replace(/^(begin transaction read only|set local statement_timeout = '15s'|commit|rollback);\s*$/gm, '')
    const res = await w.db.exec(sql, { onNotice: (n) => console.log('NOTICE', n.message) })
    console.log(JSON.stringify(res.at(-1)?.rows ?? [], null, 1))
  } else for (const r of (await w.db.query(q)).rows) console.log(Object.values(r).join('\n'))
}
await w.db.exec('rollback')
await w.db.close()
