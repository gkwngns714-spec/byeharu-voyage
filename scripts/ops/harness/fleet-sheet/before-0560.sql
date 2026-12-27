-- 0560 BEFORE (read only; one statement): prod's head, the one hunk's OLD text in the register's live body once, nothing of 0560 there,
-- what the file calls, and what its probe leans on (it founds one company at Lisbon, loads three goods, reads, sells one in a sub-block
-- rolled back, sails to the nearest harbour 150 miles off, and is rolled back whole). No game table is scanned beyond Lisbon's reach and
-- three harbours' market rows; every function called is stable or immutable.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/fleet-sheet/before-0560.sql
-- Expected: hunk 1; here false; needs true; name_free true; harbours 2 or more; goods 3.
begin transaction read only;
set local statement_timeout = '15s';
with lis as (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR'),
near as (
  select r.port_id, row_number() over (order by r.nm, r.code) as n
    from lis cross join lateral voyage.reach_from(lis.id) r join public.ports p on p.id = r.port_id and p.kind = 'HARBOUR'
   where r.nm >= 150 and public.sea_course(lis.id, r.port_id) is not null
), three as (select id as port_id from lis union all select port_id from near where n <= 2)
select (select max(version) from supabase_migrations.schema_migrations) as head, jsonb_build_object(
  'hunk', (select (length(d.def) - length(replace(d.def, h.old, ''))) / length(h.old)
             from (select replace(pg_get_functiondef('public.client_rpc_entry_points()'::regprocedure), E'\r', '') as def) d,
                  (select $t$      ('world',       'best_sales',            'uuid, uuid'),$t$ as old) h),
  'here', to_regprocedure('world.fleet_hold(uuid)') is not null,
  'needs', to_regprocedure('world.quote(uuid,uuid,numeric,text,numeric,uuid)') is not null and to_regprocedure('public.fleet_cargo_basis(uuid,text)') is not null
           and to_regprocedure('public.profit_tax(uuid,numeric,uuid)') is not null and to_regprocedure('public.culture_refuses(text,text[])') is not null
           and to_regclass('public.fleet_jobs') is not null and to_regclass('public.orders') is not null and to_regclass('public.voyages') is not null,
  'name_free', not exists (select 1 from public.players p where p.company_name = 'Casa do Porao 0560'),
  'harbours', (select count(*) from near),
  'goods', (select count(*) from (select g.id from public.goods g
                                    where g.bulk > 0
                                      and (select count(*) from public.port_goods pg join public.ports p on p.id = pg.port_id
                                            where pg.good_id = g.id and pg.port_id in (select t.port_id from three t)
                                              and not coalesce(public.culture_refuses(p.culture, g.culture_mask), false)) = 3
                                    order by g.bulk, g.code limit 3) x)) as r;
rollback;
