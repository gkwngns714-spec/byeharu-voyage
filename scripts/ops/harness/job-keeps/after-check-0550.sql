-- AFTER 0550 (a job keeps itself going), at +1 and +30 minutes, and again 30 minutes after the owner lights job_keeps_enabled.
-- A PROD CHECK: read-only, ONE statement, cheap.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/job-keeps/after-check-0550.sql
-- It reads the catalog, three knobs, public.fleet_jobs whole (one row a fleet with a job), the last hour of the fleet-jobs ring
-- (public.fleet_job_runs: 720 rows at most) and the events of the last hour through their (kind, created_at) reading. No volatile function.
-- EXPECTED after the push: head 20260818000550; keep and switch_fn true; in_plan 1; in_hire 1; switch false; floor 0.4; probe_left 0;
--   tick_fails_1h and tick_notes_1h as before the push (0, or what it was). Nothing else moves while the switch is dark.
-- EXPECTED once lit: `keeps` lists every job whose last act was a keep (crew, repair, yard); waits_to_mend the jobs that wait for a purse
--   (E_CREW_SHORT, E_HULL_LOW) with their sentence; stopped_by_reason unchanged unless a keep's own order was refused (the door's code);
--   hired_1h and repaired_1h the hires and repairs of the hour (every company's, by hand too). A job that sits in waits_to_mend for hours
--   with a full purse, a rising tick_fails_1h, or a job that goes from keep to keep without a run between, is the sign to turn the switch off.
begin transaction read only;
set local statement_timeout = '15s';
select
  (select max(version) from supabase_migrations.schema_migrations) as head,
  to_regprocedure('public.job_keep(uuid)') is not null as keep,
  to_regprocedure('public.job_keeps_on()') is not null as switch_fn,
  (select (length(d) - length(replace(d, 'v_s := public.job_keep(p_fleet);', ''))) / length('v_s := public.job_keep(p_fleet);')
     from (select pg_get_functiondef('public.fleet_job_plan(uuid)'::regprocedure) as d) t) as in_plan,
  (select (length(d) - length(replace(d, 'if public.job_keeps_on() then', ''))) / length('if public.job_keeps_on() then')
     from (select pg_get_functiondef('cmd.do_hire(uuid,jsonb)'::regprocedure) as d) t) as in_hire,
  (select value from public.world_config where key = 'job_keeps_enabled') as switch,
  (select value from public.world_config where key = 'job_hull_floor') as floor,
  (select count(*) from public.players p where p.company_name = 'Casa do Zelo 0550') as probe_left,
  (select count(*) from public.fleet_jobs) as jobs,
  (select coalesce(jsonb_object_agg(k.paused_reason, k.n), '{}'::jsonb)
     from (select j.paused_reason, count(*) as n from public.fleet_jobs j where j.paused_reason is not null group by 1) k) as stopped_by_reason,
  (select coalesce(jsonb_agg(jsonb_build_object('wait', j.last->>'wait', 'sentence', j.last->>'sentence', 'since', j.last->>'at')), '[]'::jsonb)
     from public.fleet_jobs j where j.paused_reason is null and j.last->>'wait' in ('E_CREW_SHORT', 'E_HULL_LOW', 'E_FLAGSHIP_DISABLED')) as waits_to_mend,
  (select coalesce(jsonb_agg(jsonb_build_object('keep', j.last->>'keep', 'at', j.last->>'at', 'to', j.last->>'to', 'runs', j.runs)), '[]'::jsonb)
     from public.fleet_jobs j where j.last ? 'keep') as keeps,
  (select coalesce(sum((r.receipt->>'failed')::int), 0) from public.fleet_job_runs r where r.at > now() - interval '1 hour') as tick_fails_1h,
  (select count(*) from public.fleet_job_runs r where r.at > now() - interval '1 hour' and r.receipt->>'note' is not null) as tick_notes_1h,
  (select round(max(r.ms)) from public.fleet_job_runs r where r.at > now() - interval '1 hour') as tick_max_ms_1h,
  (select count(*) from public.events e where e.kind = 'HIRED' and e.created_at > now() - interval '1 hour') as hired_1h,
  (select count(*) from public.events e where e.kind = 'REPAIRING' and e.created_at > now() - interval '1 hour') as repaired_1h;
commit;
