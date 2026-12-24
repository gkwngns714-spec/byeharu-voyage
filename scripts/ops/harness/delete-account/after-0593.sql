-- 0593 AN ACCOUNT CAN BE DELETED, AFTER. A PROD CHECK: read-only, ONE statement. The gate first.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/delete-account/after-0593.sql
-- Expect, right after the push (nobody has deleted an account yet):
--   head            20260818000593
--   door 1; door_for {authenticated true, anon false, service_role false}; door_others 0 (no other role holds EXECUTE on it)
--   table 1; table_closed true (row level security on, no client role reads or writes it); deleted 0
--   hunks           {forbid_mutation 1, news_append_only 1, found_house 1, report_problem 1, entry_points 1}: each NEW mark of 0593 is in the live body once
--   accounts, reports, reports_with_account, retired_named: the figures of before-0593.sql (the push deletes nobody and nothing)
-- Expect ALWAYS, also after players have deleted accounts:
--   deleted         accounts deleted in the last 30 days
--   deleted_live    0: a deleted account id that still has a company (the door and the founding refuse it)
--   deleted_named   0: a deleted account id still on a closed company's record or on a report
--   sign_in_left    deleted account ids that STILL have a row in auth.users. 0 when the Edge Function delete-account is deployed and
--                   works. Over 0 for more than a minute: the function failed after the game's side was deleted; the player was told to
--                   press again. Read the function's log (Dashboard > Edge Functions > delete-account > Logs).
--   news_named      0: a news of a closed company that does not carry its closed name (read over closed companies' news alone)
--   closed_named    0: a closed company whose row is not named "Closed company ..." or still has an account or a country
--   not_settled     0: a closed company whose ledger does not close at 0 (read over closed companies alone)
-- No company's, account's or person's name, email or id is printed. No function that writes is called.
-- ROLLBACK (forward, owner only): a migration reversing the five hunks and dropping the door and the table.
begin transaction read only;
select json_build_object(
  'at', now(),
  'gate', json_build_object(
    'beat_mean_ms', (select round(avg(b.ms)) from public.arrivals_beats b where b.at > now() - interval '5 minutes'),
    'database_mb', (select (sum(c2.relpages)::numeric * 8192 / 1048576)::int from pg_class c2 where c2.relkind in ('r', 'i', 't', 'm', 'S', 'p')),
    'io_waiting', (select count(*) from pg_stat_activity a where a.pid <> pg_backend_pid() and a.wait_event_type = 'IO' and a.state = 'active')),
  'head', (select max(version) from supabase_migrations.schema_migrations),
  'door', (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'cmd' and p.proname = 'delete_account'),
  'door_for', json_build_object(
    'authenticated', has_function_privilege('authenticated', 'cmd.delete_account(text)', 'execute'),
    'anon', has_function_privilege('anon', 'cmd.delete_account(text)', 'execute'),
    'service_role', has_function_privilege('service_role', 'cmd.delete_account(text)', 'execute')),
  'door_others', (select count(*) from pg_proc p cross join lateral aclexplode(p.proacl) a
                   where p.oid = 'cmd.delete_account(text)'::regprocedure and a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner
                     and a.grantee <> (select r.oid from pg_roles r where r.rolname = 'authenticated')),
  'table', (select count(*) from pg_class k where k.relnamespace = 'public'::regnamespace and k.relname = 'deleted_accounts'),
  'table_closed', (select k.relrowsecurity from pg_class k where k.oid = 'public.deleted_accounts'::regclass)
                  and not has_table_privilege('anon', 'public.deleted_accounts', 'select,insert,update,delete')
                  and not has_table_privilege('authenticated', 'public.deleted_accounts', 'select,insert,update,delete')
                  and not has_table_privilege('service_role', 'public.deleted_accounts', 'select,insert,update,delete'),
  'hunks', json_build_object(
    'forbid_mutation', (select (length(d.s) - length(replace(d.s, h.t, ''))) / length(h.t)
       from (select pg_get_functiondef('public.forbid_mutation()'::regprocedure) as s) d, (select '-- 0593: THE SECOND EXEMPTION'::text as t) h),
    'news_append_only', (select (length(d.s) - length(replace(d.s, h.t, ''))) / length(h.t)
       from (select pg_get_functiondef('public.news_append_only()'::regprocedure) as s) d, (select '-- 0593: THE ONE EXEMPTION'::text as t) h),
    'found_house', (select (length(d.s) - length(replace(d.s, h.t, ''))) / length(h.t)
       from (select pg_get_functiondef('cmd.found_house(text,text)'::regprocedure) as s) d, (select '-- 0593: a deleted account founds nothing'::text as t) h),
    'report_problem', (select (length(d.s) - length(replace(d.s, h.t, ''))) / length(h.t)
       from (select pg_get_functiondef('cmd.report_problem(text,text,text)'::regprocedure) as s) d, (select '-- 0593: a deleted account''s open session reports nothing'::text as t) h),
    'entry_points', (select (length(d.s) - length(replace(d.s, h.t, ''))) / length(h.t)
       from (select pg_get_functiondef('public.client_rpc_entry_points()'::regprocedure) as s) d, (select '''delete_account'''::text as t) h)),
  'accounts', (select count(*) from public.players p where not p.is_npc and p.auth_uid is not null),
  'reports', (select count(*) from public.problem_reports),
  'reports_with_account', (select count(*) from public.problem_reports r where r.auth_uid is not null),
  'retired_named', (select count(*) from public.company_retirements r where r.auth_uid is not null),
  'deleted', (select count(*) from public.deleted_accounts),
  'deleted_live', (select count(*) from public.deleted_accounts d join public.players p on p.auth_uid = d.auth_uid),
  'deleted_named', (select count(*) from public.deleted_accounts d
                     where exists (select 1 from public.company_retirements r where r.auth_uid = d.auth_uid)
                        or exists (select 1 from public.problem_reports r where r.auth_uid = d.auth_uid or r.sender_key = d.auth_uid::text)),
  'sign_in_left', (select count(*) from public.deleted_accounts d join auth.users u on u.id = d.auth_uid),
  'news_named', (select count(*) from public.players p join public.world_news w on w.company_id = p.id
                  where p.retired_at is not null and p.id in (select r.player_id from public.company_retirements r where r.auth_uid is null)
                    and w.detail #>> '{words,company}' is distinct from p.company_name and w.detail #>> '{words,company}' is not null),
  'closed_named', (select count(*) from public.players p where p.retired_at is not null
                    and (p.company_name not like 'Closed company %' or p.auth_uid is not null or p.nation_id is not null)),
  'not_settled', (select count(*) from public.players p where p.retired_at is not null
                   and (select coalesce(sum(l.ducats_delta), 0) from public.ledger l where l.player_id = p.id) <> 0)
);
rollback;
