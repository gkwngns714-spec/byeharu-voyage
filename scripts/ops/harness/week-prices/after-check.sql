-- R2 week prices (0572), AFTER lighting week_prices_enabled and after each Monday turn: is the list standing, did the drift job keep
-- running, what did the turn say. Read-only, one statement. Healthy: on true; one open week (ended_at null) whose week = this week;
-- listed = every port_goods row; drift runs all succeeded with no duration blowup; at most two WEEK_PRICE lines a week.
begin transaction read only;
set local statement_timeout = '15s';
select public.wc('week_prices_enabled') as on,
       public.week_start(now()) as this_week,
       (select jsonb_agg(jsonb_build_object('week', w.week_start, 'turned_at', w.turned_at, 'ended_at', w.ended_at, 'rows', w.pairs, 'news', w.news)
                         order by w.week_start desc) from (select * from public.price_weeks order by week_start desc limit 3) w) as weeks,
       (select count(*) from public.port_goods pg where pg.list_mid is not null) as listed,
       (select count(*) from public.port_goods) as rows,
       (select jsonb_build_object('runs', count(*), 'failed', count(*) filter (where d.status <> 'succeeded'),
                                  'mean_s', round(avg(extract(epoch from d.end_time - d.start_time))::numeric, 2),
                                  'max_s', round(max(extract(epoch from d.end_time - d.start_time))::numeric, 2))
          from cron.job_run_details d join cron.job j on j.jobid = d.jobid
         where j.jobname = 'byeharu-voyage:drift' and d.start_time > now() - interval '30 minutes') as drift_30m,
       (select jsonb_agg(jsonb_build_object('at', n.at, 'key', n.key, 'words', n.detail -> 'words')) from public.world_news n
         where n.kind = 'WEEK_PRICE' and n.at > now() - interval '8 days') as news;
rollback;
