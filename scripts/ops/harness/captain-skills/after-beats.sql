-- 0355 PROD CHECK (after-beats), read-only, ONE statement: npx --yes supabase@2.120.0 db query --linked -f scripts/ops/harness/captain-skills/after-beats.sql
-- The arrivals beat over the last 30 minutes, read 30 minutes after the deploy. Wanted: n > 0, errors 0, avg_ms <= 3000, p95_ms < 5000, and no worse than
-- before-beats.sql's row. public.crew_terms gained one left join on a primary key; a captain with no step reads no knob, and no merchant's captain has one.
begin transaction read only;
set local statement_timeout = '15s';
select count(*) as n,
       round(avg(ms)::numeric, 1) as avg_ms,
       round((percentile_cont(0.95) within group (order by ms))::numeric, 1) as p95_ms,
       count(*) filter (where error is not null) as errors,
       min(at) as first_beat,
       max(at) as last_beat
  from public.arrivals_beats
 where at >= now() - interval '30 minutes';
commit;
