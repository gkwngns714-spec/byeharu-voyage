-- 0594 PROD CHECK (read only). Run before the push, right after it, and once more after the next history run (minutes 12, 27, 42, 57).
--   One statement; it calls no function but to_reg*, has_function_privilege and the STABLE public.week_start and public.wc_int.
--   before:      head 20260818000593; marks 0 (history_mark has none of the three columns); board_on true; rows_this_week about 880 under the old
--                measure (read, not judged); read_stable true; settle_private true; probe_left 0.
--   after:       head 20260818000594; marks 3; rows_all 0 (the old measure's rows are out; the first run has not come yet);
--                through null, since null, whole {}; read_stable true; settle_private true; probe_left 0.
--   after a run: rows_this_week = the houses on the board (about 880), rows_sold = the houses that sold in the counted window;
--                through within 25 minutes of now; since = the later of this week's start and the first run less retention_hours;
--                week_whole true only when since is at or before week_start (deployed within retention_hours after a Monday 00:00
--                Korean time turn), else the place is first told after the next turn; last_run_houses is the job's own receipt
--                ({week, written, new, removed, since, again, whole, ms}): again true on the first run only, ms to be read against the beat.
begin transaction read only;
set local statement_timeout = '15s';
select (select max(version) from supabase_migrations.schema_migrations) as head,
       (select count(*) from information_schema.columns c
         where c.table_schema = 'public' and c.table_name = 'history_mark' and c.column_name in ('houses_through', 'houses_since', 'houses_whole')) as marks,
       (select c.value from public.world_config c where c.key = 'houses_board_enabled') as board_on,
       public.wc_int('npc_retention_hours') as retention_hours,
       public.week_start(now()) as week_start,
       to_jsonb(m) ->> 'houses_through' as through,
       to_jsonb(m) ->> 'houses_since' as since,
       to_jsonb(m) -> 'houses_whole' as whole,
       coalesce((to_jsonb(m) ->> 'houses_since')::timestamptz <= public.week_start(now()), false) as week_whole,
       (select count(*) from public.houses_week) as rows_all,
       (select count(*) from public.houses_week w where w.week = (public.week_start(now()) at time zone 'Asia/Seoul')::date) as rows_this_week,
       (select count(*) from public.houses_week w where w.week = (public.week_start(now()) at time zone 'Asia/Seoul')::date and w.net <> 0) as rows_sold,
       (select count(*) from public.npc_houses) as merchant_houses,
       (select p.provolatile = 's' from pg_proc p where p.oid = 'world.houses_week()'::regprocedure) as read_stable,
       not has_function_privilege('authenticated', 'public.houses_week_settle(timestamp with time zone)', 'execute')
         and not has_function_privilege('anon', 'world.houses_week()', 'execute') as settle_private,
       (select r.receipt -> 'phases' -> 'houses' from public.history_runs r order by r.at desc limit 1) as last_run_houses,
       (select r.ms from public.history_runs r order by r.at desc limit 1) as last_run_ms,
       (select count(*) from public.players p where p.company_name in ('Casa da Corrida 0594', 'Mercador Um 0594', 'Mercador Dois 0594')) as probe_left
  from public.history_mark m;
rollback;
