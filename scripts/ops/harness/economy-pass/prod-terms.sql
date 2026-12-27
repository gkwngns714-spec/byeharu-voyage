-- WHY IS LISBON SO CHEAP? (read only, one statement, about 80 rows by primary key). Seen on the live game 2026-12-27 17:44 UTC: raw silk
-- buys at 347 in Lisbon and sells at 714 six minutes away; quicksilver stands at 40 % and cork at 27 % of their usual price there.
-- The chain's world has no such gap (its merchants do not trade), so the cause can only be read here: for each good Lisbon offers, the
-- terms of its price in Lisbon and in six nearby harbours. stock far over stock_target = the merchants unload there (the rule);
-- one row far from its neighbours on affinity, demand or haul = a data fault.
-- Run (the file opens its own read-only transaction): npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/economy-pass/prod-terms.sql
begin transaction read only;
set local statement_timeout = '15s';
select jsonb_agg(to_jsonb(t) order by t.good, t.port) as terms
  from (select g.code as good, p.code as port, g.base_value, g.bulk, round(pg.list_mid, 1) as list_mid, round(pg.list_mid / g.base_value, 2) as of_base,
               round(pg.stock) as stock, round(pg.stock_target) as depth, round(pg.stock / nullif(pg.stock_target, 0), 2) as stock_of_depth,
               pg.affinity, pg.demand, pg.haul, pg.drift, pg.glut, pg.season_mod, pg.week_sold
          from public.ports p
          join public.port_goods pg on pg.port_id = p.id
          join public.goods g on g.id = pg.good_id
         where p.code in ('LIS', 'SET', 'CAD', 'SNL', 'MLG', 'SAL', 'TAN')
           and public.port_offers((select l.id from public.ports l where l.code = 'LIS'), g.id)) t;
rollback;
