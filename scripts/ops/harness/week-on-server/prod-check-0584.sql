-- 0584 PROD CHECK (read only). Run before the push and after it. One statement; every function it calls is STABLE or IMMUTABLE
-- (public.week_start, current_setting, pg_get_functiondef, to_regclass, to_regprocedure, now); it calls no function that writes.
--   before: head 0583, tbl false, door false, close false, profit false, kept false, hunk_once 1, entry 0, job 0, probe_left 0
--   after:  head 0584, tbl true (rls true, client_grants 0), door true (vol v, definer, authenticated and postgres only), close and
--           profit true (postgres only), kept true, read_vol s, entry 1, job 1 (schedule '2 15-23 * * 0', active), probe_left 0
--   THE SIZE OF THE CLOSE (the budget line of 0584): companies = living companies of people; sells_last / sells_this = their SELL rows
--   in the week ended and in this week (the rows the close reads through ledger_player_created); fleets_last = the fleets that sold in
--   the week ended (the rows the close writes).
--   AFTER A TURN (the first: Mon 28 Dec 2026 00:02 KST; 0584 went live after the 21 Dec turn) run prod-kept-0584.sql beside this one: it says what the close kept.
begin transaction read only;
set local statement_timeout = '15s';
with w as (select public.week_start(now()) as wk),
d as (select replace(pg_get_functiondef('public.client_rpc_entry_points()'::regprocedure), E'\r', '') as reg,
             replace(pg_get_functiondef('world.week_prices()'::regprocedure), E'\r', '') as rd,
             $h$      ('cmd',         'replace_lines',         'uuid, jsonb, int, jsonb'),$h$ as h,
             to_regclass('public.fleet_weeks') as tbl,
             to_regprocedure('cmd.plan_week(uuid,jsonb,bigint)') as door,
             to_regprocedure('public.close_week(timestamp with time zone,timestamp with time zone)') as cls,
             to_regprocedure('public.week_profit(uuid,timestamp with time zone,timestamp with time zone)') as prof),
s as (select count(*) filter (where l.created_at < w.wk) as sells_last, count(*) filter (where l.created_at >= w.wk) as sells_this,
             count(distinct l.fleet_id) filter (where l.created_at < w.wk) as fleets_last
        from w, public.players p join public.ledger l on l.player_id = p.id
       where not p.is_npc and l.kind = 'SELL' and l.created_at >= w.wk - interval '7 days')
select (select max(version) from supabase_migrations.schema_migrations) as head,
       w.wk as week,
       d.tbl is not null as tbl,
       (select c.relrowsecurity from pg_class c where c.oid = d.tbl) as rls,
       (select count(*) from information_schema.role_table_grants g
         where g.table_schema = 'public' and g.table_name = 'fleet_weeks' and g.grantee in ('anon', 'authenticated')) as client_grants,
       d.door is not null as door,
       (select p.provolatile::text || ':' || p.prosecdef::text || ':' || coalesce(p.proacl::text, '') from pg_proc p where p.oid = d.door) as door_is,
       d.cls is not null as close,
       (select p.provolatile::text || ':' || p.prosecdef::text || ':' || coalesce(p.proacl::text, '') from pg_proc p where p.oid = d.cls) as close_is,
       d.prof is not null as profit,
       (select p.provolatile::text || ':' || p.prosecdef::text || ':' || coalesce(p.proacl::text, '') from pg_proc p where p.oid = d.prof) as profit_is,
       d.rd like '%fleet_weeks%' as kept,
       (select p.provolatile::text || ':' || p.prosecdef::text || ':' || coalesce(p.proacl::text, '') from pg_proc p where p.oid = 'world.week_prices()'::regprocedure) as read_is,
       (length(d.reg) - length(replace(d.reg, d.h, ''))) / length(d.h) as hunk_once,
       (length(d.reg) - length(replace(d.reg, '''plan_week''', ''))) / length('''plan_week''') as entry,
       (select count(*) from cron.job j where j.jobname = 'byeharu-voyage:week-close') as job,
       (select j.schedule || ' active ' || j.active::text from cron.job j where j.jobname = 'byeharu-voyage:week-close') as job_is,
       current_setting('cron.timezone', true) as cron_tz,
       (select count(*) from public.players p where not p.is_npc and p.retired_at is null) as companies,
       s.sells_last, s.sells_this, s.fleets_last,
       (select count(*) from public.players p where p.company_name in ('Casa da Semana 0584', 'Casa Alheia 0584')) as probe_left
  from w, d, s;
rollback;
