-- QUIET SEAS, THE JOBS' TIME (0558). A PROD CHECK: read-only, ONE statement, the cron log's newest rows by its key only (no scan).
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/quiet-seas/cron.sql
-- Per job over the newest 4,000 runs of the log (about an hour): runs, runs a minute, seconds of work a minute, mean and longest run,
-- failures. Run it before the switch is lit and an hour after: the fall is the load cut.
begin transaction read only;
set local statement_timeout = '15s';
with d as (
  select j.jobname, r.status, r.start_time, extract(epoch from (r.end_time - r.start_time)) as s
    from cron.job_run_details r join cron.job j on j.jobid = r.jobid
   where r.runid > (select max(x.runid) from cron.job_run_details x) - 4000 and r.end_time is not null),
w as (select greatest(1, extract(epoch from (max(d.start_time) - min(d.start_time))) / 60.0) as minutes, min(d.start_time) as since, max(d.start_time) as until from d)
select d.jobname, count(*) as runs, round((count(*) / w.minutes)::numeric, 2) as runs_a_minute,
       round((sum(d.s) / w.minutes)::numeric, 2) as seconds_a_minute, round((avg(d.s) * 1000)::numeric) as mean_ms, round((max(d.s) * 1000)::numeric) as max_ms,
       count(*) filter (where d.status <> 'succeeded') as failed, round(w.minutes::numeric) as window_minutes, w.since, w.until
  from d cross join w
 group by d.jobname, w.minutes, w.since, w.until
 order by sum(d.s) desc;
commit;
