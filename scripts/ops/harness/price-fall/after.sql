-- 0589, AFTER the deploy (dark) and again 30 minutes after lighting price_fall_enabled. Read-only, one statement.
-- Dark, expect: on false; the six knobs at their defaults; counted 0; the read stable and authenticated alone; hold_reachable false.
-- Lit, expect: on true; `counted` = the city-goods a company sold to this week (it grows by at most one a sale, never by a merchant's
-- while price_fall_npc_share is 0); `deepest` are the rows that fell most, each `share` between the floor and 1; drift runs all succeeded.
begin transaction read only;
set local statement_timeout = '15s';
select public.wc('price_fall_enabled') as on,
       (select jsonb_object_agg(c.key, c.value) from public.world_config c where c.key like 'price_fall_%') as knobs,
       public.week_start(now()) as this_week,
       (select count(*) from public.port_goods pg where pg.week_sold_from = public.week_start(now()) and pg.week_sold > 0) as counted,
       (select count(*) from public.port_goods pg where pg.week_sold_from < public.week_start(now())) as counted_in_past_weeks,
       (select jsonb_agg(x) from (
          select p.code as port, g.code as good, pg.week_sold, pg.stock_target,
                 public.price_fall_now(pg.week_sold, pg.week_sold_from, pg.stock_target) as share
            from public.port_goods pg join public.ports p on p.id = pg.port_id join public.goods g on g.id = pg.good_id
           where pg.week_sold_from = public.week_start(now()) and pg.week_sold > 0
           order by pg.week_sold / greatest(pg.stock_target, 400) desc limit 10) x) as deepest,
       (select p.provolatile from pg_proc p where p.oid = 'world.sale_totals(uuid,jsonb)'::regprocedure) as read_volatility,
       has_function_privilege('anon', 'world.sale_totals(uuid,jsonb)', 'execute') as anon_may_read,
       (has_function_privilege('authenticated', 'public.price_fall_hold(uuid,uuid)', 'execute') or has_function_privilege('anon', 'public.price_fall_hold(uuid,uuid)', 'execute')) as hold_reachable,
       (select jsonb_build_object('runs', count(*), 'failed', count(*) filter (where d.status <> 'succeeded'),
                                  'max_s', round(max(extract(epoch from d.end_time - d.start_time))::numeric, 2))
          from cron.job_run_details d where d.start_time > now() - interval '30 minutes') as cron_30m;
rollback;
