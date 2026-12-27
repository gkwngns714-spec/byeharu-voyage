-- 0599, BEFORE week_rumour_enabled IS LIT: how often would a rumour have held? Read-only, one statement, no volatile function; the
-- hourly price record alone (public.price_history_hour), every whole week it holds up to last week. ONE analytic read: the lead runs
-- it once, off peak, when the record holds whole weeks (on 2026-12-27 production did not hold one yet: `weeks` 0 means run it later).
-- CAUTION: since the weekly list was lit (2026-12-14) a recorded ask is the list, flat all week: weeks after it show no gap and say
-- nothing of the hidden market; only weeks recorded with the live market answer the question.
-- THE REPLAY: for every recorded pair and every whole week in the record, the ask at Monday 00:00 Korean time (what a list would
-- have been), at Saturday 12:00 (what the rumour would have read) and at the next Monday 00:00 (what the next list would have
-- been). A pair whose Saturday price stood 10 to 60 % above Monday's is a candidate; STRONG at 25 % or more, WEAK under it.
-- `held`: the share of candidates whose next Monday still stood 10 % or more above the first.
-- READ IT SO: the rumour names one strong and one weak pair. If `strong.held` is near 1 the strong half is a sure thing: raise
-- week_rumour_hours (tell it earlier) or lower week_news_cap_pct. If both are near `base` (the share of ALL pairs that rise 10 % or
-- more in a week) the rumour says nothing: lower week_rumour_hours (tell it later). Wanted: strong about 0.6 to 0.8, weak under it.
begin transaction read only;
with wk as (
  select g as week_start
    from generate_series(date_trunc('week', (select min(hour) from public.price_history_hour) at time zone 'Asia/Seoul') at time zone 'Asia/Seoul' + interval '7 days',
                         date_trunc('week', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul' - interval '7 days', interval '7 days') g
), t as (
  select w.week_start, a.port_id, a.good_id, a.ask_c as mon, s.ask_c as sat, n.ask_c as nxt
    from wk w
    join public.price_history_hour a on a.hour = w.week_start and a.ask_c > 0
    join public.price_history_hour s on s.port_id = a.port_id and s.good_id = a.good_id and s.hour = w.week_start + interval '5 days 12 hours' and s.ask_c > 0
    join public.price_history_hour n on n.port_id = a.port_id and n.good_id = a.good_id and n.hour = w.week_start + interval '7 days' and n.ask_c > 0
), c as (
  select t.*, t.sat / t.mon - 1 as gap_sat, t.nxt / t.mon - 1 as gap_mon from t
)
select (select count(*) from wk) as weeks,
       (select count(*) from c) as pair_weeks,
       (select round(avg((c.gap_mon >= 0.10)::int), 3) from c) as base,
       (select jsonb_build_object('n', count(*), 'held', round(avg((c.gap_mon >= 0.10)::int), 3),
                                  'median_monday_gap', round((percentile_cont(0.5) within group (order by c.gap_mon::float8))::numeric, 3))
          from c where c.gap_sat >= 0.25 and c.gap_sat <= 0.60) as strong,
       (select jsonb_build_object('n', count(*), 'held', round(avg((c.gap_mon >= 0.10)::int), 3),
                                  'median_monday_gap', round((percentile_cont(0.5) within group (order by c.gap_mon::float8))::numeric, 3))
          from c where c.gap_sat >= 0.10 and c.gap_sat < 0.25) as weak,
       (select round((percentile_cont(0.5) within group (order by abs(c.nxt / c.sat - 1)::float8))::numeric, 3) from c) as median_move_saturday_to_monday;
rollback;
