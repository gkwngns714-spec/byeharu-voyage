-- 0558 BEFORE-CHECK (the quiet seas rest; the test companies are closed). A PROD CHECK: read-only, ONE statement.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/quiet-seas/before.sql
-- GO when: head is 0557 (0558 is next); not_applied; every anchor count is 1 (the seven bodies are the ones the hunks were cut from);
-- fixtures 14, fixtures_pass_rule 14, fixture_accounts 0, fixture_uids 14 (public.restart_refusal reads a retirement by its auth_uid),
-- fixture_refusals 0, fixtures_busy 0; the knob seas_open_rung is 1. Then companies.sql for the 14 by name, and load.sql for the load.
begin transaction read only;
set local statement_timeout = '15s';
with fx as (
  select p.* from public.players p
   where p.id in ('064b8bfd-f819-45b0-a7fd-7569f5bdbd71', '5319b578-1e92-49a1-9831-956f16aabde8', '09af2440-e2d4-4b3d-8caa-dc93b1eb0831', '3197ed35-4528-49ff-944e-eedec65fb3b1',
                  '6528481e-9f84-42bc-bbe4-b1fad0141617', 'b6c78654-78fa-49cd-97bc-210d97e523d2', 'cbf85db2-72b6-49f8-8636-5224015ba774', 'db25f3f1-513a-41d0-8df8-e3042fc3a677',
                  '4ae0e132-d895-41de-8c76-23a62fe05038', 'f193d316-9771-44bd-9e51-423ef733aea2', '8d20db47-f220-4f21-9122-3250b3935fb7', '92a81254-965a-4036-a70f-948ff8d29ebd',
                  '8a231934-395f-4f8c-a508-3cc1ec0b079f', 'e97b40c0-1e5c-4c3a-b814-4945fb3dd2e1')),
body as (
  select f.fn, replace(pg_get_functiondef(to_regprocedure(f.fn)), E'\r', '') as def, f.anchor
    from (values
      ('public.npc_tend_route(timestamp with time zone,uuid,uuid,bigint)', '      -- 0152: A WRECK IN PORT IS TOWED (owner default, 2026-10-17) through public.tow_for — THE tow,' || E'\n'),
      ('public.npc_waiting_queue(timestamp with time zone)', E'   where sr.paused_reason = ''laid_up''\n'),
      ('public.tick_reconcile(boolean)', '    v_wait := array(select q.route_id from public.npc_waiting_queue(v_now) q where not q.overdue);   -- 0182' || E'\n'),
      ('public.cargo_ships_load(jsonb)', '       and not exists (select 1 from public.cargo_ship_aboard(c.fleet_id))' || E'\n' || '       and exists (select 1 from public.cargo_circuit_legs l' || E'\n'),
      ('public.cargo_ship_step(uuid,timestamp with time zone)', E'        return ''IDLE'';   -- 0437: a surplus ship idle at home waits for the retire; she is never sent off to a new home first\n      end if;\n'),
      ('public.tick_pirates(timestamp with time zone)', E'            where f.status <> ''SAILING'' and (f.ready_at is null or f.ready_at <= p_now)\n            order by (n.ord + v_turn) % greatest(1, v_max), n.ord loop\n'),
      ('public.tick_navy(timestamp with time zone,uuid)', E'            where f.status <> ''SAILING'' and (f.ready_at is null or f.ready_at <= p_now) and (p_only_nation is null or n.nation_id = p_only_nation)\n')
    ) f(fn, anchor))
select (select max(m.version) from supabase_migrations.schema_migrations m) as head,
       (to_regprocedure('public.fleet_rests(uuid)') is null and not exists (select 1 from public.world_config c where c.key = 'quiet_seas_enabled')) as not_applied,
       (select c.value from public.world_config c where c.key = 'seas_open_rung') as seas_open_rung,
       (select jsonb_object_agg(b.fn, case when b.def is null then -1 else (length(b.def) - length(replace(b.def, b.anchor, ''))) / length(b.anchor) end) from body b) as anchors,
       (select count(*) from fx) as fixtures,
       (select count(*) from fx where not fx.is_npc and fx.retired_at is null and fx.company_name like 'Casa %'
                                  and fx.created_at >= '2026-08-30'::timestamptz and fx.created_at < '2026-10-26'::timestamptz
                                  and not exists (select 1 from auth.users u where u.id = fx.auth_uid)) as fixtures_pass_rule,
       (select count(*) from fx join auth.users u on u.id = fx.auth_uid) as fixture_accounts,
       (select count(distinct fx.auth_uid) from fx) as fixture_uids,
       (select count(*) from fx where public.restart_refusal(fx.id, now()) is not null) as fixture_refusals,
       (select count(*) from fx join public.fleets f on f.player_id = fx.id where f.status <> 'DOCKED') as fixtures_busy,
       (select coalesce(sum(fx.ducats), 0) from fx) as fixture_coin,
       (select count(*) from fx join public.fleets f on f.player_id = fx.id) as fixture_fleets,
       (select count(*) from fx join public.ships s on s.player_id = fx.id) as fixture_ships,
       (world.stats_now()->>'total')::bigint as world_total;
commit;
