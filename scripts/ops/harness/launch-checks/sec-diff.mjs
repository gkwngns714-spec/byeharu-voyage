// Differential oracle: for each call A made that SUCCEEDED with one of B's ids, repeat it with a random (non-existent) uuid in that slot.
// If the answers differ beyond the echoed id/timestamps, the answer depends on B's row = information about B reached A.
import { setup, asRole, UA, UB } from './sec-lib.mjs'
import { readFileSync } from 'node:fs'
const prior = JSON.parse(readFileSync(process.env.SEC_IN, 'utf8'))
const { db, q, A, B } = await setup()
const SENT = Symbol('rb')
const run = async (role, uid, sql, args) => { let out; try { await db.transaction(async (tx) => { await asRole(tx, role, uid); try { out = { r: (await tx.query(sql, args)).rows[0]?.r } } catch (e) { out = { e: e.code + ' ' + e.message.slice(0, 80) } } throw SENT }) } catch (e) { if (e !== SENT) out = { e: String(e.message) } } return out }
const norm = (x, ids) => { let t = JSON.stringify(x ?? null); for (const i of ids) t = t.split(i).join('<ID>'); return t.replace(/"(now|at|ts)":"[^"]+"/g, '"$1":"T"').replace(/\d{4}-\d\d-\d\dT[\d:.+\-]+/g, 'T') }
const fns = await q(`select p.oid, n.nspname s, p.proname f, pg_get_function_identity_arguments(p.oid) idargs, (select array_agg(format_type(t,null) order by o) from unnest(p.proargtypes::oid[]) with ordinality u(t,o)) tn from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('cmd','world','voyage','public')`)
const byId = Object.fromEntries(fns.map((f) => [`${f.s}.${f.f}(${f.idargs})`, f]))
const cast = (t) => '::' + (t === 'integer' ? 'int' : t.startsWith('timestamp') ? 'timestamptz' : t)
const seen = new Set()
const rows = []
for (const c of prior.results.filter((x) => /^B/.test(x.tag) && !/=(port|good)$/.test(x.tag) && x.role === 'authenticated' && x.variant === 0)) {
  const f = byId[c.fn]; if (!f) continue
  const key = c.fn + c.tag + JSON.stringify(c.args); if (seen.has(key)) continue; seen.add(key)
  // we need the args: re-derive from tag is not stored, so recall them from the prior run if present
  if (!c.args) continue
  const sql = `select to_jsonb(${f.s}."${f.f}"(${c.args.map((_, i) => `$${i + 1}${cast(f.tn[i])}`).join(',')})) r`
  const bIds = c.bIds ?? []
  const withB = await run('authenticated', UA, sql, c.args)
  const rnd = c.args.map((a) => (bIds.includes(a) ? '99999999-9999-4999-8999-999999999999' : a))
  const withR = await run('authenticated', UA, sql, rnd)
  const same = norm(withB, [...bIds, '99999999-9999-4999-8999-999999999999']) === norm(withR, [...bIds, '99999999-9999-4999-8999-999999999999'])
  rows.push({ fn: c.fn, tag: c.tag, same, bs: c.ok ? (c.refused ? 'refused:' + c.resCode : 'OK') : 'err:' + c.err.split(' ')[0], withB: JSON.stringify(withB).slice(0, 220), withR: JSON.stringify(withR).slice(0, 220) })
}
for (const r of rows.filter((r) => /voyage.position|cmd.preview\(|fleet_hold|starter_gear|rounds|round_quote/.test(r.fn))) console.log('CHK', JSON.stringify(r))
console.log('compared', rows.length, 'differ', rows.filter((r) => !r.same).length)
for (const r of rows.filter((r) => !r.same)) console.log(JSON.stringify(r))
await db.close()
