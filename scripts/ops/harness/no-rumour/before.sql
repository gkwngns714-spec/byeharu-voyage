-- 0607 (Saturday's rumour goes), BEFORE the deploy, at head 0606. Read-only, one statement, no volatile function, no game table but
-- public.price_weeks (one row a week), public.world_config, public.news_kinds and ONE pass over public.world_news (`news_rows_est` says
-- how many rows that is; it is the same look the file's own guard takes).
-- WANTED, or the file refuses and nothing is deployed:
--   head 20260818000606; switch false; weeks_with_rumour 0; rumour_news 0 (a rumour was never told);
--   turn_is_0599 and news_is_0599 true (the two live bodies are the ones 0607's hunks were cut from: each hunk is in them once);
--   functions 4, knobs 4, kinds 3, column true (0599 is whole); column_readers 0 (nothing but the bodies above reads the column);
--   other_readers: the functions that name "rumour" today. Wanted exactly: public.week_rumour, public.week_rumour_at,
--   public.week_rumour_close, public.week_rumour_on, public.week_turn, world.week_news. Any other name: do not deploy, say so.
begin transaction read only;
set local statement_timeout = '15s';
select (select max(version) from supabase_migrations.schema_migrations) as head,
       public.wc('week_rumour_enabled') as switch,
       (select count(*) from public.price_weeks w where w.rumours is not null) as weeks_with_rumour,
       (select count(*) from public.price_weeks) as weeks,
       (select c.reltuples::bigint from pg_class c where c.oid = 'public.world_news'::regclass) as news_rows_est,
       (select count(*) from public.world_news n where n.kind in ('WEEK_RUMOUR', 'WEEK_RUMOUR_HELD', 'WEEK_RUMOUR_FAILED')) as rumour_news,
       md5(replace(pg_get_functiondef('public.week_turn(timestamp with time zone)'::regprocedure), E'\r', '')) = '9056126f3b6b39a63795d765741e0e79' as turn_is_0599,
       md5(replace(pg_get_functiondef('world.week_news()'::regprocedure), E'\r', '')) = '22353a7625684cce8d0815a50b2652b3' as news_is_0599,
       (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('week_rumour', 'week_rumour_on', 'week_rumour_at', 'week_rumour_close')) as functions,
       (select count(*) from public.world_config c where c.key like 'week_rumour%') as knobs,
       (select count(*) from public.news_kinds k where k.kind like 'WEEK_RUMOUR%') as kinds,
       exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = 'price_weeks' and c.column_name = 'rumours') as "column",
       (select count(*) from pg_depend d where d.refclassid = 'pg_class'::regclass and d.refobjid = 'public.price_weeks'::regclass and d.deptype in ('n', 'a')
           and d.refobjsubid = (select a.attnum from pg_attribute a where a.attrelid = 'public.price_weeks'::regclass and a.attname = 'rumours')) as column_readers,
       (select jsonb_agg(p.oid::regprocedure::text order by p.oid::regprocedure::text) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
         where n.nspname not in ('pg_catalog', 'information_schema') and p.prokind in ('f', 'p') and (p.proname ~* 'rumour' or p.prosrc ~* 'rumour')) as other_readers;
rollback;
