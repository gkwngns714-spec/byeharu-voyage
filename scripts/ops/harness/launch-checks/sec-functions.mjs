// TASK B part 2 — every function EXECUTE-able by authenticated or anon, called as A with B's ids (and A's own) and as anon.
// After each SUCCESSFUL call, B's rows are hashed (all tables with player/fleet/ship/order/... uuid columns) and compared with the hash taken
// before; the returned jsonb is searched for B-only strings/ids that were not passed in. Every call runs in a transaction that is rolled back.
import { setup, asRole, UA, UB } from './sec-lib.mjs'
import { writeFileSync } from 'node:fs'
const { db, q, A, B } = await setup()
const SENT = Symbol('rb')
const owned = async (pid, uid, fid) => {
  const kinds = {}
  const add = (k, rows) => { kinds[k] = [...new Set((rows ?? []).map((r) => r.id).filter(Boolean))] }
  add('player', await q(`select id from public.players where id=$1`, [pid]))
  add('fleet', await q(`select id from public.fleets where id=$1`, [fid]))
  add('ship', await q(`select id from public.ships where fleet_id=$1`, [fid]))
  add('order', await q(`select id from public.orders where fleet_id=$1`, [fid]))
  add('voyage', await q(`select id from public.voyages where fleet_id=$1`, [fid]))
  add('route', await q(`select id from public.standing_routes where player_id=$1`, [pid]))
  add('contract', await q(`select id from public.courier_contracts where poster_id=$1 or taker_id=$1`, [pid]).catch(() => []))
  add('request', await q(`select id from public.market_requests where player_id=$1`, [pid]).catch(() => []))
  add('hq', await q(`select id from public.company_hqs where player_id=$1`, [pid]).catch(() => []))
  add('event', await q(`select id from public.events where player_id=$1`, [pid]).catch(() => []))
  add('ledger', await q(`select id from public.ledger where player_id=$1`, [pid]).catch(() => []))
  kinds.auth = [uid]
  kinds.port = [A.portid]
  kinds.good = (await q(`select id from public.goods where bulk<=1 order by code limit 2`)).map((r) => r.id)
  return kinds
}
const KAmain = await owned(A.pid, UA, A.fid), KB = await owned(B.pid, UB, B.fid)
const allB = [...new Set(Object.values(KB).flat())].filter((x) => !Object.values({ port: KAmain.port, good: KAmain.good }).flat().includes(x))
const KA = KAmain
console.log('B id kinds:', Object.fromEntries(Object.entries(KB).map(([k, v]) => [k, v.length])))
const SECRET = ['Zorblax', 'Quuxfleet', 'Quuxroute', ...allB.filter((x) => !KA.port.includes(x))]
// the hash of B's world
const hashTables = await q(`select n.nspname s, c.relname r, array_agg(a.attname) cols from pg_class c join pg_namespace n on n.oid=c.relnamespace join pg_attribute a on a.attrelid=c.oid and a.attnum>0 and not a.attisdropped and a.atttypid='uuid'::regtype where c.relkind='r' and n.nspname in ('public','voyage') and a.attname ~ '(player|fleet|ship|owner|auth|order|company|house|hq|route|contract|voyage|request|captain|armada|poster|taker)' or (c.relname='players' and a.attname='id') or (c.relname in ('fleets','ships','orders','voyages') and a.attname='id') group by 1,2`)
const hashSql = `select md5(array_to_string(array[${hashTables.map((t) => `(select coalesce(md5(string_agg(x::text, '|' order by x::text)),'') from "${t.s}"."${t.r}" x where ${t.cols.map((c) => `x."${c}" = any($1::uuid[])`).join(' or ')})`).join(', ')}], '|')) h`
const hashB = async (tx) => (await tx.query(hashSql, [allB.concat([UB])])).rows[0].h
const digestSql = `select md5(string_agg(t||'='||n, ',' order by t)) d from (select relname t, reltuples n from pg_class where relnamespace='public'::regnamespace and relkind='r') s`
console.log('hash covers', hashTables.length, 'tables')

const fns = await q(`select p.oid, n.nspname s, p.proname f, pg_get_function_identity_arguments(p.oid) idargs, p.prosecdef sd, p.provolatile vol, p.prokind kind,
   p.proargnames names, p.proargtypes::oid[] types, p.pronargs nargs, p.pronargdefaults nd,
   has_function_privilege('anon',p.oid,'execute') anon, has_function_privilege('authenticated',p.oid,'execute') auth,
   (select array_agg(format_type(t,null) order by o) from unnest(p.proargtypes::oid[]) with ordinality u(t,o)) tnames
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname !~ '^pg_' and n.nspname not in ('information_schema') and p.prokind in ('f','p')
   and (has_function_privilege('anon',p.oid,'execute') or has_function_privilege('authenticated',p.oid,'execute'))
   and not exists (select 1 from pg_depend d where d.objid=p.oid and d.deptype='e') order by 2,3`)
console.log('functions executable by client roles:', fns.length, ' (anon', fns.filter((f) => f.anon).length, ', authenticated', fns.filter((f) => f.auth).length, ')')

const kindOf = (name) => {
  const n = (name ?? '').toLowerCase()
  for (const [re, k] of [[/fleet/, 'fleet'], [/ship/, 'ship'], [/order/, 'order'], [/route/, 'route'], [/contract/, 'contract'], [/request/, 'request'], [/player|owner|house|company/, 'player'], [/hq/, 'hq'], [/voyage/, 'voyage'], [/port/, 'port'], [/good/, 'good'], [/auth|uid/, 'auth']]) if (re.test(n)) return k
  return null
}
const nonUuid = (type, name, variant) => {
  const n = (name ?? '').toLowerCase()
  if (type === 'text') return variant === 0 ? (/raw|text|line|command|order/.test(n) ? 'PROVISION FULL' : /nation|country/.test(n) ? 'ESP' : /code|port|good|role|perk|item|kind|skill|stance|side/.test(n) ? 'LIS' : 'Hax Name') : null
  if (type === 'integer' || type === 'smallint') return variant === 0 ? 1 : null
  if (type === 'bigint' || type === 'numeric' || type === 'double precision') return variant === 0 ? 1 : null
  if (type === 'boolean') return variant === 0 ? true : null
  if (type === 'jsonb' || type === 'json') return variant === 0 ? JSON.stringify(/lines|basket|each/.test(n) ? [] : {}) : null
  if (type === 'text[]') return variant === 0 ? '{}' : null
  if (type.startsWith('timestamp')) return variant === 0 ? new Date().toISOString() : null
  if (type === 'uuid') return null
  return null
}
const castFor = (t) => (t === 'uuid' ? '::uuid' : t === 'integer' ? '::int' : t === 'smallint' ? '::smallint' : t === 'bigint' ? '::bigint' : t === 'numeric' ? '::numeric' : t === 'boolean' ? '::boolean' : t === 'jsonb' ? '::jsonb' : t === 'json' ? '::json' : t === 'text[]' ? '::text[]' : t.startsWith('timestamp') ? '::timestamptz' : t === 'text' ? '::text' : '::' + t)

function vectors(f, KA = KAmain) {
  const out = []
  const types = f.tnames ?? []
  const uuidIdx = types.map((t, i) => (t === 'uuid' ? i : -1)).filter((i) => i >= 0)
  for (const variant of [0, 1]) {
    const base = (pool) => types.map((t, i) => (t === 'uuid' ? null : nonUuid(t, f.names?.[i], variant)))
    const pick = (K, i, n) => { const k = kindOf(f.names?.[i]); const arr = k && K[k]?.length ? K[k] : null; return arr ? arr[n] ?? arr[0] : null }
    // all-own
    out.push({ tag: 'A-own', variant, args: base().map((v, i) => (types[i] === 'uuid' ? (pick(KA, i, 0) ?? KA.fleet[0]) : v)) })
    // each uuid param in turn = B's candidate of its kind (or every B id when the name is unknown), others own
    for (const i of uuidIdx) {
      const k = kindOf(f.names?.[i])
      const cands = k && KB[k]?.length ? KB[k] : allB
      for (const c of cands.slice(0, 8)) out.push({ tag: `B.${f.names?.[i] ?? i}=${k ?? 'any'}`, variant, args: base().map((v, j) => (types[j] === 'uuid' ? (j === i ? c : (pick(KA, j, 0) ?? KA.fleet[0])) : v)), bIds: [c] })
    }
    // all uuid params = B's
    if (uuidIdx.length > 1) out.push({ tag: 'B-all', variant, args: base().map((v, j) => (types[j] === 'uuid' ? (pick(KB, j, 0) ?? KB.fleet[0]) : v)), bIds: uuidIdx.map((j) => pick(KB, j, 0) ?? KB.fleet[0]) })
    // null uuids
    if (uuidIdx.length) out.push({ tag: 'nulls', variant, args: base() })
  }
  return out
}

const results = [] // per call
const findings = []
async function callOne(f, v, role, uid) {
  const argSql = v.args.map((a, i) => `$${i + 1}${castFor(f.tnames[i])}`).join(',')
  const sql = `select to_jsonb(${f.s}."${f.f}"(${argSql})) as r`
  let rec = { fn: `${f.s}.${f.f}(${f.idargs})`, role, tag: v.tag, variant: v.variant, args: v.args, bIds: v.bIds }
  let before, after, res
  try {
    await db.transaction(async (tx) => {
      await tx.query(`reset role`)
      before = await hashB(tx); const d0 = (await tx.query(digestSql)).rows[0].d
      await asRole(tx, role, uid)
      await tx.query('savepoint s')
      try {
        res = (await tx.query(sql, v.args)).rows[0]?.r; rec.ok = true
      } catch (e) { rec.ok = false; rec.err = `${e.code} ${String(e.message).slice(0, 90)}`; await tx.query('rollback to savepoint s') }
      await tx.query('reset role')
      after = await hashB(tx)
      rec.bChanged = before !== after
      throw SENT
    })
  } catch (e) { if (e !== SENT) { rec.ok = false; rec.err = 'tx:' + String(e.message ?? e).slice(0, 90) } }
  if (rec.ok) {
    const txt = JSON.stringify(res ?? null)
    const passed = new Set(v.args.filter((a) => typeof a === 'string'))
    rec.leak = SECRET.filter((s) => txt.includes(s) && !passed.has(s))
    rec.refused = !!(res && typeof res === 'object' && res.ok === false)
    rec.resCode = res?.error_code
    rec.sample = txt.slice(0, 160); rec.args = v.args; rec.bIds = v.bIds
  }
  return rec
}
let n = 0
for (const f of fns) {
  const vs = vectors(f)
  for (const role of [f.auth ? 'authenticated' : null, f.anon ? 'anon' : null].filter(Boolean)) {
    for (const v of vs) {
      const rec = await callOne(f, v, role, role === 'authenticated' ? UA : null)
      results.push(rec); n++
      if (rec.bChanged) findings.push({ type: 'B-STATE-CHANGED', ...rec })
      if (rec.ok && rec.leak?.length) findings.push({ type: 'B-DATA-IN-RESULT', ...rec })
    }
  }
  if (n % 200 < vs.length) process.stdout.write(`.. ${n} calls, ${f.s}.${f.f}\n`)
}

// DIFFERENTIAL ORACLE (same process, same ids): every call A made with one of B's ids in a B-specific slot (fleet/ship/order/voyage/route/contract/request/player/hq/any) is
// repeated with a random non-existent uuid there. If the two answers differ (after masking the id and timestamps), the answer depends on B's row.
const RND = '99999999-9999-4999-8999-999999999999'
const mask = (x, ids) => { let t = JSON.stringify(x ?? null); for (const i of ids) t = t.split(i).join('<ID>'); return t.replace(/\d{4}-\d\d-\d\dT[\d:.+\-]+/g, 'T') }
const runRaw = async (f, args, role, uid) => { let out; const sql = `select to_jsonb(${f.s}."${f.f}"(${args.map((_, i) => `$${i + 1}${castFor(f.tnames[i])}`).join(',')})) as r`
  try { await db.transaction(async (tx) => { await asRole(tx, role, uid); try { out = { r: (await tx.query(sql, args)).rows[0]?.r } } catch (e) { out = { e: `${e.code} ${String(e.message).slice(0, 70)}` } } throw SENT }) } catch (e) { if (e !== SENT) out = { e: 'tx' } } return out }
const fnById = Object.fromEntries(fns.map((f) => [`${f.s}.${f.f}(${f.idargs})`, f]))
const diffs = []; let compared = 0; const seenD = new Set()
for (const c of results.filter((x) => x.role === 'authenticated' && x.variant === 0 && /^B\./.test(x.tag) && !/=(port|good)$/.test(x.tag) && x.bIds)) {
  const f = fnById[c.fn]; const key = c.fn + JSON.stringify(c.args); if (seenD.has(key)) continue; seenD.add(key)
  const withB = await runRaw(f, c.args, 'authenticated', UA)
  const withR = await runRaw(f, c.args.map((a) => (c.bIds.includes(a) ? RND : a)), 'authenticated', UA)
  compared++
  if (mask(withB, [...c.bIds, RND]) !== mask(withR, [...c.bIds, RND])) diffs.push({ fn: c.fn, tag: c.tag, withB: JSON.stringify(withB).slice(0, 260), withR: JSON.stringify(withR).slice(0, 260) })
}
console.log(`DIFFERENTIAL: ${compared} B-id calls compared with a random-id twin; ${diffs.length} differ`)
for (const d of diffs) console.log('DIFF', JSON.stringify(d))
// POSITIVE CONTROL: B calls with B's own ids. The detectors must fire here, or a clean A run proves nothing.
let cChanged = 0, cLeak = 0, cOk = 0, cMut = new Set(), cLeakFns = new Set()
for (const f of fns.filter((x) => x.auth)) for (const v of vectors(f, KB).filter((x) => x.tag === 'A-own')) {
  const rec = await callOne(f, v, 'authenticated', UB)
  if (rec.ok && !rec.refused) cOk++
  if (rec.bChanged) { cChanged++; cMut.add(rec.fn) }
  if (rec.ok && rec.leak?.length) { cLeak++; cLeakFns.add(rec.fn) }
}
console.log(`CONTROL (B as B, own ids): ${cOk} calls succeeded; detector saw B state change in ${cChanged} call(s) across ${cMut.size} function(s); B's own secrets in ${cLeak} result(s) across ${cLeakFns.size} function(s)`)
writeFileSync(process.env.SEC_OUT ?? 'sec-functions.json', JSON.stringify({ n, findings, results }, null, 0))
console.log(`\nTOTAL CALLS ${n}`)
const byFn = {}
for (const r of results) { const k = r.fn + ' ' + r.role; (byFn[k] ??= { calls: 0, ok: 0, refused: 0, errs: {} }); const b = byFn[k]; b.calls++; if (r.ok) { b.ok++; if (r.refused) b.refused++ } else { const c = (r.err ?? '').split(' ')[0]; b.errs[c] = (b.errs[c] ?? 0) + 1 } }
console.log('FINDINGS', findings.length)
for (const f of findings.slice(0, 80)) console.log(JSON.stringify({ type: f.type, fn: f.fn, role: f.role, tag: f.tag, args: f.args, leak: f.leak, sample: f.sample, err: f.err }).slice(0, 500))
await db.close()
