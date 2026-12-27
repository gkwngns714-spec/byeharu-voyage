-- 0563 BEFORE (read only; one statement): prod's head, each of the three hunks' OLD text in its live body once, nothing of 0563 there,
-- what the probe leans on (it founds two companies at Lisbon, sails one out through voyage.depart, and is rolled back), and the load the
-- light would add: companies, their fleets, their voyages of the last 24 hours (a note is written at each departure and each arrival).
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/ux-prices/before-0563.sql
-- Expected: head 20260818000562; hunks all 1; here false; names_free true; lisbon true; far true; fog and hq_cities as the owner lit them.
begin transaction read only;
set local statement_timeout = '15s';
with h(fn, old) as (values
    ('voyage.settle(uuid,timestamp with time zone)', $t$    perform public.chart_mark(f.player_id, v.id);
$t$),
    ('voyage.depart(uuid,jsonb,uuid,uuid,timestamp with time zone)', $t$    perform public.sea_choice_plan(v_voyage, p_at);   -- 0486: does this long trip meet a storm, a wreck or a strange sail? (dark: one knob read; never raises)
$t$),
    ('public.client_rpc_entry_points()', $t$      ('world',       'watchlist',             'uuid'),$t$)
)
select (select max(version) from supabase_migrations.schema_migrations) as head, jsonb_build_object(
  'hunks', (select jsonb_object_agg(h.fn, (length(d.def) - length(replace(d.def, h.old, ''))) / length(h.old))
              from h cross join lateral (select replace(pg_get_functiondef(h.fn::regprocedure), E'\r', '') as def) d),
  'here', to_regclass('public.seen_prices') is not null or to_regclass('public.company_pins') is not null
          or to_regprocedure('world.good_prices(uuid,uuid,text)') is not null
          or exists (select 1 from public.world_config c where c.key in ('seen_prices_enabled', 'seen_price_cities', 'seen_price_keep_days', 'pin_cap')),
  'names_free', not exists (select 1 from public.players p where p.company_name in ('Casa dos Precos 0563', 'Casa Alheia 0563')),
  'lisbon', exists (select 1 from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR'),
  'far', exists (select 1 from public.sea_reaches a cross join lateral jsonb_each_text(a.reaches) e(code, nm)
                  where a.code = 'LIS' and e.nm::numeric >= 1500),
  'fog', (select c.value from public.world_config c where c.key = 'chart_fog_enabled'),
  'hq_cities', (select c.value from public.world_config c where c.key = 'hq_cities_enabled'),
  'hq_nm', (select c.value from public.world_config c where c.key = 'chart_hq_nm'),
  'sight_nm', (select c.value from public.world_config c where c.key = 'chart_sight_nm'),
  'companies', (select count(*) from public.players p where not p.is_npc),
  'company_fleets', (select count(*) from public.fleets f join public.players p on p.id = f.player_id where not p.is_npc),
  'company_voyages_24h', (select count(*) from public.voyages v join public.players p on p.id = v.player_id
                           where not p.is_npc and v.departed_at > now() - interval '24 hours'),
  'offers', (select count(*) from public.port_specialties),
  'beat_ms', (select round(avg(b.ms)) from public.arrivals_beats b where b.at > now() - interval '5 minutes')) as r;
rollback;
