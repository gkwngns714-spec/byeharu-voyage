-- R2 week prices: the knobs and switches the weekly list leans on, and the sizes it would touch. Read-only, one statement, catalog + world_config only.
begin transaction read only;
set local statement_timeout = '15s';
select (select jsonb_object_agg(c.key, c.value) from public.world_config c
         where c.key ~ '^(drift_|game_day_seconds|glut_|price_|world_event|world_events_enabled|economy_closed|seen_prices|first_cargo|fair|want_|stock_regen|restock|premium_goods|bargain|buy_tax|npc_laps|market_clock_anchor|city_treasury)') as knobs,
       (select jsonb_object_agg(c.relname, c.reltuples::bigint) from pg_class c join pg_namespace n on n.oid = c.relnamespace
         where n.nspname = 'public' and c.relname in ('port_goods', 'price_history', 'price_history_hour', 'world_news', 'trade_daily', 'active_buffs')) as rows,
       (select max(version) from supabase_migrations.schema_migrations) as head;
rollback;
