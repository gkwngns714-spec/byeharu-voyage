-- 0571 PROD CHECK 1 (read only): the hunk's anchor occurs once in the live registry body; nothing of 0571 is here yet.
begin transaction read only;
set local statement_timeout = '15s';
select (length(d) - length(replace(d, $a$      ('world',       'needs_me',              ''),$a$, ''))) / length($a$      ('world',       'needs_me',              ''),$a$) as anchor_once,
       to_regprocedure('world.quests()') is null as no_read,
       not exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = 'players' and c.column_name = 'quests_off_at') as no_column
  from (select replace(pg_get_functiondef('public.client_rpc_entry_points()'::regprocedure), E'\r', '') as d) x;
rollback;
