-- 0590 (a city pays less the more it is sold), BEFORE the deploy. Read-only, one statement, no volatile function.
-- Expect: head = the version before this file's; every `hunks` figure 1 (the live bodies are the ones the file was cut against: any
-- other figure and the migration refuses itself, nothing lands); none of the six knobs, the five functions or the two columns exists.
-- The rest is for the defaults: the switches the rule leans on, the audit's two rows (Setubal's depth sets where its price halves:
-- half = 0.2 x greatest(stock_target, 400)), and how deep the market rows are.
begin transaction read only;
select (select max(version) from supabase_migrations.schema_migrations) as head,
       jsonb_build_object(
         'quote_priced_list_var', (select (length(d) - length(replace(d, E'  v_list   numeric;   -- 0572: the row''s listed price for the week (null dark): lit, every shelf is priced at it\n', ''))) / length(E'  v_list   numeric;   -- 0572: the row''s listed price for the week (null dark): lit, every shelf is priced at it\n') from (select replace(pg_get_functiondef('world.quote_priced(uuid,uuid,numeric,text,numeric,uuid,numeric,numeric,numeric,numeric)'::regprocedure), E'\r', '') d) x),
         'quote_priced_row_read', (select (length(d) - length(replace(d, E'  select pg.stock, pg.want_period, pg.list_mid into v_stock, v_wper, v_list from public.port_goods pg   -- 0255: + the want marker; 0572: + the week''s list\n', ''))) / length(E'  select pg.stock, pg.want_period, pg.list_mid into v_stock, v_wper, v_list from public.port_goods pg   -- 0255: + the want marker; 0572: + the week''s list\n') from (select replace(pg_get_functiondef('world.quote_priced(uuid,uuid,numeric,text,numeric,uuid,numeric,numeric,numeric,numeric)'::regprocedure), E'\r', '') d) x),
         'quote_priced_terms', (select (length(d) - length(replace(d, E'  select * into t from world.mid_terms(p_port, p_good);\n  if v_imp then\n', ''))) / length(E'  select * into t from world.mid_terms(p_port, p_good);\n  if v_imp then\n') from (select replace(pg_get_functiondef('world.quote_priced(uuid,uuid,numeric,text,numeric,uuid,numeric,numeric,numeric,numeric)'::regprocedure), E'\r', '') d) x),
         'quote_priced_premium', (select (length(d) - length(replace(d, '    if v_prem then   -- 0517: the premium units first', ''))) / length('    if v_prem then   -- 0517: the premium units first') from (select replace(pg_get_functiondef('world.quote_priced(uuid,uuid,numeric,text,numeric,uuid,numeric,numeric,numeric,numeric)'::regprocedure), E'\r', '') d) x),
         'price_bidf_var', (select (length(d) - length(replace(d, E'  v_bidf   numeric;   -- 0170: the purse''s factor, from world.price_terms\n', ''))) / length(E'  v_bidf   numeric;   -- 0170: the purse''s factor, from world.price_terms\n') from (select replace(pg_get_functiondef('world.price(uuid,uuid)'::regprocedure), E'\r', '') d) x),
         'price_row_read', (select (length(d) - length(replace(d, E'  select pg.stock into v_stock from public.port_goods pg\n', ''))) / length(E'  select pg.stock into v_stock from public.port_goods pg\n') from (select replace(pg_get_functiondef('world.price(uuid,uuid)'::regprocedure), E'\r', '') d) x),
         'price_sides', (select (length(d) - length(replace(d, E'  select s.ask, s.bid into ask, bid from world.price_sides(v_mid, v_spread, v_tax, v_bidf) s;   -- 0170: what you pay, what you receive (one leaf)\n', ''))) / length(E'  select s.ask, s.bid into ask, bid from world.price_sides(v_mid, v_spread, v_tax, v_bidf) s;   -- 0170: what you pay, what you receive (one leaf)\n') from (select replace(pg_get_functiondef('world.price(uuid,uuid)'::regprocedure), E'\r', '') d) x),
         'cargo_bid', (select (length(d) - length(replace(d, E'             (world.price_sides(\n                coalesce(pg.list_mid, ', ''))) / length(E'             (world.price_sides(\n                coalesce(pg.list_mid, ') from (select replace(pg_get_functiondef('world.cargo()'::regprocedure), E'\r', '') d) x),
         'do_sell_update', (select (length(d) - length(replace(d, E'  update public.port_goods set stock = q.end_stock, updated_at = now(),\n', ''))) / length(E'  update public.port_goods set stock = q.end_stock, updated_at = now(),\n') from (select replace(pg_get_functiondef('cmd.do_sell(uuid,jsonb)'::regprocedure), E'\r', '') d) x),
         'storage_sale_update', (select (length(d) - length(replace(d, E'  update public.port_goods set stock = q.end_stock, updated_at = now(),\n', ''))) / length(E'  update public.port_goods set stock = q.end_stock, updated_at = now(),\n') from (select replace(pg_get_functiondef('public.storage_sale_for(uuid,uuid,uuid,numeric)'::regprocedure), E'\r', '') d) x),
         'entry_points_row', (select (length(d) - length(replace(d, E'      (''world'',       ''port_prices'',         ''uuid''),', ''))) / length(E'      (''world'',       ''port_prices'',         ''uuid''),') from (select replace(pg_get_functiondef('public.client_rpc_entry_points()'::regprocedure), E'\r', '') d) x)
       ) as hunks,
       (select count(*) from public.world_config c where c.key like 'price_fall_%') as knobs_already,
       (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
         where (n.nspname, p.proname) in (('public', 'price_fall_at'), ('public', 'price_fall_terms'), ('public', 'price_fall_now'), ('public', 'price_fall_mark'), ('world', 'sale_totals'))) as functions_already,
       (select count(*) from information_schema.columns c where c.table_schema = 'public' and c.table_name = 'port_goods' and c.column_name in ('week_sold', 'week_sold_from')) as columns_already,
       (select jsonb_object_agg(c.key, c.value) from public.world_config c
         where c.key in ('week_prices_enabled', 'seen_prices_enabled', 'chart_fog_enabled', 'trade_step_tuns', 'market_depth', 'daily_cap_fraction',
                         'economy_closed', 'price_impact', 'premium_goods_enabled', 'bargain_total_enabled', 'fleet_jobs_enabled')) as knobs,
       (select jsonb_agg(jsonb_build_object('port', p.code, 'stock_target', pg.stock_target, 'stock', pg.stock, 'list_mid', pg.list_mid,
                                            'half_at_default', 0.2 * greatest(pg.stock_target, 400),
                                            'ask', (select pr.ask from world.price(pg.port_id, pg.good_id) pr),
                                            'bid', (select pr.bid from world.price(pg.port_id, pg.good_id) pr)) order by p.code)
          from public.port_goods pg join public.ports p on p.id = pg.port_id join public.goods g on g.id = pg.good_id
         where g.code = 'cardamom' and p.code in ('LIS', 'SET')) as cardamom,
       (select jsonb_build_object('rows', count(*), 'pct', percentile_disc(array[0.05, 0.25, 0.5, 0.75, 0.95]) within group (order by pg.stock_target),
                                  'under_400', count(*) filter (where pg.stock_target < 400))
          from public.port_goods pg) as depth;
rollback;
