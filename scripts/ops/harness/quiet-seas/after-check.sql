-- 0558 AFTER-CHECK (the quiet seas rest; the test companies are closed). A PROD CHECK: read-only, ONE statement.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/quiet-seas/after-check.sql
-- AFTER THE DEPLOY (the switch still false): head 0558; applied; switch false; resting 0; closed 14 with closed_coin 1,064,975 (the sum of
--   the 14 receipts), closed_booked equal to it (what the cities' books took), fixtures_open 0, fixture_fleets 0; world_total equal to
--   before.sql's (no coin made or lost: compare the two reads; a trade in between does not move it, a bought fleet room does).
-- AFTER THE SWITCH IS LIT (the owner's; at +1, +10, +30 and +70 minutes: the hourly upkeep lays the running merchants up in its next pass):
--   by_kind: `rest` is how many of each kind have a quiet home, `rest_sailing` falls to 0 as each finishes her leg, `rest_laid_up` (the
--   merchants) rises to `rest`; `open_sailing` must NOT fall (Europe sails on); waiting_line is the laid-up merchants still asked; the
--   beat's mean and p95 over 5 minutes. WRONG: open_sailing falling, the beat rising, resting_in_line above 0. QUICK ROLLBACK: the
--   switch false (scripts/ops/harness/quiet-seas/rollback-0558.md).
begin transaction read only;
set local statement_timeout = '15s';
with fx as (
  select p.* from public.players p
   where p.id in ('064b8bfd-f819-45b0-a7fd-7569f5bdbd71', '5319b578-1e92-49a1-9831-956f16aabde8', '09af2440-e2d4-4b3d-8caa-dc93b1eb0831', '3197ed35-4528-49ff-944e-eedec65fb3b1',
                  '6528481e-9f84-42bc-bbe4-b1fad0141617', 'b6c78654-78fa-49cd-97bc-210d97e523d2', 'cbf85db2-72b6-49f8-8636-5224015ba774', 'db25f3f1-513a-41d0-8df8-e3042fc3a677',
                  '4ae0e132-d895-41de-8c76-23a62fe05038', 'f193d316-9771-44bd-9e51-423ef733aea2', '8d20db47-f220-4f21-9122-3250b3935fb7', '92a81254-965a-4036-a70f-948ff8d29ebd',
                  '8a231934-395f-4f8c-a508-3cc1ec0b079f', 'e97b40c0-1e5c-4c3a-b814-4945fb3dd2e1')),
fl as (
  select 'MERCHANT'::text as kind, nf.fleet_id, sr.paused_reason from public.npc_fleets nf left join public.standing_routes sr on sr.id = nf.route_id
  union all select 'CARGO', c.fleet_id, null from public.cargo_ships c where c.laid_up_at is null
  union all select 'PIRATE', p.fleet_id, null from public.pirate_ships p where p.laid_up_at is null
  union all select 'NAVY', n.fleet_id, null from public.navy_ships n where n.laid_up_at is null)
select now() as at,
       (select max(m.version) from supabase_migrations.schema_migrations m) as head,
       (to_regprocedure('public.fleet_rests(uuid)') is not null) as applied,
       (select c.value from public.world_config c where c.key = 'quiet_seas_enabled') as switch,
       (select c.value from public.world_config c where c.key = 'seas_open_rung') as seas_open_rung,
       (select count(*) from public.quiet_ports()) as quiet_harbours,
       (select jsonb_object_agg(x.kind, x.j) from (
          select fl.kind, jsonb_build_object(
                   'fleets', count(*),
                   'rest', count(*) filter (where public.fleet_rests(fl.fleet_id)),
                   'rest_sailing', count(*) filter (where public.fleet_rests(fl.fleet_id) and f.status in ('SAILING', 'ROUNDS')),
                   'rest_laid_up', count(*) filter (where public.fleet_rests(fl.fleet_id) and fl.paused_reason = 'laid_up'),
                   'open_sailing', count(*) filter (where not public.fleet_rests(fl.fleet_id) and f.status in ('SAILING', 'ROUNDS')),
                   'open_laid_up', count(*) filter (where not public.fleet_rests(fl.fleet_id) and fl.paused_reason = 'laid_up')) as j
            from fl join public.fleets f on f.id = fl.fleet_id group by fl.kind) x) as by_kind,
       (select count(*) from public.npc_waiting_queue(now())) as waiting_line,
       (select count(*) from public.npc_waiting_queue(now()) q where public.fleet_rests(q.fleet_id)) as resting_in_line,
       (select jsonb_build_object('beats', count(*), 'mean_ms', round(avg(b.ms)), 'p95_ms', round((percentile_cont(0.95) within group (order by b.ms))::numeric))
          from public.arrivals_beats b where b.at > now() - interval '5 minutes') as beat,
       (select count(*) from public.company_retirements c join fx on fx.id = c.player_id) as closed,
       (select coalesce(sum((c.receipt->>'ducats')::bigint), 0) from public.company_retirements c join fx on fx.id = c.player_id) as closed_coin,
       (select coalesce(sum(t.ducats), 0) from public.treasury_flows t join fx on fx.id = t.player_id where t.kind = 'COMPANY_CLOSED') as closed_booked,
       (select count(*) from fx where fx.retired_at is null or fx.ducats <> 0) as fixtures_open,
       (select count(*) from fx join public.fleets f on f.player_id = fx.id) as fixture_fleets,
       (world.stats_now()->>'total')::bigint as world_total;
commit;
