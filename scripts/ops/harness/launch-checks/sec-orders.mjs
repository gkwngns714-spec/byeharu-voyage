// Targeted: the order grammar against B's fleet from A (cmd.issue / preview / issue_lines / clear / cancel_at / sea_order / set_ship_role / move_ship ...). Reports result + whether B's rows changed.
import { setup, asRole, UA, UB } from './sec-lib.mjs'
const { db, q, A, B } = await setup()
const SENT = Symbol('rb')
const bh = async (tx) => (await tx.query(`select md5(coalesce((select string_agg(x::text,'|' order by x::text) from (select * from public.orders where fleet_id=$1 union all select id, null,null,null,null,null,null,null,null,null,null,null,null,null,null,null from public.fleets where false) x),'') || (select f::text from public.fleets f where id=$1) || coalesce((select string_agg(s::text,'|') from public.ships s where fleet_id=$1),'') || (select ducats::text from public.players where id=$2) || coalesce((select string_agg(v::text,'|') from public.voyages v where fleet_id=$1),'')) h`, [B.fid, B.pid])).rows[0].h
const bs = (await q(`select id from public.ships where fleet_id=$1`, [B.fid]))[0].id
const bo = (await q(`select id from public.orders where fleet_id=$1 order by seq limit 1`, [B.fid]))[0]?.id
const cases = [
  ['cmd.issue BUY', `select cmd.issue($1::uuid,'BUY anise 1') r`, [B.fid]],
  ['cmd.issue PROVISION', `select cmd.issue($1::uuid,'PROVISION FULL') r`, [B.fid]],
  ['cmd.issue SELL', `select cmd.issue($1::uuid,'SELL anise ALL') r`, [B.fid]],
  ['cmd.issue CLEAR', `select cmd.issue($1::uuid,'CLEAR') r`, [B.fid]],
  ['cmd.issue CANCEL', `select cmd.issue($1::uuid,'CANCEL 1') r`, [B.fid]],
  ['cmd.issue SAIL', `select cmd.issue($1::uuid,'SAIL TO FNC',null,$2::jsonb) r`, [B.fid, JSON.stringify((await q(`select proof.course('LIS','FNC') c`))[0].c)]],
  ['cmd.preview BUY', `select cmd.preview($1::uuid,'BUY anise 1',null) r`, [B.fid]],
  ['cmd.preview SELL', `select cmd.preview($1::uuid,'SELL anise ALL',null) r`, [B.fid]],
  ['cmd.clear', `select cmd.clear($1::uuid,true) r`, [B.fid]],
  ['cmd.clear(false)', `select cmd.clear($1::uuid,false) r`, [B.fid]],
  ['cmd.cancel_at', `select cmd.cancel_at($1::uuid,1) r`, [B.fid]],
  ['cmd.queue', `select cmd.queue($1::uuid) r`, [B.fid]],
  ['cmd.rename_fleet', `select cmd.rename_fleet($1::uuid,'Pwnedfleet') r`, [B.fid]],
  ['cmd.set_ship_role', `select cmd.set_ship_role($1::uuid,'cargo') r`, [bs]],
  ['cmd.move_ship', `select cmd.move_ship($1::uuid,$2::uuid,'x') r`, [bs, A.fid]],
  ['cmd.augment_fitting', `select cmd.augment_fitting($1::uuid,'x','y',1) r`, [bs]],
  ['cmd.trade_basket', `select cmd.trade_basket($1::uuid,'[]'::jsonb,null) r`, [B.fid]],
  ['cmd.trade_each', `select cmd.trade_each($1::uuid,'[]'::jsonb,null,false) r`, [B.fid]],
  ['cmd.issue_lines', `select cmd.issue_lines($1::uuid,'[{"text":"CLEAR"}]'::jsonb,null) r`, [B.fid]],
  ['cmd.tow', `select cmd.tow($1::uuid,1) r`, [B.fid]],
  ['cmd.make_ready', `select cmd.make_ready($1::uuid,'{}'::text[],false) r`, [B.fid]],
  ['cmd.set_fleet_job', `select cmd.set_fleet_job($1::uuid,'best','{}'::jsonb) r`, [B.fid]],
  ['cmd.clear_fleet_job', `select cmd.clear_fleet_job($1::uuid) r`, [B.fid]],
  ['cmd.start_fleet_job', `select cmd.start_fleet_job($1::uuid) r`, [B.fid]],
  ['cmd.bring_home', `select cmd.bring_home($1::uuid,$2::uuid) r`, [B.fid, A.fid]],
  ['cmd.sea_order', `select cmd.sea_order($1::uuid,'x','y') r`, [B.fid]],
  ['cmd.sell_stored', `select cmd.sell_stored($1::uuid,(select id from public.goods limit 1),1,false) r`, [B.fid]],
  ['cmd.move_cargo', `select cmd.move_cargo($1::uuid,$2::uuid,(select id from public.goods limit 1),1) r`, [B.fid, A.fid]],
  ['cmd.attack(A->B)', `select cmd.attack($1::uuid,$2::uuid,1) r`, [A.fid, B.fid]],
  ['cmd.attack(B->A)', `select cmd.attack($1::uuid,$2::uuid,1) r`, [B.fid, A.fid]],
  ['cmd.standing_route_assign(B route -> A fleet)', `select cmd.standing_route_assign((select id from public.standing_routes where player_id=$1),$2::uuid) r`, [B.pid, A.fid]],
  ['cmd.standing_route_assign(A route -> B fleet)', `select cmd.standing_route_assign((select id from public.standing_routes where player_id=$1),$2::uuid) r`, [A.pid, B.fid]],
  ['cmd.standing_route_pause(B route)', `select cmd.standing_route_pause((select id from public.standing_routes where player_id=$1),true) r`, [B.pid]],
  ['cmd.standing_route_delete(B route)', `select cmd.standing_route_delete((select id from public.standing_routes where player_id=$1)) r`, [B.pid]],
  ['cmd.standing_route_save(B route id, rename)', `select cmd.standing_route_save((select id from public.standing_routes where player_id=$1),'Pwned','[]'::jsonb,null,null) r`, [B.pid]],
  ['cmd.request_cancel(B request)', `select cmd.request_cancel((select id from public.market_requests where player_id=$1 limit 1)) r`, [B.pid]],
  ['cmd.cancel_contract(B contract)', `select cmd.cancel_contract((select id from public.courier_contracts where poster_id=$1 limit 1)) r`, [B.pid]],
  ['cmd.take_contract(B contract)', `select cmd.take_contract((select id from public.courier_contracts where poster_id=$1 limit 1),$2::uuid,1) r`, [B.pid, A.fid]],
  ['cmd.pay_fine(B fleet)', `select cmd.pay_fine($1::uuid,1) r`, [B.fid]],
  ['cmd.donate(B)', `select cmd.donate($1::uuid,1) r`, [A.portid]],
  ['cmd.battle_end(B fleet id as battle)', `select cmd.battle_end($1::uuid) r`, [B.fid]],
  ['cmd.battle_stance(B fleet)', `select cmd.battle_stance($1::uuid,'hold') r`, [B.fid]],
  ['cmd.raid_order(B fleet)', `select cmd.raid_order($1::uuid,'x') r`, [B.fid]],
  ['cmd.round_send(B fleet)', `select cmd.round_send($1::uuid,'x','{}'::jsonb) r`, [B.fid]],
  ['cmd.round_home(B fleet)', `select cmd.round_home($1::uuid) r`, [B.fid]],
  ['cmd.artifact_report', `select cmd.artifact_report($1::uuid) r`, [B.fid]],
  ['cmd.armada_form(B fleet)', `select cmd.armada_form(jsonb_build_array($1::text),'x') r`, [B.fid]],
  ['cmd.armada_sail', `select cmd.armada_sail($1::uuid,'x','{}'::jsonb,false,false) r`, [B.fid]],
  ['cmd.armada_disband', `select cmd.armada_disband($1::uuid) r`, [B.fid]],
  ['cmd.buy_starter(B fleet)', `select cmd.buy_starter($1::uuid,(select id from public.goods limit 1),'x') r`, [B.fid]],
  ['cmd.launch_hull', `select cmd.launch_hull($1::uuid,'barca') r`, [A.portid]],
  ['cmd.sea_choose', `select cmd.sea_choose($1::uuid,'x') r`, [B.fid]],
  ['cmd.divert(B fleet)', `select cmd.divert($1::uuid,$2::uuid,'{}'::jsonb,'{}'::jsonb) r`, [B.fid, A.portid]],
  ['cmd.fail_contract', `select cmd.fail_contract($1::uuid) r`, [B.fid]],
]
const rows = []
for (const [name, sql, args] of cases) {
  for (const role of ['authenticated', 'anon']) {
    let rec = { name, role }
    try {
      await db.transaction(async (tx) => {
        await tx.query('reset role'); const h0 = await bh(tx)
        await asRole(tx, role, role === 'anon' ? null : UA); await tx.query('savepoint s')
        try { const x = (await tx.query(sql, args.map((a) => a ?? null))).rows[0]; rec.res = JSON.stringify(x?.r).slice(0, 140) } catch (e) { rec.err = `${e.code} ${e.message.slice(0, 100)}`; await tx.query('rollback to savepoint s') }
        await tx.query('reset role'); rec.bChanged = h0 !== (await bh(tx)); throw SENT
      })
    } catch (e) { if (e !== SENT) rec.err = 'harness ' + e.message.slice(0, 100) }
    rows.push(rec)
  }
}
for (const r of rows) console.log((r.bChanged ? 'CHANGED ' : 'ok      ') + r.role.padEnd(13) + r.name.padEnd(46) + (r.err ? 'ERR ' + r.err : 'RES ' + r.res))
await db.close()
