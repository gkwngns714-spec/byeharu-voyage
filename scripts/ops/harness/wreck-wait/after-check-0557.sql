-- 0557 AFTER (read only; one statement): the hunk is live, the probe left nothing, and how the jobs stand. Run at +1 and +30 minutes.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/wreck-wait/after-check-0557.sql
-- Expected: head 20260818000557 (or later); live 1; probe_left 0; beat_ms as before the deploy.
--   waiting_unfit: jobs waiting now on a fitness code (0500's plan, or from here on 0557's open). stopped_unfit_new: jobs STOPPED on a fitness
--   code in the last 2 hours: after 0557 only E_CREW_SHORT where no crew can be hired (the plan's own rule) should appear here.
begin transaction read only;
set local statement_timeout = '15s';
select (select max(version) from supabase_migrations.schema_migrations) as head, jsonb_build_object(
  'live', (select count(*) from pg_proc p where p.oid = 'public.fleet_job_open(uuid,jsonb)'::regprocedure and p.prosrc like '%0557%'),
  'probe_left', (select count(*) from public.players p where p.company_name = 'Casa Espera 0557'),
  'beat_ms', (select round(avg(b.ms)) from public.arrivals_beats b where b.at > now() - interval '5 minutes'),
  'waiting_unfit', (select coalesce(jsonb_object_agg(s.code, s.n), '{}'::jsonb)
                      from (select j.last->>'wait' as code, count(*) as n from public.fleet_jobs j
                             where j.paused_reason is null and j.last->>'wait' in ('E_FLAGSHIP_DISABLED', 'E_CREW_SHORT') group by 1) s),
  'stopped_unfit_new', (select coalesce(jsonb_object_agg(s.code, s.n), '{}'::jsonb)
                          from (select j.paused_reason as code, count(*) as n from public.fleet_jobs j
                                 where j.paused_reason in ('E_FLAGSHIP_DISABLED', 'E_CREW_SHORT') and (j.last->>'at')::timestamptz > now() - interval '2 hours'
                                 group by j.paused_reason) s)) as r;
rollback;
