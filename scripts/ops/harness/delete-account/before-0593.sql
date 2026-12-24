-- 0593 AN ACCOUNT CAN BE DELETED, BEFORE. A PROD CHECK: read-only, ONE statement (begin read only ... rollback), the gate first.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/delete-account/before-0593.sql
-- Expect:
--   head            20260818000592 (0593 is pushed as prod head + 1; if the head is lower, the file before it is not live yet: do not push)
--   door 0, table 0 (0593 is not here)
--   hunks           {forbid_mutation 1, news_append_only 1, found_house 1, report_problem 1, entry_points 1}: each OLD text of 0593 occurs ONCE in the live
--                   body. Any other figure: the body moved since the file was written, the push would refuse itself (nothing kept).
--   strike_keys     true: the three event kinds 0593 strikes carry the company's name under 'company', 'from' and 'to' and no other key
--                   holds text (read from the newest 50 events of each kind; false = another key holds words, read it before the push)
--   fk_to_auth      0: no table of the game points at auth.users, so removing a sign-in is not held back by a foreign key
--   auth_read       true, auth_email true: the door's owner can read auth.users, and it has an email column
--   storage_owned   0 (or null: no storage schema). Supabase refuses to delete a sign-in that owns a Storage object.
--   accounts        companies with a sign-in; orphans = companies whose account id has no row in auth.users (expected 0)
--   reports         rows of problem_reports; with_account of them carry an account id
--   retired_named   closed companies' records that still carry an account id (they stay until that account deletes itself)
--   switches        contracts_enabled (false: no deletion can be held back by E_CONTRACT_OUT) and restart_enabled, as they are
--   jwt_exp         not read here: Authentication > Sessions in the dashboard. A deleted account's open session lives that long at most.
--   events_rows, voyages_rows: the planner's counts (the door passes once over the deleting company's own events and voyages).
--   news_rows, lines_rows: the planner's counts of public.world_news and public.fleet_lines. The door reads each once in a deletion
--                   (world_news has no index by company). Say the figure in the PR before the push if news_rows is over 200,000.
-- No company's, account's or person's name, email or id is printed. No function that writes is called.
-- ROLLBACK: nothing to roll back.
begin transaction read only;
select json_build_object(
  'at', now(),
  'gate', json_build_object(
    'beat_mean_ms', (select round(avg(b.ms)) from public.arrivals_beats b where b.at > now() - interval '5 minutes'),
    'database_mb', (select (sum(c2.relpages)::numeric * 8192 / 1048576)::int from pg_class c2 where c2.relkind in ('r', 'i', 't', 'm', 'S', 'p')),
    'io_waiting', (select count(*) from pg_stat_activity a where a.pid <> pg_backend_pid() and a.wait_event_type = 'IO' and a.state = 'active')),
  'head', (select max(version) from supabase_migrations.schema_migrations),
  'door', (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'cmd' and p.proname = 'delete_account'),
  'table', (select count(*) from pg_class k where k.relnamespace = 'public'::regnamespace and k.relname = 'deleted_accounts'),
  'hunks', json_build_object(
    'forbid_mutation', (select (length(d.s) - length(replace(d.s, h.t, ''))) / length(h.t)
       from (select replace(pg_get_functiondef('public.forbid_mutation()'::regprocedure), E'\r', '') as s) d,
            (select $h$  raise exception '% is append-only: % is not permitted', tg_table_name, tg_op$h$ as t) h),
    'news_append_only', (select (length(d.s) - length(replace(d.s, h.t, ''))) / length(h.t)
       from (select replace(pg_get_functiondef('public.news_append_only()'::regprocedure), E'\r', '') as s) d,
            (select $h$begin
  raise exception '% is append-only: % is not permitted', tg_table_name, tg_op using errcode = '42501';$h$ as t) h),
    'found_house', (select (length(d.s) - length(replace(d.s, h.t, ''))) / length(h.t)
       from (select replace(pg_get_functiondef('cmd.found_house(text,text)'::regprocedure), E'\r', '') as s) d,
            (select $h$  v_player := public.current_player_id();
  if v_player is not null then$h$ as t) h),
    'report_problem', (select (length(d.s) - length(replace(d.s, h.t, ''))) / length(h.t)
       from (select replace(pg_get_functiondef('cmd.report_problem(text,text,text)'::regprocedure), E'\r', '') as s) d,
            (select $h$begin
  if char_length(v_text) < 5 then$h$ as t) h),
    'entry_points', (select (length(d.s) - length(replace(d.s, h.t, ''))) / length(h.t)
       from (select replace(pg_get_functiondef('public.client_rpc_entry_points()'::regprocedure), E'\r', '') as s) d,
            (select $h$      ('cmd',         'restart_company',       'text, text, text'),
$h$ as t) h)),
  'strike_keys', (select coalesce(bool_and(k.key in ('company', 'from', 'to') or jsonb_typeof(k.value) <> 'string' or k.key in ('port', 'nation')), true)
     from (select e.payload from public.events e where e.kind = 'FOUNDED' order by e.created_at desc limit 50) e1, jsonb_each(e1.payload) k)
   and (select coalesce(bool_and(k.key in ('company', 'from', 'to') or jsonb_typeof(k.value) <> 'string' or k.key in ('port', 'nation')), true)
     from (select e.payload from public.events e where e.kind in ('COMPANY_RENAMED', 'COMPANY_CLOSED') order by e.created_at desc limit 50) e2, jsonb_each(e2.payload) k),
  'fk_to_auth', (select count(*) from pg_constraint c where c.contype = 'f' and c.confrelid = 'auth.users'::regclass
                    and c.connamespace in ('public'::regnamespace, 'world'::regnamespace, 'cmd'::regnamespace, 'voyage'::regnamespace)),
  'auth_read', has_table_privilege((select p.proowner from pg_proc p where p.oid = 'public.current_player_id()'::regprocedure), 'auth.users', 'select'),
  'auth_email', exists (select 1 from information_schema.columns c where c.table_schema = 'auth' and c.table_name = 'users' and c.column_name = 'email'),
  'storage_owned', (select k.reltuples::bigint from pg_class k where k.oid = to_regclass('storage.objects')),
  'accounts', (select count(*) from public.players p where not p.is_npc and p.auth_uid is not null),
  'orphans', (select count(*) from public.players p where not p.is_npc and p.auth_uid is not null and not exists (select 1 from auth.users u where u.id = p.auth_uid)),
  'reports', (select count(*) from public.problem_reports),
  'reports_with_account', (select count(*) from public.problem_reports r where r.auth_uid is not null),
  'retired_named', (select count(*) from public.company_retirements r where r.auth_uid is not null),
  'switches', (select json_object_agg(w.key, w.value) from public.world_config w where w.key in ('contracts_enabled', 'restart_enabled', 'nation_race_enabled')),
  'events_rows', (select k.reltuples::bigint from pg_class k where k.oid = 'public.events'::regclass),
  'news_rows', (select k.reltuples::bigint from pg_class k where k.oid = 'public.world_news'::regclass),
  'lines_rows', (select k.reltuples::bigint from pg_class k where k.oid = 'public.fleet_lines'::regclass),
  'voyages_rows', (select k.reltuples::bigint from pg_class k where k.oid = 'public.voyages'::regclass)
);
rollback;
