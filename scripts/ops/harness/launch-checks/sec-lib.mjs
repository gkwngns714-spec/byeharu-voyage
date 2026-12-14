// Shared setup for the security checks: two houses (A = attacker, B = victim) with real activity, in a local PGlite world.
import { loadWorld } from './world.mjs'
export const UA = '00000000-aaaa-4000-8000-00000000000a'
export const UB = '00000000-aaaa-4000-8000-00000000000b'
export async function asRole(tx, role, uid) {
  await tx.query(`select set_config('request.jwt.claims',$1,true), set_config('request.jwt.claim.sub',$2,true)`, [uid ? JSON.stringify({ sub: uid, role }) : '', uid ?? ''])
  await tx.query(`set local role ${role}`)
}
export async function setup() {
  const db = await loadWorld()
  const { installProofCourses } = await import('../../../db/proof-courses.mjs')
  await installProofCourses(db, { log: () => {} })
  // every production switch lit (as tests/newplayer.daily.spec.ts does) so the doors behind switches are reachable
  const DARK = ['sea_conditions_bite','sea_conditions_bite_npc','economy_closed','npc_traders_enabled','convoys_enabled','convoy_armed_enabled','convoy_rich_enabled','npc_refits_enabled','city_wants','influence_enabled','captain_places_enabled']
  await db.query(`update public.world_config set value='true'::jsonb where jsonb_typeof(value)='boolean' and value='false'::jsonb and key not in (${DARK.map((k) => `'${k}'`).join(',')})`)
  const door = async (uid, sql, params = []) => {
    try {
      return await db.transaction(async (tx) => { await asRole(tx, 'authenticated', uid); return (await tx.query(sql, params)).rows[0]?.result })
    } catch (e) { return { ok: false, sql_error: e.message } }
  }
  const log = []
  const seed = async (label, uid, sql, params) => { const r = await door(uid, sql, params); log.push(`${label}: ${r?.ok === false ? 'REFUSED ' + (r.error_code ?? r.sql_error) + ' ' + String(r.error_message ?? '').slice(0, 80) : 'ok'}`); return r }
  for (const [u, nm] of [[UA, 'Alpha Mercantile'], [UB, 'Zorblax Secretum']]) await seed('found ' + nm, u, `select cmd.found_house($1,'PRT') as result`, [nm])
  const q = async (sql, p = []) => (await db.query(sql, p)).rows
  console.log(log.join('; '))
  const info = async (u) => (await q(`select p.id pid, f.id fid, f.port_id portid from public.players p join public.fleets f on f.player_id=p.id where p.auth_uid=$1 order by f.created_at limit 1`, [u]))[0]
  const lis = (await q(`select id from public.ports where code='LIS'`))[0].id
  // a cargo + route: pilot-free, pick a cheap good at LIS from the market read
  const A = await info(UA), B = await info(UB)
  for (const [u, I, tag] of [[UB, B, 'B'], [UA, A, 'A']]) {
    await seed(tag + ' rename fleet', u, `select cmd.rename_fleet($1::uuid,$2) as result`, [I.fid, (tag === 'B' ? 'Quuxfleet' : 'Alphafleet')])
    await seed(tag + ' provision', u, `select cmd.issue($1::uuid,'PROVISION FULL') as result`, [I.fid])
    const mk = await door(u, `select world.market($1::uuid) as result`, [lis])
    const good = (mk?.goods ?? []).find((g) => g.code)?.code
    const buy = await seed(tag + ' buy ' + good, u, `select cmd.issue($1::uuid,$2) as result`, [I.fid, `BUY ${good} 5`])
    await seed(tag + ' watch/pin', u, `select cmd.pin_good((select id from public.goods where code=$1), true) as result`, [good])
    // standing route (saved, unassigned)
    const course = (await q(`select proof.course('LIS','FNC') c`))[0].c
    await seed(tag + ' route save', u, `select cmd.standing_route_save(null,$1,$2::jsonb,0,20) as result`, [(tag === 'B' ? 'Quuxroute' : 'Alpharoute'), JSON.stringify([
      { port: 'LIS', course, lines: [{ kind: 'SELL' }, { kind: 'BUY', good, qty: 5 }] }, { port: 'FNC', course: (await q(`select proof.course('FNC','LIS') c`))[0].c, lines: [{ kind: 'SELL' }] }])])
  }
  // B storage + contract, B hq, B haggle, B officers
  const Bpid = B.pid
  const gid = (await q(`select id from public.goods where bulk<=1 limit 1`))[0].id
  await db.query(`select public.storage_put($1::uuid,$2::uuid,$3::uuid,12,0)`, [Bpid, lis, gid]).catch((e) => log.push('storage_put: ' + e.message))
  await seed('B open_hq', UB, `select cmd.open_hq('LIS') as result`)
  await seed('B post_contract', UB, `select cmd.post_contract($1::uuid,$2::uuid,$3::uuid,12,600,2400,6) as result`, [lis, (await q(`select id from public.ports where code='FNC'`))[0].id, gid])
  const off = await door(UB, `select world.officers() as result`)
  const oc = (off?.officers ?? off?.roster ?? off?.available ?? [])[0]?.code ?? (Array.isArray(off) ? off[0]?.code : null)
  log.push('officers read: ' + JSON.stringify(off).slice(0, 160))
  await seed('B hire officer ' + oc, UB, `select cmd.hire_officer($1,$2::uuid) as result`, [oc, B.fid])
  await seed('B request_place', UB, `select cmd.request_place($1::uuid,$2::uuid,10,100) as result`, [lis, gid])
  // B sails (voyage) with one queued order
  const mk = await door(UB, `select world.market($1::uuid) as result`, [lis])
  await seed('B sail', UB, `select cmd.issue($1::uuid,'SAIL TO FNC',null,$2::jsonb) as result`, [B.fid, JSON.stringify((await q(`select proof.course('LIS','FNC') c`))[0].c)])
  await seed('B queue SELL', UB, `select cmd.issue($1::uuid,$2) as result`, [B.fid, 'SELL anise ALL'])
  await seed('B queue PROVISION', UB, `select cmd.issue($1::uuid,'PROVISION FULL') as result`, [B.fid])
  return { db, door, q, A, B, log, lis }
}
