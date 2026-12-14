import { setup, asRole, UA } from './sec-lib.mjs'
const { db, q, A, B } = await setup()
const as = async (sql, p) => { let o; try { await db.transaction(async (tx) => { await asRole(tx, 'authenticated', UA); try { o = JSON.stringify((await tx.query(sql, p)).rows[0].r) } catch (e) { o = 'ERR ' + e.message } throw 1 }) } catch {} return o }
const rid = '99999999-9999-4999-8999-999999999999'
const bRoute = (await q(`select id from public.standing_routes where player_id=$1`, [B.pid]))[0].id
const bReq = (await q(`select id from public.market_requests where player_id=$1`, [B.pid]))[0].id
const bCon = (await q(`select id from public.courier_contracts where poster_id=$1`, [B.pid]).catch(() => []))[0]?.id
for (const t of ['BUY anise 1', 'SELL anise ALL', 'PROVISION FULL', 'REPAIR', 'SAIL TO FNC', 'HIRE x']) {
  for (const [k, f] of [['B', B.fid], ['A', A.fid], ['rand', rid]]) console.log(`preview ${t.padEnd(16)} fleet=${k}:`, (await as(`select cmd.preview($1::uuid,$2,null) r`, [f, t])).slice(0, 600))
}
for (const [n, sql, a] of [
  ['standing_route_assign(B route, A fleet)', `select cmd.standing_route_assign($1::uuid,$2::uuid) r`, [bRoute, A.fid]],
  ['standing_route_pause(B route)', `select cmd.standing_route_pause($1::uuid,true) r`, [bRoute]],
  ['standing_route_delete(B route)', `select cmd.standing_route_delete($1::uuid) r`, [bRoute]],
  ['standing_route_save(B route id)', `select cmd.standing_route_save($1::uuid,'Pwned','[]'::jsonb,null,null) r`, [bRoute]],
  ['request_cancel(B request)', `select cmd.request_cancel($1::uuid) r`, [bReq]],
  ['cancel_contract(B contract)', `select cmd.cancel_contract($1::uuid) r`, [bCon ?? rid]],
  ['take_contract(B contract)', `select cmd.take_contract($1::uuid,$2::uuid,1) r`, [bCon ?? rid, A.fid]],
  ['deliver_contract(B contract)', `select cmd.deliver_contract($1::uuid) r`, [bCon ?? rid]],
  ['fail_contract(B contract)', `select cmd.fail_contract($1::uuid) r`, [bCon ?? rid]],
  ['fulfil(B contract)', `select cmd.fulfil($1::uuid,$2::uuid,1) r`, [bCon ?? rid, A.fid]],
  ['world.standing_routes() as A', `select world.standing_routes() r`, []],
  ['world.courier_contracts() as A', `select world.courier_contracts() r`, []],
  ['world.requests(port) as A', `select world.requests($1::uuid) r`, [A.portid]],
]) console.log(n.padEnd(40), (await as(sql, a)).slice(0, 330))
await db.close()
