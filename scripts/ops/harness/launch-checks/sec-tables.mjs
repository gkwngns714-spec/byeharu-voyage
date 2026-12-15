// TASK B part 1 — RLS / grants. Local PGlite. Two houses: A (attacker) and B (victim). Read-only except rolled-back write attempts.
import { setup, asRole, UA, UB } from './sec-lib.mjs'
const { db, q, A, B, log } = await setup()
const ids = (await q(`select array_agg(x) a from (select id x from public.players where auth_uid=$1 union select id from public.fleets where player_id=$2 union select id from public.ships where fleet_id=$3 union select id from public.orders where fleet_id=$3 union select id from public.voyages where fleet_id=$3) s`, [UB, B.pid, B.fid]))[0].a.concat([UB])
const PATS = ids.concat(['Zorblax', 'Quuxfleet', 'Quuxroute'])
const likeArr = PATS.map((p) => `%${p}%`)
console.log('B marker tokens:', PATS.length, '(ids of B player/auth/fleet/ship/orders/voyage + Zorblax, Quuxfleet, Quuxroute)')

const rels = await q(`select n.nspname s, c.relname r, c.relkind k, c.relrowsecurity rls, c.relforcerowsecurity frls,
   (select string_agg(a.attname, ',' order by a.attnum) from pg_attribute a where a.attrelid=c.oid and a.attnum>0 and not a.attisdropped) cols,
   (select a.attname from pg_attribute a where a.attrelid=c.oid and a.attnum>0 and not a.attisdropped order by a.attnum limit 1) col1,
   coalesce((select string_agg(role||':'||p, ' ') from (select 'anon' role, p from unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE']) p where has_table_privilege('anon', c.oid, p) union all select 'authenticated', p from unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE']) p where has_table_privilege('authenticated', c.oid, p)) g),'') grants,
   exists(select 1 from pg_attribute a where a.attrelid=c.oid and a.attnum>0 and not a.attisdropped and (has_column_privilege('authenticated',c.oid,a.attnum,'SELECT') or has_column_privilege('anon',c.oid,a.attnum,'SELECT'))) colsel,
   exists(select 1 from pg_attribute a where a.attrelid=c.oid and a.attnum>0 and not a.attisdropped and (has_column_privilege('authenticated',c.oid,a.attnum,'UPDATE') or has_column_privilege('authenticated',c.oid,a.attnum,'INSERT') or has_column_privilege('anon',c.oid,a.attnum,'UPDATE') or has_column_privilege('anon',c.oid,a.attnum,'INSERT'))) colwrite
  from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where c.relkind in ('r','v','m','p','f') and n.nspname in ('public','world','cmd','voyage','auth') order by 1,2`)
const pol = await q(`select schemaname||'.'||tablename t, policyname, cmd, roles::text, qual, with_check from pg_policies`)
const polBy = {}; for (const p of pol) (polBy[p.t] ??= []).push(p)
console.log(`relations: ${rels.length}; with a client grant: ${rels.filter((r) => r.grants || r.colsel || r.colwrite).length}; client_write_grants(): ${(await q('select * from public.client_write_grants()')).length}`)

const SENT = Symbol('rollback')
async function attempt(role, uid, sql) {
  let result
  try {
    await db.transaction(async (tx) => {
      await asRole(tx, role, uid)
      try { const x = await tx.query(sql); result = { ok: true, affected: x.affectedRows ?? 0 } } catch (e) { result = { err: e.code ?? e.message } }
      throw SENT // always roll back
    })
  } catch (e) { if (e !== SENT) result = { err: 'tx:' + (e.message ?? e) } }
  return result
}
const out = { read: [], write: [], grantTable: [] }
for (const r of rels) {
  const full = `"${r.s}"."${r.r}"`
  const sup = r.k === 'm' || r.k === 'r' || r.k === 'v' || r.k === 'p' || r.k === 'f' ? (await q(`select count(*)::int n from ${full} t where to_jsonb(t)::text like any($1)`, [likeArr]).catch((e) => [{ n: -1 }]))[0].n : 0
  const total = (await q(`select count(*)::int n from ${full}`).catch(() => [{ n: -1 }]))[0].n
  const rec = { rel: `${r.s}.${r.r}`, kind: r.k, rls: r.rls, force: r.frls, grants: r.grants, colsel: r.colsel, colwrite: r.colwrite, rows: total, bRows: sup, policies: (polBy[`${r.s}.${r.r}`] ?? []).map((p) => `${p.policyname}[${p.cmd} ${p.roles}] using(${p.qual})`) }
  // reads as A and anon
  for (const role of ['authenticated', 'anon']) {
    const uid = role === 'authenticated' ? UA : null
    const res = await db.transaction(async (tx) => {
      await asRole(tx, role, uid)
      try { const a = (await tx.query(`select count(*)::int n, count(*) filter (where to_jsonb(t)::text like any($1))::int b from ${full} t`, [likeArr])).rows[0]; return a } catch (e) { return { err: e.code } }
    })
    rec['sel_' + role] = res.err ? 'denied ' + res.err : `sees ${res.n} rows, ${res.b} mention B`
    if (!res.err && res.b > 0) out.read.push({ rel: rec.rel, role, bSeen: res.b, bTotal: sup, rls: r.rls, policies: rec.policies })
  }
  // write attempts (rolled back): insert, update, delete, truncate
  for (const role of ['authenticated', 'anon']) {
    const uid = role === 'authenticated' ? UA : null
    for (const [op, sql] of [['INSERT', `insert into ${full} default values`], ['UPDATE', `update ${full} set "${r.col1}" = "${r.col1}"`], ['DELETE', `delete from ${full}`], ['TRUNCATE', `truncate ${full}`]]) {
      if (r.k !== 'r' && r.k !== 'p' && r.k !== 'v' && !(r.k === 'f')) continue
      const res = await attempt(role, uid, sql)
      rec[`${op}_${role}`] = res.err ?? `ALLOWED (${res.affected} rows)`
      if (!res.err) out.write.push({ rel: rec.rel, role, op, affected: res.affected })
    }
  }
  out.grantTable.push(rec)
}
import('node:fs').then((fs) => fs.writeFileSync(process.env.SEC_OUT ?? 'sec-tables.json', JSON.stringify(out, null, 1)))
const rowsOut = out.grantTable
console.log('RELATIONS WITH ANY CLIENT GRANT (grants | RLS | policies | bRows/total | A sees | anon sees | write attempts allowed):')
for (const r of rowsOut.filter((x) => x.grants || x.colsel || x.colwrite)) console.log(`${r.rel} [${r.kind}] grants={${r.grants}} rls=${r.rls} pol=${r.policies.length} B ${r.bRows}/${r.rows} | A: ${r.sel_authenticated} | anon: ${r.sel_anon}`)
console.log('relations with NO client grant and all 8 write attempts + 2 selects denied 42501:', rowsOut.filter((x) => !(x.grants || x.colsel || x.colwrite) && Object.entries(x).filter(([k]) => /^(sel_|INSERT_|UPDATE_|DELETE_|TRUNCATE_)/.test(k)).every(([, v]) => /42501/.test(String(v)))).length, 'of', rowsOut.filter((x) => !(x.grants || x.colsel || x.colwrite)).length)
console.log('NO-GRANT relations where some attempt was NOT 42501:', JSON.stringify(rowsOut.filter((x) => !(x.grants || x.colsel || x.colwrite)).filter((x) => Object.entries(x).some(([k, v]) => /^(sel_|INSERT_|UPDATE_|DELETE_|TRUNCATE_)/.test(k) && !/42501/.test(String(v)))).map((x) => [x.rel, Object.entries(x).filter(([k, v]) => /^(sel_|INSERT_|UPDATE_|DELETE_|TRUNCATE_)/.test(k) && !/42501/.test(String(v)))])))
console.log('B-DATA READ BY A/anon:', JSON.stringify(out.read)); console.log('WRITES ALLOWED:', JSON.stringify(out.write))
await db.close()
