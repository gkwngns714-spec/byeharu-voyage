-- 0545 AFTER CHECK (read only, one statement; +1, +10, +30 minutes): the new hunk stands; the count of jobs stopped on a closed sea does
-- not grow from before-0545.sql's figure (its code as a failed SAIL records it: E_SEA_CLOSED, assumed, not read on prod); fixed jobs still run.
begin transaction read only;
set local statement_timeout = '15s';
select (select max(version) from supabase_migrations.schema_migrations) as head,
       position($q$'E_LEG_TOO_FAR', 'E_ENDURANCE', 'E_SEA_CLOSED')$q$ in replace(pg_get_functiondef('public.fleet_job_leg_shut(uuid,uuid,jsonb)'::regprocedure), E'\r', '')) > 0 as hunk_in,
       (select count(*) from public.fleet_jobs j where j.paused_reason = 'E_SEA_CLOSED') as jobs_stopped_closed_sea,
       (select count(*) from public.fleet_jobs j where j.kind = 'fixed' and j.paused_reason is null) as fixed_jobs_running;
commit;
