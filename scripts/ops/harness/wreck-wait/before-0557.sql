-- 0557 BEFORE (read only; one statement): the hunk's OLD text is in the live body of public.fleet_job_open once, 0555 is live (the door takes a
-- run back whole), nothing of 0557 is there, the probe's company name is free, and the switches the probe leans on are as it expects.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/wreck-wait/before-0557.sql
-- Expected: head 20260818000556 at the deploy; hunk 1; has_0555 1; here 0; name_free true; jobs_lit true; courses_lit true; beat_ms under 2000.
--   stopped_unfit: jobs stopped now on E_FLAGSHIP_DISABLED or E_CREW_SHORT (the stops 0557 turns into waits from here on; those already
--   stopped stay stopped and go on by themselves once mended, public.fleet_jobs_due).
begin transaction read only;
set local statement_timeout = '15s';
select (select max(version) from supabase_migrations.schema_migrations) as head, jsonb_build_object(
  'hunk', (select (length(d) - length(replace(d, $t$  if v_r->>'error_code' = 'E_STALE' then
    return 0;
  end if;
  update public.fleet_jobs
     set paused_reason = coalesce(v_r->>'error_code', 'E_REFUSED'),
$t$, ''))) / length($t$  if v_r->>'error_code' = 'E_STALE' then
    return 0;
  end if;
  update public.fleet_jobs
     set paused_reason = coalesce(v_r->>'error_code', 'E_REFUSED'),
$t$) from (select replace(pg_get_functiondef('public.fleet_job_open(uuid,jsonb)'::regprocedure), E'\r', '') d) q),
  'has_0555', (select count(*) from pg_proc p where p.oid = 'cmd.issue_lines(uuid,jsonb,integer)'::regprocedure and p.prosrc like '%ZQ555%'),
  'here', (select count(*) from pg_proc p where p.oid = 'public.fleet_job_open(uuid,jsonb)'::regprocedure and p.prosrc like '%0557%'),
  'name_free', not exists (select 1 from public.players p where p.company_name = 'Casa Espera 0557'),
  'jobs_lit', (select c.value from public.world_config c where c.key = 'fleet_jobs_enabled'),
  'courses_lit', (select c.value from public.world_config c where c.key = 'sea_courses_enabled'),
  'stopped_unfit', (select coalesce(jsonb_object_agg(s.code, s.n), '{}'::jsonb)
                      from (select j.paused_reason as code, count(*) as n from public.fleet_jobs j
                             where j.paused_reason in ('E_FLAGSHIP_DISABLED', 'E_CREW_SHORT') group by j.paused_reason) s),
  'beat_ms', (select round(avg(b.ms)) from public.arrivals_beats b where b.at > now() - interval '5 minutes')) as r;
rollback;
