-- HOW WIDE ARE THIS WEEK'S ONE-MINUTE GAPS ON PRODUCTION, AND WHICH TERM OPENS THEM? (read only; the lead runs it, once)
-- The second play-test met gaps of 2 times between harbours a minute apart (quicksilver 894 in Lisbon against about 1,790 in Setubal;
-- felt hats 260 in Antwerp against 550 in Bruges). The chain's world with nobody trading does not draw such gaps (median 1.09, the
-- widest of 225 pairs 1.3 to 1.5 in four of five seeded weeks), so they come from what trading does to stock and glut. Only production,
-- where 870 houses trade, can say how often.
-- Reads: public.ports (91 open harbours), public.sea_reaches (one row a harbour), public.port_goods by primary key for the goods a
-- harbour offers and the same goods at harbours within 60 sailed miles (a few hundred rows). No price history, no ledger, no events.
-- Answers: the pairs' count, the gap's quantiles (sell list / buy list), how many are over 1.5 and over 2, and the 25 widest with the
-- terms of both rows (of_base = list / base; stock = stock / depth; a row far under 1 with stock far over 1 is a full shelf).
-- Run: npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/money-pace/prod-gaps.sql
begin transaction read only;
set local statement_timeout = '15s';
with h as materialized (
  select p.id, p.code, p.culture from public.ports p where p.kind = 'HARBOUR' and not public.square_shut(public.harbour_square(p.id))
), near as materialized (
  select a.id as a_id, a.code as a_code, b.id as b_id, b.code as b_code, b.culture as b_culture, (e.value)::numeric as nm
    from h a join public.sea_reaches sr on sr.port_id = a.id
   cross join lateral jsonb_each_text(sr.reaches) e
    join h b on b.code = e.key and b.id <> a.id
   where (e.value)::numeric <= 60
), pairs as materialized (
  select n.a_code as buy_at, n.b_code as sell_at, g.code as good, round(n.nm) as nm,
         round(pa.list_mid, 1) as buy, round(pb.list_mid, 1) as sell, round(pb.list_mid / pa.list_mid, 2) as gap,
         round(pa.list_mid / g.base_value, 2) as buy_of_base, round(pb.list_mid / g.base_value, 2) as sell_of_base,
         round(pa.stock / pa.stock_target, 2) as buy_stock, round(pb.stock / pb.stock_target, 2) as sell_stock,
         round(pa.stock_target) as buy_depth, round(pb.stock_target) as sell_depth,
         pa.glut as buy_glut, pb.glut as sell_glut, pa.drift as buy_drift, pb.drift as sell_drift,
         pa.affinity as buy_affinity, pb.affinity as sell_affinity, pa.demand as buy_demand, pb.demand as sell_demand,
         pa.season_mod as buy_season, pb.season_mod as sell_season, pb.week_sold as sold_this_week
    from near n
    join public.port_goods pa on pa.port_id = n.a_id and public.port_offers(pa.port_id, pa.good_id)
    join public.goods g on g.id = pa.good_id
    join public.port_goods pb on pb.port_id = n.b_id and pb.good_id = g.id
   where pa.list_mid > 0 and pb.list_mid > 0 and not public.culture_refuses(n.b_culture, g.culture_mask)
)
select jsonb_build_object(
  'head', (select max(version) from supabase_migrations.schema_migrations),
  'week', public.week_start(now()),
  'pairs', (select count(*) from pairs),
  'gap_median', (select percentile_cont(0.5) within group (order by gap) from pairs),
  'gap_top_tenth', (select percentile_cont(0.9) within group (order by gap) from pairs),
  'gap_top_hundredth', (select percentile_cont(0.99) within group (order by gap) from pairs),
  'over_1_5', (select count(*) from pairs where gap >= 1.5),
  'over_2', (select count(*) from pairs where gap >= 2),
  'buy_rows_stock_over_1_5', (select count(*) from pairs where buy_stock >= 1.5),
  'buy_rows_under_half_base', (select count(*) from pairs where buy_of_base < 0.5),
  'widest', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from (select * from pairs order by gap desc, buy_at, good limit 25) t)
) as prod_gaps;
rollback;
