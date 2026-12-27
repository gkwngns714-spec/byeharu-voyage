-- 0595 PROD CHECK (read only). Run before the push and after it. One statement; every function it calls is STABLE or IMMUTABLE
-- (pg_get_functiondef, public.quest_chain is IMMUTABLE and reads no table); it does NOT call world.quests.
--   before: head 0594 (or the head the lead deploys from), chain "found>sail>prices>buy>plan_route>cargo>repeat_route>fleet2>week_end",
--           places "1,2,3,4,5,6,7,8,9", old_rows 1, new_rows 0, hunk1_old 1, quests_is "s:true", readers "world.quests", probe_left 0
--   after:  head 0595, chain "found>sail>prices>buy>plan_route>fleet2>cargo>repeat_route>week_end", places as before,
--           old_rows 0, new_rows 1, hunk1_old 1 (the new comment keeps the old line's words), quests_is, chain_is and readers as before, probe_left 0
begin transaction read only;
set local statement_timeout = '15s';
with d as (select replace(pg_get_functiondef('public.quest_chain()'::regprocedure), E'\r', '') as chain,
                  $h$    (6,  'cargo',     'act'),
    (7,  'repeat_route', 'act'),
    (8,  'fleet2',    'goal'),$h$ as h_old,
                  $h$    (6,  'fleet2',    'goal'),
    (7,  'cargo',     'act'),
    (8,  'repeat_route', 'act'),$h$ as h_new,
                  $h$turns, so nothing waits behind it. ord is the step's place (0581,$h$ as h1_old)
select (select max(version) from supabase_migrations.schema_migrations) as head,
       (select string_agg(q.id, '>' order by q.ord) from public.quest_chain() q) as chain,
       (select string_agg(q.ord::text, ',' order by q.ord) from public.quest_chain() q) as places,
       (length(d.chain) - length(replace(d.chain, d.h_old, ''))) / length(d.h_old) as old_rows,
       (length(d.chain) - length(replace(d.chain, d.h_new, ''))) / length(d.h_new) as new_rows,
       (length(d.chain) - length(replace(d.chain, d.h1_old, ''))) / length(d.h1_old) as hunk1_old,
       (select p.provolatile::text || ':' || p.prosecdef::text from pg_proc p where p.oid = 'world.quests()'::regprocedure) as quests_is,
       (select p.provolatile::text || ':' || p.prosecdef::text || ':' || coalesce(p.proacl::text, '') from pg_proc p where p.oid = 'public.quest_chain()'::regprocedure) as chain_is,
       (select string_agg(n.nspname || '.' || p.proname, ', ' order by 1) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
         where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prosrc ~ 'quest_chain\s*\(') as readers,
       (select count(*) from public.players p where p.company_name in ('Casa Frota 0595', 'Casa Alheia 0595')) as probe_left
  from d;
rollback;
