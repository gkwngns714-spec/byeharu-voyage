-- 0582 PROD CHECK (read only). Run before the push and after it. One statement; every function it calls is STABLE.
--   before: head 0581, door false, hunk_once 1, codes three harbours, c12 c13 c32 true (the probe's scene has its drawn courses)
--   after:  head 0582, door true, vol v, definer true, acl authenticated and postgres only, entry 1, hunk_once 1, probe_left 0
begin transaction read only;
set local statement_timeout = '15s';
with here as (select id from public.ports where code = 'LIS'),
q as (
  select r.port_id, p.code, row_number() over (order by r.nm) as n
    from voyage.reach_from((select id from here)) r join public.ports p on p.id = r.port_id
   where r.port_id <> (select id from here) and public.sea_course((select id from here), r.port_id) is not null
   order by r.nm limit 3),
d as (select to_regprocedure('cmd.replace_lines(uuid,jsonb,integer,jsonb)') as door,
             replace(pg_get_functiondef('public.client_rpc_entry_points()'::regprocedure), E'\r', '') as reg,
             $h$      ('cmd',         'issue_lines',           'uuid, jsonb, int'),$h$ as h)
select (select max(version) from supabase_migrations.schema_migrations) as head,
       d.door is not null as door,
       (select p.provolatile::text from pg_proc p where p.oid = d.door) as vol,
       (select p.prosecdef from pg_proc p where p.oid = d.door) as definer,
       (select p.proacl::text from pg_proc p where p.oid = d.door) as acl,
       (select p.proconfig::text from pg_proc p where p.oid = d.door) as cfg,
       (length(d.reg) - length(replace(d.reg, 'replace_lines', ''))) / length('replace_lines') as entry,
       (length(d.reg) - length(replace(d.reg, d.h, ''))) / length(d.h) as hunk_once,
       (select string_agg(q.code, ',' order by q.n) from q) as codes,
       public.sea_course((select port_id from q where n = 1), (select port_id from q where n = 2)) is not null as c12,
       public.sea_course((select port_id from q where n = 1), (select port_id from q where n = 3)) is not null as c13,
       public.sea_course((select port_id from q where n = 3), (select port_id from q where n = 2)) is not null as c32,
       (select count(*) from public.players p where p.company_name in ('Casa Rumo 0582', 'Casa Alheia 0582')) as probe_left
  from d;
rollback;
