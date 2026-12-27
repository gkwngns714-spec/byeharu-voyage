-- 0566 BEFORE (read only; one statement): the hunk's OLD text is in the live body of public.client_rpc_entry_points once, nothing of
-- 0566 is there, the probe's name is free, the three verbs and the readings the door asks are as the file was written against, and
-- what Make ready would look at today (how many player fleets lie docked, how many of them are short of hands).
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/ux-send/before-0566.sql
-- Expected: head = 20260818000565 (0565, costs+tax, live since 2026-12-08); hunk_entry 1; here false; name_free true; verbs true; readings true;
-- docked / short: small counts (a company holds a handful of fleets); beat_ms as the gate's.
begin transaction read only;
set local statement_timeout = '15s';
select (select max(version) from supabase_migrations.schema_migrations) as head, jsonb_build_object(
  'hunk_entry', (select (length(d) - length(replace(d, $t$      ('world',       'trip_cost',             'uuid, jsonb'),$t$, ''))) / length($t$      ('world',       'trip_cost',             'uuid, jsonb'),$t$)
                   from (select replace(pg_get_functiondef('public.client_rpc_entry_points()'::regprocedure), E'\r', '') d) q),
  'here', to_regprocedure('cmd.make_ready(uuid,text[],boolean)') is not null or to_regprocedure('world.course_risk(text[])') is not null,
  'name_free', not exists (select 1 from public.players p where p.company_name = 'Casa Pronta 0566'),
  'verbs', to_regprocedure('cmd.do_hire(uuid,jsonb)') is not null and to_regprocedure('cmd.do_provision(uuid,jsonb)') is not null
           and to_regprocedure('cmd.do_repair(uuid,jsonb)') is not null and to_regprocedure('voyage.settle(uuid,timestamptz)') is not null
           and to_regprocedure('cmd.refusal_caught(text,text)') is not null and to_regprocedure('cmd.fixes(text,uuid)') is not null,
  'readings', to_regprocedure('public.fleet_crew_shortfall(uuid)') is not null and to_regprocedure('public.fleet_repair_due(uuid,numeric)') is not null
              and to_regprocedure('public.fleet_state(uuid)') is not null and to_regprocedure('public.wreck_order_refusal(uuid,text)') is not null
              and to_regprocedure('public.hq_course_risk(text[])') is not null,
  'docked', (select count(*) from public.fleets f join public.players p on p.id = f.player_id where not p.is_npc and f.status = 'DOCKED'),
  'short', (select count(*) from public.fleets f join public.players p on p.id = f.player_id
             where not p.is_npc and f.status = 'DOCKED'
               and exists (select 1 from public.ships s join public.ship_classes c on c.id = s.class_id where s.fleet_id = f.id and s.crew < c.crew_required)),
  'beat_ms', (select round(avg(b.ms)) from public.arrivals_beats b where b.at > now() - interval '5 minutes')) as r;
rollback;
