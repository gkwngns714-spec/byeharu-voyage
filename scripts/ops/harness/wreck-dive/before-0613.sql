-- before-0613.sql: READ ONLY, one select inside a read-only transaction (supabase db query --linked -f). Run BEFORE the push of 0613.
-- Expect: head 20260818000612; applied false; depart 1, settle 1, entry 1 (each hunk is written against the body production serves);
-- needs true; storm_only true (0486's old wreck is not met); after_sales 6; ships_separate: whichever production holds (a figure).
begin transaction read only;
set local statement_timeout = '15s';
select
  (select max(version) from supabase_migrations.schema_migrations) as head,
  to_regclass('public.wrecks') is not null or exists (select 1 from public.world_config c where c.key = 'wreck_dive_enabled') as applied,
  (select (length(d.def) - length(replace(d.def, $a$    perform public.sea_choice_plan(v_voyage, p_at);   -- 0486: does this long trip meet a storm, a wreck or a strange sail? (dark: one knob read; never raises)
$a$, ''))) / length($a$    perform public.sea_choice_plan(v_voyage, p_at);   -- 0486: does this long trip meet a storm, a wreck or a strange sail? (dark: one knob read; never raises)
$a$)
     from (select replace(pg_get_functiondef('voyage.depart(uuid,jsonb,uuid,uuid,timestamp with time zone)'::regprocedure), E'\r', '') as def) d) as depart,
  (select (length(d.def) - length(replace(d.def, $a$      perform public.sea_choice_settle(v.id);
$a$, ''))) / length($a$      perform public.sea_choice_settle(v.id);
$a$)
     from (select replace(pg_get_functiondef('voyage.settle(uuid,timestamp with time zone)'::regprocedure), E'\r', '') as def) d) as settle,
  (select (length(d.def) - length(replace(d.def, $a$      ('cmd',         'land_stores',           'uuid, boolean'),$a$, ''))) / length($a$      ('cmd',         'land_stores',           'uuid, boolean'),$a$)
     from (select replace(pg_get_functiondef('public.client_rpc_entry_points()'::regprocedure), E'\r', '') as def) d) as entry,
  to_regprocedure('public.storm_ready(uuid)') is not null and to_regprocedure('public.fleet_load(uuid,text,numeric,numeric)') is not null
    and to_regprocedure('public.fleet_free_hold(uuid)') is not null and to_regprocedure('public.fleet_stock_at_cost(uuid)') is not null
    and to_regprocedure('public.ship_base(uuid)') is not null and to_regprocedure('cmd.land_stores(uuid,boolean)') is not null as needs,
  (select c.value from public.world_config c where c.key = 'sea_choices_storm_only') as storm_only,
  (select c.value from public.world_config c where c.key = 'sea_choices_after_sales') as after_sales,
  (select c.value from public.world_config c where c.key = 'ship_stores_separate') as ships_separate;
commit;
