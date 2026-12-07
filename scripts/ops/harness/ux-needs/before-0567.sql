-- 0567 BEFORE (read only; one statement): prod is at the head before it, the hunk's OLD text is in its live body once, nothing of 0567 is
-- there, and what the file's probe leans on is so (the probe founds two companies at Lisbon, loads and unloads 5 of a Lisbon good, writes
-- its own orders, a job, a voyage, a choice at sea, a Storage line and a land party's row, lights land_enabled for itself, and is rolled back).
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/ux-needs/before-0567.sql
-- Expected: head = the migration before 0567 in the chain; hunk 1; here false; names_free true; lisbon_goods >= 1; harbours >= 2;
-- storage_cap > 0; leans true. `lit`: the switches the read's items depend on (a dark one has no rows, so no item of its kind).
begin transaction read only;
select (select max(version) from supabase_migrations.schema_migrations) as head, jsonb_build_object(
  'hunk', (select (length(d) - length(replace(d, $t$      ('world',       'away_report',           ''),$t$, ''))) / length($t$      ('world',       'away_report',           ''),$t$)
             from (select replace(pg_get_functiondef('public.client_rpc_entry_points()'::regprocedure), E'\r', '') d) q),
  'here', to_regprocedure('world.needs_me()') is not null,
  'names_free', not exists (select 1 from public.players p where p.company_name in ('Casa Aviso 0567', 'Casa Alheia 0567')),
  'lisbon_goods', (select count(*) from public.port_goods pg join public.ports p on p.id = pg.port_id where p.code = 'LIS' and p.kind = 'HARBOUR'),
  'harbours', (select count(*) from public.ports p where p.kind = 'HARBOUR'),
  'storage_cap', (select public.storage_cap(p.id) from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR'),
  'leans', to_regprocedure('public.fleet_state(uuid)') is not null and to_regclass('public.fleet_jobs') is not null
           and to_regclass('public.sea_choices') is not null and to_regclass('public.land_parties') is not null
           and to_regprocedure('public.land_on()') is not null and to_regprocedure('public.land_progress(uuid,timestamp with time zone)') is not null
           and to_regprocedure('public.storage_cap(uuid)') is not null and to_regprocedure('public.storage_used(uuid,uuid)') is not null
           and to_regprocedure('public.fleet_load(uuid,text,numeric,numeric)') is not null and to_regprocedure('public.storage_put(uuid,uuid,uuid,numeric,numeric)') is not null
           and to_regprocedure('cmd.assume_identity(uuid)') is not null,
  'lit', (select jsonb_object_agg(c.key, c.value) from public.world_config c
           where c.key in ('fleet_jobs_enabled', 'land_enabled', 'sea_choices_enabled', 'standing_routes_enabled', 'wreck_sells_enabled')),
  'beat_ms', (select round(avg(b.ms)) from public.arrivals_beats b where b.at > now() - interval '5 minutes')) as r;
rollback;
