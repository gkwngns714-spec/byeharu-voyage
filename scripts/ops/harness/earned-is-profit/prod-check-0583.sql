-- 0583 PROD CHECK (read only). Run before the push and after it. One statement; it calls no function of the game.
--   before: head 0582, recut false, vol s, definer true, acl authenticated and postgres only, entry 1, probe_left 0
--   after:  head 0583, recut true,  the rest the same
begin transaction read only;
set local statement_timeout = '15s';
with d as (select 'world.week_prices()'::regprocedure as fn)
select (select max(version) from supabase_migrations.schema_migrations) as head,
       replace(pg_get_functiondef(d.fn), E'\r', '') like '%trip_net%' as recut,
       (select p.provolatile::text from pg_proc p where p.oid = d.fn) as vol,
       (select p.prosecdef from pg_proc p where p.oid = d.fn) as definer,
       (select p.proacl::text from pg_proc p where p.oid = d.fn) as acl,
       (length(replace(pg_get_functiondef('public.client_rpc_entry_points()'::regprocedure), E'\r', ''))
          - length(replace(replace(pg_get_functiondef('public.client_rpc_entry_points()'::regprocedure), E'\r', ''), '''week_prices''', ''))) / length('''week_prices''') as entry,
       (select count(*) from public.players p where p.company_name = 'Casa da Semana 0583') as probe_left
  from d;
rollback;
