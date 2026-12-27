-- 0555 AFTER (read only; one statement): the hunk is live, the door's grants are as they were, the probe left nothing, and what the door
-- has done since. Run at +1 and +30 minutes.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/buy-sail/after-check-0555.sql
-- Expected: head 20260818000555 (or later); live 1; door true; probe_left 0; beat_ms as before the deploy.
--   bought_then_refused: plans of the last 2 hours with a BUY done and a later line of the same plan failed, issued together. Before 0555
--   this is the play test's fault (7 in one sitting); after it, 0 for plans issued while she lay docked. A row here after the deploy is a plan
--   that ran on her ARRIVAL (queued at sea: cmd.advance, not this door), which 0555 does not change: read its issued_at against executed_at.
--   jobs_stopped: standing jobs stopped in the last 2 hours, by code (a job whose run could not sail now stops at once, nothing bought).
begin transaction read only;
set local statement_timeout = '15s';
select (select max(version) from supabase_migrations.schema_migrations) as head, jsonb_build_object(
  'live', (select count(*) from pg_proc p where p.oid = 'cmd.issue_lines(uuid,jsonb,integer)'::regprocedure and p.prosrc like '%ZQ555%'),
  'door', has_function_privilege('authenticated', 'cmd.issue_lines(uuid,jsonb,integer)', 'execute')
          and not has_function_privilege('anon', 'cmd.issue_lines(uuid,jsonb,integer)', 'execute'),
  'probe_left', (select count(*) from public.players p where p.company_name = 'Casa Compra 0555'),
  'beat_ms', (select round(avg(b.ms)) from public.arrivals_beats b where b.at > now() - interval '5 minutes'),
  'bought_then_refused', (select coalesce(jsonb_agg(jsonb_build_object('fleet', x.fleet_id, 'issued_at', x.issued_at, 'ran_at', x.executed_at, 'line', x.raw_text, 'code', x.error_code)
                                                    order by x.issued_at), '[]'::jsonb)
                            from (select o.fleet_id, o.issued_at, o.executed_at, o.raw_text, o.error_code
                                    from public.orders o
                                   where o.issued_at > now() - interval '2 hours' and o.status = 'failed' and o.plan_id is not null and o.route_lap_id is null
                                     and exists (select 1 from public.orders b where b.plan_id = o.plan_id and b.verb = 'BUY' and b.status = 'done' and b.seq < o.seq)
                                   order by o.issued_at desc limit 50) x),
  'jobs_stopped', (select coalesce(jsonb_object_agg(s.code, s.n), '{}'::jsonb)
                     from (select j.paused_reason as code, count(*) as n from public.fleet_jobs j
                            where j.paused_reason is not null and (j.last->>'at')::timestamptz > now() - interval '2 hours' group by j.paused_reason) s)) as r;
rollback;
