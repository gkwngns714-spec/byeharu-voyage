-- R2 week prices, BEFORE: how far a listed price moves inside one week today (what the weekly list freezes) and how far it moves
-- across a week (what one turn would carry). Read-only, one statement, price_history_hour's last 7 days only (the hourly ask close).
begin transaction read only;
set local statement_timeout = '15s';
with h as (
  select port_id, good_id, hour, ask_c, ask_h, ask_l
    from public.price_history_hour
   where hour >= now() - interval '7 days' and ask_c > 0
), p as (
  select port_id, good_id,
         (array_agg(ask_c order by hour))[1] as first_c,
         (array_agg(ask_c order by hour desc))[1] as last_c,
         max(ask_h) as hi, min(ask_l) as lo, count(*) as hours
    from h group by 1, 2 having count(*) >= 120
), d as (
  select port_id, good_id, hour, abs(ask_c / nullif(lag(ask_c) over (partition by port_id, good_id order by hour), 0) - 1) as hstep,
         abs(ask_c / nullif(lag(ask_c, 24) over (partition by port_id, good_id order by hour), 0) - 1) as dstep
    from h
)
select (select count(*) from p) as pairs,
       (select percentile_cont(array[0.5, 0.9, 0.99]) within group (order by (abs(last_c / first_c - 1))::float8) from p) as week_move_p50_p90_p99,
       (select percentile_cont(array[0.5, 0.9, 0.99]) within group (order by (hi / nullif(lo, 0) - 1)::float8) from p) as week_range_p50_p90_p99,
       (select percentile_cont(array[0.5, 0.9, 0.99]) within group (order by (hstep)::float8) from d where hstep is not null) as hour_step_p50_p90_p99,
       (select percentile_cont(array[0.5, 0.9, 0.99]) within group (order by (dstep)::float8) from d where dstep is not null) as day_step_p50_p90_p99;
rollback;
