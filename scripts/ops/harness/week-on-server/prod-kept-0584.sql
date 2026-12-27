-- 0584 AFTER A TURN (read only; only after the push: it reads public.fleet_weeks). One statement; the functions it calls are STABLE
-- (public.week_start, now). Run it after Monday 00:02 Korean time (Sunday 15:02 GMT); the first turn is Mon 28 Dec 2026 (0584 went live after the 21 Dec turn).
--   WHAT IT SAYS, for the week ended (last_week):
--     runs / last_run / last_status   the job's runs since the turn (9 at most, one an hour from 15:02 GMT) and how the newest ended
--     kept_rows, kept_closed          rows of the week ended in the table, and how many are stamped closed (equal once it has run)
--     kept_sold, kept_earned          the rows that hold an Earned, and their sum
--     ledger_fleets, ledger_earned    the same two figures by the ledger's rule for the companies of people (0583's sum, written out
--                                     here because public.week_profit is not this reader's to call): they must equal the kept ones
--     plans_this                      plans kept for the week running
begin transaction read only;
set local statement_timeout = '15s';
with w as (select public.week_start(now()) as wk),
l as (select count(distinct l.fleet_id) as fleets,
             coalesce(sum(case when jsonb_typeof(ev.payload -> 'trip_net') = 'number' then (ev.payload ->> 'trip_net')::numeric
                               when jsonb_typeof(ev.payload -> 'profit') = 'number' then (ev.payload ->> 'profit')::numeric
                               else 0 end), 0)::bigint as earned
        from w, public.players p join public.ledger l on l.player_id = p.id join public.events ev on ev.id = l.ref_event_id and ev.kind = 'SOLD'
       where not p.is_npc and l.kind = 'SELL' and l.fleet_id is not null
         and l.created_at >= w.wk - interval '7 days' and l.created_at < w.wk)
select w.wk - interval '7 days' as last_week,
       (select count(*) from cron.job_run_details d join cron.job j on j.jobid = d.jobid
         where j.jobname = 'byeharu-voyage:week-close' and d.start_time >= w.wk) as runs,
       (select max(d.start_time) from cron.job_run_details d join cron.job j on j.jobid = d.jobid
         where j.jobname = 'byeharu-voyage:week-close' and d.start_time >= w.wk) as last_run,
       (select d.status from cron.job_run_details d join cron.job j on j.jobid = d.jobid
         where j.jobname = 'byeharu-voyage:week-close' and d.start_time >= w.wk order by d.start_time desc limit 1) as last_status,
       (select count(*) from public.fleet_weeks k where k.week_start = w.wk - interval '7 days') as kept_rows,
       (select count(*) from public.fleet_weeks k where k.week_start = w.wk - interval '7 days' and k.closed_at is not null) as kept_closed,
       (select count(*) from public.fleet_weeks k where k.week_start = w.wk - interval '7 days' and k.earned is not null) as kept_sold,
       (select coalesce(sum(k.earned), 0) from public.fleet_weeks k where k.week_start = w.wk - interval '7 days') as kept_earned,
       l.fleets as ledger_fleets, l.earned as ledger_earned,
       (select count(*) from public.fleet_weeks k where k.week_start = w.wk and k.planned_at is not null) as plans_this
  from w, l;
rollback;
