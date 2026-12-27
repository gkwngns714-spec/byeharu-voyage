-- AFTER 0556 (growth is a fast start; owner row 403), at +1 and +30 minutes, and again 30 minutes after the owner lights
-- starter_fleet_enabled. A PROD CHECK: read-only, ONE statement, cheap.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/growth-fast/after-check-0556.sql
-- It reads the catalog, eight knobs, public.house_room whole (one row a company a kind that bought room), the players that are not
-- merchants (19 on 2026-12-07) with their fleets by index, and the last hour of events through their (kind, created_at) reading.
-- No volatile function.
-- EXPECTED after the push: head 20260818000556; functions all true; in_registry 2; prices [20000, 150000, 600000]; coupon_day 0.009;
--   switch false; starter_price 25000; starter_class "barca"; column true; probe_left 0; starters_sold 0; update_row 1;
--   bought_room as before the push (before-0556.sql: one company with one FLEET step and one SHIP step) until somebody buys.
-- THE 30 MINUTES (the two knobs moved at once): rooms_opened_1h lists every step sold in the hour with its price: a FLEET step is
--   20,000, 150,000 or 600,000 and never 60,000 or 1,000,000; over_caps 0 (no company holds more fleets than her room).
--   The first day's coupon at the new rate is the 00:37 UTC run after the push: dividend-hourly/after-0495.sql shows it, about half.
-- EXPECTED once lit: starters_sold counts the companies that bought (each once); starter_fleets_1h the FLEET_BOUGHT events of the hour,
--   each 25,000; unfit_starters 0 (every fleet sold in the hour has a flagship crewed to sail). over_caps stays 0.
--   A rising unfit_starters, an over_caps above 0, or a FLEET_BOUGHT at another price is the sign to turn the switch off.
begin transaction read only;
set local statement_timeout = '15s';
select
  (select max(version) from supabase_migrations.schema_migrations) as head,
  (select jsonb_object_agg(f, to_regprocedure(f) is not null)
     from unnest(array['public.starter_fleet_on()', 'public.starter_fleet_card(uuid,uuid)',
                       'public.starter_fleet_for(uuid,uuid,timestamp with time zone)', 'world.starter_fleet(uuid)',
                       'cmd.buy_starter_fleet(uuid)']) f) as functions,
  (select (length(d) - length(replace(d, 'starter_fleet', ''))) / length('starter_fleet')
     from (select pg_get_functiondef('public.client_rpc_entry_points()'::regprocedure) as d) t) as in_registry,
  (select value from public.world_config where key = 'fleet_room_prices') as prices,
  (select value from public.world_config where key = 'fleet_room_levels') as levels,
  (select value from public.world_config where key = 'fleet_max') as free,
  (select value from public.world_config where key = 'fleet_hard_max') as top,
  (select value from public.world_config where key = 'works_coupon_day') as coupon_day,
  (select value from public.world_config where key = 'starter_fleet_enabled') as switch,
  (select value from public.world_config where key = 'starter_fleet_price') as starter_price,
  (select value from public.world_config where key = 'starter_fleet_class') as starter_class,
  exists (select 1 from information_schema.columns c
           where c.table_schema = 'public' and c.table_name = 'players' and c.column_name = 'starter_fleet_at') as "column",
  (select count(*) from public.players p where p.company_name = 'Casa da Prova 0556') as probe_left,
  (select count(*) from public.world_news w where w.key = 'update:0556') as update_row,
  (select coalesce(jsonb_agg(jsonb_build_object('kind', h.kind, 'steps', h.steps, 'houses', h.n)), '[]'::jsonb)
     from (select r.kind, r.steps, count(*) as n from public.house_room r group by r.kind, r.steps) h) as bought_room,
  (select count(*) from public.players p where not p.is_npc and p.starter_fleet_at is not null) as starters_sold,
  (select count(*) from public.players p
    where not p.is_npc
      and (select count(*) from public.fleets f where f.player_id = p.id) > (public.earned_caps(p.id) ->> 'fleet_max')::int) as over_caps,
  (select coalesce(jsonb_agg(jsonb_build_object('kind', e.payload ->> 'kind', 'step', e.payload ->> 'step', 'price', e.payload ->> 'price',
                                                'at', e.created_at) order by e.created_at), '[]'::jsonb)
     from public.events e where e.kind = 'ROOM_OPENED' and e.created_at > now() - interval '1 hour') as rooms_opened_1h,
  (select coalesce(jsonb_agg(jsonb_build_object('fleet', e.payload ->> 'fleet', 'port', e.payload ->> 'port', 'ducats', e.payload ->> 'ducats',
                                                'at', e.created_at) order by e.created_at), '[]'::jsonb)
     from public.events e where e.kind = 'FLEET_BOUGHT' and e.created_at > now() - interval '1 hour') as starter_fleets_1h,
  (select count(*) from public.events e join public.fleets f on f.player_id = e.player_id and f.name = e.payload ->> 'fleet'
    where e.kind = 'FLEET_BOUGHT' and e.created_at > now() - interval '1 hour' and public.fleet_unfit(f.id) is not null) as unfit_starters;
commit;
