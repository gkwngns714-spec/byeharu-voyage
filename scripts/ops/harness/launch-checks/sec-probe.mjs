import { setup } from './sec-lib.mjs'
const { db, log, q, A, B } = await setup()
console.log(log.join('\n'))
console.log(JSON.stringify({A,B}))
// B-bearing tables
const ids = (await q(`select array[$1::uuid,$2::uuid] a`, [B.pid, B.fid]))[0].a
const rows = await q(`select n.nspname||'.'||c.relname t, array_agg(a.attname) cols from pg_class c join pg_namespace n on n.oid=c.relnamespace join pg_attribute a on a.attrelid=c.oid and a.attnum>0 and not a.attisdropped and a.atttypid='uuid'::regtype where c.relkind='r' and n.nspname in ('public','world','cmd','voyage') group by 1`)
let k=0
for (const r of rows) {
  const pred = r.cols.map((c)=>`"${c}" = any($1)`).join(' or ')
  const n = (await q(`select count(*)::int n from ${r.t.split('.')[0]}."${r.t.split('.')[1]}" where ${pred}`, [ids]))[0].n
  if (n) { console.log(r.t, n); k++ }
}
console.log('B-bearing tables', k, 'of', rows.length)
await db.close()
