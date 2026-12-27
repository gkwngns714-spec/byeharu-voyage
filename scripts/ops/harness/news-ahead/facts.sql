do $$ begin if inet_server_addr() is not null then raise exception 'local PGlite world only: this scene writes'; end if; end $$;
update public.world_config set value = 'true'::jsonb where key in ('map_squares_on', 'world_events_enabled', 'week_prices_enabled', 'economy_closed', 'price_fall_enabled');
select jsonb_build_object(
  'harbours', (select count(*) from public.ports p where p.kind = 'HARBOUR'),
  'open_harbours', (select count(*) from public.ports p where p.kind = 'HARBOUR' and not public.square_shut(public.harbour_square(p.id))),
  'open_squares', (select count(*) from public.map_squares s where s.open),
  'famine_ok', (select count(*) from public.ports p where p.kind = 'HARBOUR' and not public.square_shut(public.harbour_square(p.id))
                 and (select count(*) from public.port_goods pg join public.goods g on g.id = pg.good_id where pg.port_id = p.id and g.category in ('food','grain') and public.quay_shows(pg.port_id, pg.good_id)) >= 3),
  'festival_ok', (select count(*) from public.ports p where p.kind = 'HARBOUR' and not public.square_shut(public.harbour_square(p.id))
                 and (select count(*) from public.port_goods pg join public.goods g on g.id = pg.good_id where pg.port_id = p.id and g.category in ('drink','gems','art') and public.quay_shows(pg.port_id, pg.good_id)) >= 3),
  'players', (select jsonb_object_agg(k, n) from (select case when is_npc then 'npc' else 'human' end k, count(*) n from public.players group by 1) z),
  'fleets', (select count(*) from public.fleets),
  'port_goods', (select count(*) from public.port_goods),
  'want_period_now', public.want_period(now()),
  'knobs', (select jsonb_object_agg(key, value) from public.world_config where key like 'world_event%' or key like 'want%' or key like 'city_want%' or key like 'week_news%' or key like 'price_fall%' or key like 'drift%' or key in ('warehouse_tuns_per_tier','daily_cap_pct','economy_closed','city_wants')),
  'sheds', (select jsonb_object_agg(tier, n) from (select b.tier, count(*) n from public.port_buildings b join public.ports p on p.id = b.port_id where b.kind='warehouse' and not public.square_shut(public.harbour_square(p.id)) group by 1) z),
  'cats', (select jsonb_object_agg(category, n) from (select g.category, count(*) n from public.goods g group by 1) z),
  'price_weeks', (select count(*) from public.price_weeks),
  'cron', (select to_regclass('cron.job') is not null)
) as facts;
