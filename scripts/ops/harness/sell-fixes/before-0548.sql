-- 0548 BEFORE (read only; one statement): prod is at 0547, the hunk's OLD text is in its live body once, nothing of 0548 is there, and what the
-- file's probe leans on at Lisbon is so (the probe founds two companies, keeps 30 Sea Coal and 5 of another good in Lisbon's Storage, sells from
-- it, and is rolled back).
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/sell-fixes/before-0548.sql
-- Expected: head 20260818000547; hunk 1; here false; names_free true; coal_at_lisbon true; storage_room >= 35 tons; when treasury_lit, lisbon_purse far above 1,000.
begin transaction read only;
set local statement_timeout = '15s';
select (select max(version) from supabase_migrations.schema_migrations) as head, jsonb_build_object(
  'hunk', (select (length(d) - length(replace(d, $t$      ('cmd',         'start_fleet_job',       'uuid'),$t$, ''))) / length($t$      ('cmd',         'start_fleet_job',       'uuid'),$t$)
             from (select replace(pg_get_functiondef('public.client_rpc_entry_points()'::regprocedure), E'\r', '') d) q),
  'here', to_regprocedure('cmd.sell_stored(uuid,uuid,numeric,boolean)') is not null or to_regprocedure('public.storage_sale_for(uuid,uuid,uuid,numeric)') is not null,
  'names_free', not exists (select 1 from public.players p where p.company_name in ('Casa Armazem 0548', 'Casa Vazia 0548')),
  'coal_at_lisbon', exists (select 1 from public.port_goods pg join public.goods g on g.id = pg.good_id join public.ports p on p.id = pg.port_id
                             where p.code = 'LIS' and p.kind = 'HARBOUR' and g.code = 'coal'),
  'storage_room', (select public.storage_cap(p.id) from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR'),
  'treasury_lit', public.city_treasury_on(),
  'lisbon_purse', (select public.treasury_balance(p.id) from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR')) as r;
rollback;
