-- 0562 BEFORE (read only; one statement): prod is at the head before it, the hunk's OLD text is in its live body once, nothing of 0562 is
-- there, and what the file's probe leans on is so (the probe founds two companies at Lisbon, gives one a second fleet with a hull, loads 20
-- of a Lisbon good, keeps 5 + 30 units in Lisbon's Storage, moves cargo between the two fleets, and is rolled back).
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/ux-cargo/before-0562.sql
-- Expected: head = the migration before 0562 in the chain; hunk 1; here false; names_free true; lisbon_goods >= 2; harbours >= 2;
-- fleet_max >= 2 (a new company may keep the probe's second fleet); storage_room >= 35 tons; movers true.
begin transaction read only;
set local statement_timeout = '15s';
select (select max(version) from supabase_migrations.schema_migrations) as head, jsonb_build_object(
  'hunk', (select (length(d) - length(replace(d, $t$      ('cmd',         'sell_stored',           'uuid, uuid, numeric, boolean'),$t$, ''))) / length($t$      ('cmd',         'sell_stored',           'uuid, uuid, numeric, boolean'),$t$)
             from (select replace(pg_get_functiondef('public.client_rpc_entry_points()'::regprocedure), E'\r', '') d) q),
  'here', to_regprocedure('world.cargo()') is not null or to_regprocedure('cmd.move_cargo(uuid,uuid,uuid,numeric)') is not null
          or to_regprocedure('public.cargo_move_for(uuid,uuid,uuid,uuid,numeric)') is not null,
  'names_free', not exists (select 1 from public.players p where p.company_name in ('Casa Carga 0562', 'Casa Alheia 0562')),
  'lisbon_goods', (select count(*) from public.port_goods pg join public.ports p on p.id = pg.port_id where p.code = 'LIS' and p.kind = 'HARBOUR'),
  'harbours', (select count(*) from public.ports p where p.kind = 'HARBOUR'),
  'fleet_max', public.wc_int('fleet_max'),
  'fleet_room_lit', public.fleet_room_on(),
  'storage_room', (select public.storage_cap(p.id) from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR'),
  'movers', to_regprocedure('public.fleet_load(uuid,text,numeric,numeric)') is not null and to_regprocedure('public.fleet_unload(uuid,text,numeric)') is not null
            and to_regprocedure('public.fleet_alongside(uuid)') is not null and to_regprocedure('world.price_terms(uuid)') is not null
            and to_regprocedure('world.price_sides(numeric,numeric,numeric,numeric)') is not null
            and to_regprocedure('cmd.sell_stored(uuid,uuid,numeric,boolean)') is not null) as r;
rollback;
