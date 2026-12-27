-- 0564 BEFORE (read only; one statement): each hunk's OLD text is in its live body once, nothing of 0564 is there, the probe's name is
-- free, the basket's runner is as the file was written against, and what `usual` will read at Lisbon (the price expression at rest,
-- beside today's price: the share Trade will colour).
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/ux-trade/before-0564.sql
-- Expected: head = the migration before 0564 in the deploy order; hunk_entry 1; hunk_market 1; hunk_runner 1; here false; name_free true; runner true;
-- lisbon: a handful to a dozen rows, each `usual` > 0 and `pct` (mid as a share of usual, in hundredths) within the world's band.
begin transaction read only;
set local statement_timeout = '15s';
select (select max(version) from supabase_migrations.schema_migrations) as head, jsonb_build_object(
  'hunk_entry', (select (length(d) - length(replace(d, $t$      ('cmd',         'preview_basket',      'uuid, jsonb'),$t$, ''))) / length($t$      ('cmd',         'preview_basket',      'uuid, jsonb'),$t$)
                   from (select replace(pg_get_functiondef('public.client_rpc_entry_points()'::regprocedure), E'\r', '') d) q),
  'hunk_market', (select (length(d) - length(replace(d, $t$        'stock', pg.stock, 'stock_target', pg.stock_target,
        'stock_band', round(least(1.0, pg.stock / pg.stock_target) * 6),$t$, ''))) / length($t$        'stock', pg.stock, 'stock_target', pg.stock_target,
        'stock_band', round(least(1.0, pg.stock / pg.stock_target) * 6),$t$)
                    from (select replace(pg_get_functiondef('world.market(uuid)'::regprocedure), E'\r', '') d) q),
  'hunk_runner', (select (length(d) - length(replace(d, $t$        'tax', v_r->'tax', 'wages', v_r->'wages');   -- 0315: a merchant's lap books them$t$, ''))) / length($t$        'tax', v_r->'tax', 'wages', v_r->'wages');   -- 0315: a merchant's lap books them$t$)
                    from (select replace(pg_get_functiondef('cmd.run_manifest(uuid,jsonb)'::regprocedure), E'\r', '') d) q),
  'here', to_regprocedure('cmd.trade_each(uuid,jsonb,integer,boolean)') is not null
          or to_regprocedure('world.usual_mid(numeric,numeric,numeric,numeric,numeric,integer,numeric,numeric,numeric,numeric)') is not null,
  'name_free', not exists (select 1 from public.players p where p.company_name = 'Casa Cesto 0564'),
  'runner', to_regprocedure('cmd.run_manifest(uuid,jsonb)') is not null and to_regprocedure('cmd.manifest_refused(uuid,text,text,text,text)') is not null
            and has_function_privilege('authenticated', 'cmd.trade_basket(uuid,jsonb,integer)', 'execute'),
  'beat_ms', (select round(avg(b.ms)) from public.arrivals_beats b where b.at > now() - interval '5 minutes'),
  'lisbon', (select jsonb_agg(jsonb_build_object('good', g.code, 'mid', world.mid_price(pg.port_id, pg.good_id, pg.stock), 'usual', u.usual,
                                                 'pct', round(world.mid_price(pg.port_id, pg.good_id, pg.stock) / nullif(u.usual, 0), 2)) order by g.code)
               from public.ports p
               join public.port_goods pg on pg.port_id = p.id
               join public.goods g on g.id = pg.good_id
              cross join lateral (select world.mid_from_terms(
                                     g.base_value * case when g.premium_port_id is null then 1 else public.premium_lift() end,
                                     pg.affinity, pg.demand, pg.haul, 0, pg.stock_target, pg.stock_target, 0, 0, p.dev_commerce,
                                     public.wc_num('price_elasticity'), public.wc_num('mid_dev_discount'),
                                     public.wc_num('price_band_lo'), public.wc_num('price_band_hi')) as usual) u
              where p.code = 'LIS' and p.kind = 'HARBOUR' and public.port_offers(pg.port_id, pg.good_id))) as r;
rollback;
