-- before-0606.sql: READ ONLY, one select inside a read-only transaction (supabase db query --linked -f). Run BEFORE the push of 0606.
-- Expect: head 20260818000605; applied false; each anchor 1 (the two hunks of world.route_legs are written against the body
-- production serves); callers 0 (no function calls the read, so no job, beat or merchant plan can be touched); needs true (the
-- functions the hunks call are there); stable 's' (the read is STABLE, as its client grant expects).
begin transaction read only;
set local statement_timeout = '15s';
select
  (select max(version) from supabase_migrations.schema_migrations) as head,
  to_regprocedure('world.trip_laden(jsonb,numeric)') is not null as applied,
  (select (length(d.def) - length(replace(d.def, E'  v_needs  jsonb;                  -- public.supply_needs, by each distinct length\n', '')))
          / length(E'  v_needs  jsonb;                  -- public.supply_needs, by each distinct length\n')) as anchor_1,
  (select (length(d.def) - length(replace(d.def, E'      ''days'', case when v_nm > 0 then round(v_nm / v_speed / 24, 2) end,\n', '')))
          / length(E'      ''days'', case when v_nm > 0 then round(v_nm / v_speed / 24, 2) end,\n')) as anchor_2,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
      and p.oid <> 'world.route_legs(uuid,jsonb)'::regprocedure and p.prosrc ~ 'route_legs\s*\(') as callers,
  to_regprocedure('world.trip_leg(jsonb,jsonb,numeric,boolean,numeric)') is not null and to_regprocedure('world.trip_stow(jsonb,numeric,numeric)') is not null
    and to_regprocedure('world.trip_hulls(uuid)') is not null and to_regprocedure('world.trip_stop_seconds()') is not null
    and to_regprocedure('voyage.fleet_speed_parts(uuid,boolean)') is not null as needs,
  (select p.provolatile from pg_proc p where p.oid = 'world.route_legs(uuid,jsonb)'::regprocedure) as stable
from (select replace(pg_get_functiondef('world.route_legs(uuid,jsonb)'::regprocedure), E'\r', '') as def) d;
commit;
