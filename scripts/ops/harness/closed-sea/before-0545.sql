-- 0545 PROD CHECK (read only, one statement): the head is 0544, the hunk stands once in the live body, and the live jobs a closed sea stopped
-- (a stop is kept until its owner sets the job again; the code a refused SAIL leaves is assumed E_SEA_CLOSED, not read on prod).
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/closed-sea/before-0545.sql
begin transaction read only;
set local statement_timeout = '15s';
select (select max(version) from supabase_migrations.schema_migrations) as head,
       (length(d.def) - length(replace(d.def, $q$in ('E_LEG_TOO_FAR', 'E_ENDURANCE')$q$, ''))) / length($q$in ('E_LEG_TOO_FAR', 'E_ENDURANCE')$q$) as hunk_times,
       (select count(*) from public.fleet_jobs j where j.paused_reason = 'E_SEA_CLOSED') as jobs_stopped_closed_sea,
       (select count(*) from public.fleet_jobs j where j.kind = 'fixed' and j.paused_reason is null) as fixed_jobs_running
  from (select replace(pg_get_functiondef('public.fleet_job_leg_shut(uuid,uuid,jsonb)'::regprocedure), E'\r', '') as def) d;
commit;
