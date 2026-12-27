-- 0598, AFTER the deploy, and once more one game day (4 hours) later. Read-only, one statement, no volatile function.
-- Expect at once: the four new knobs (600, 2700, 8000, 0.3), premium 0.12 / 0.2; contracts_enabled false and no courier contract open
--   (or, if one was being carried, the switch still true: the file's notice said so); the wind's last runs succeeded.
-- Expect a game day later (the jobs posted before the file have run out): no open hold job at a harbour of a shut square unless a
--   company reads boards there; no seller in a shut square or a gated sea; the farthest seller 10.0 minutes or under; no job with under
--   45 minutes at its posting (`shortest_clock_min`); the bonus between about 960 and 4,800; about 2 hold jobs at each of the open
--   squares' harbours (`harbours_with_two`: the wind now gives a harbour its second job; it gave none before). `delivered_24h` counts
--   companies' deliveries of hold jobs: the figure this slice is for. A delivered job's SOLD event carries `bonus`, inside its trip_net.
begin transaction read only;
set local statement_timeout = '15s';
select
  (select jsonb_object_agg(c.key, c.value) from public.world_config c where c.key like 'hold_request%' or c.key = 'contracts_enabled') as knobs,
  (select coalesce(jsonb_object_agg(s.status, s.n), '{}'::jsonb) from (select cc.status, count(*) as n from public.courier_contracts cc group by cc.status) s) as courier,
  (select jsonb_build_object(
            'open', count(*),
            'harbours', count(distinct t.port_id),
            'harbours_with_two', (select count(*) from (select t2.port_id from public.trade_contracts t2 where t2.size = 'hold' and t2.status = 'open' group by t2.port_id having count(*) >= 2) z),
            'at_shut_squares', count(*) filter (where public.square_shut(public.harbour_square(t.port_id))),
            'seller_in_shut_square', count(*) filter (where t.source_port_id is not null and public.square_shut(public.harbour_square(t.source_port_id))),
            'seller_in_gated_sea', count(*) filter (where t.source_port_id is not null and public.sea_refusal(1, (select sc.wave from public.ship_classes sc where sc.code = 'barca'), array[public.harbour_zone(t.source_port_id)]) is not null),
            'farthest_seller_min', round(max((select (r.reaches ->> sp.code)::numeric from public.sea_reaches r, public.ports sp where r.port_id = t.port_id and sp.id = t.source_port_id)
                                             / public.wc_num('hold_request_speed_kn') * 60 / public.wc_num('time_compression')), 1),
            'shortest_clock_min', round(min(extract(epoch from public.clock_start('game_day', t.expires_day) - t.created_at)) / 60),
            'lot_value_min', round(min(t.qty * t.mid_at_post)),
            'bonus_avg', round(avg(t.premium_ducats)), 'bonus_min', min(t.premium_ducats), 'bonus_max', max(t.premium_ducats))
     from public.trade_contracts t where t.size = 'hold' and t.status = 'open') as hold_jobs,
  (select count(*) from public.contract_deliveries d join public.trade_contracts t on t.id = d.contract_id
    where t.size = 'hold' and d.at > now() - interval '24 hours') as delivered_24h,
  (select jsonb_build_object('runs', count(*), 'failed', count(*) filter (where d.status <> 'succeeded'),
                             'max_s', round(max(extract(epoch from d.end_time - d.start_time))::numeric, 2))
     from cron.job_run_details d join cron.job j on j.jobid = d.jobid
    where j.jobname in ('byeharu-voyage:contract-wind', 'byeharu-voyage:contracts') and d.start_time > now() - interval '30 minutes') as cron_30m;
rollback;
