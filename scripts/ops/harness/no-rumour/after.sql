-- 0607 (Saturday's rumour goes), AFTER the deploy: once at +1 minute, and once after the next Monday 00:00 Korean time (the turn).
-- Read-only, one statement, no volatile function, no game table but public.price_weeks (one row a week).
-- WANTED: head 20260818000607 or later; turn_as_before_0599 and news_as_before_0599 true (the two bodies are byte for byte the ones
--   before 0599); rumour_left 0 (no function, knob, news kind or column names it); weeks_columns week_start,turned_at,ended_at,pairs,news;
--   events_knobs 6 and events_functions 3 (what 0599 gave the events stands); served_keys ["items", "on", "week"];
--   standing: the week of the list standing now, when it was turned and how many news lines it told (after Monday's turn: this
--   week's Monday, turned within a minute or two of 00:00 Korean time, 0 to 2 lines); drift_failed_1h 0 (the drift job carries the turn).
-- A FAIL is not rolled back by a switch (there is none): the forward rollback is 0599's section D again (see the migration's header).
begin transaction read only;
set local statement_timeout = '15s';
select (select max(version) from supabase_migrations.schema_migrations) as head,
       md5(replace(pg_get_functiondef('public.week_turn(timestamp with time zone)'::regprocedure), E'\r', '')) = '0d3358033642436cab05221aad23e5e1' as turn_as_before_0599,
       md5(replace(pg_get_functiondef('world.week_news()'::regprocedure), E'\r', '')) = '122a2de793fc741a7aa24dbe62ba963d' as news_as_before_0599,
       (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'cmd', 'world', 'voyage') and (p.proname ~* 'rumour' or p.prosrc ~* 'rumour'))
         + (select count(*) from public.world_config c where c.key ~* 'rumour') + (select count(*) from public.news_kinds k where k.kind ~* 'rumour')
         + (select count(*) from information_schema.columns c where c.table_schema = 'public' and c.table_name = 'price_weeks' and c.column_name = 'rumours') as rumour_left,
       (select string_agg(a.attname, ',' order by a.attnum) from pg_attribute a where a.attrelid = 'public.price_weeks'::regclass and a.attnum > 0 and not a.attisdropped) as weeks_columns,
       (select count(*) from public.world_config c where c.key in ('world_event_lead_seconds', 'world_event_hours', 'world_event_kinds', 'world_event_houses', 'world_event_want_cap_pct', 'world_event_want_min_units')) as events_knobs,
       (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('event_seller', 'event_part_fit', 'quote_span')) as events_functions,
       (select jsonb_agg(k order by k) from jsonb_object_keys(world.week_news()) k) as served_keys,
       (select jsonb_build_object('week', w.week_start, 'turned_at', w.turned_at, 'pairs', w.pairs, 'news', jsonb_array_length(w.news)) from public.price_weeks w where w.ended_at is null order by w.week_start desc limit 1) as standing,
       (select count(*) from cron.job_run_details d join cron.job j on j.jobid = d.jobid where j.jobname = 'byeharu-voyage:drift' and d.status = 'failed' and d.start_time > now() - interval '1 hour') as drift_failed_1h;
rollback;
