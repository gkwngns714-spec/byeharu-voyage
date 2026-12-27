-- 0554 BEFORE (read only; one statement): prod's head, each of the eight hunks' OLD text in its live body once, nothing of 0554 there, the
-- two checks under the names the file drops, and what the probe leans on (it founds one company at Lisbon, sails her to the nearest
-- harbour 150 miles off, and is rolled back). Also what lighting would change: the fleets of companies that hold no order (lit, those with
-- no hull that can fire sail under PAY) and the switches it stands on.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/sea-ask/before-0554.sql
-- Expected: hunks all 1; here false; checks 2; name_free true; course true. raid_orders / sea_choices / early_sighting: the switches as lit.
begin transaction read only;
set local statement_timeout = '15s';
with h(fn, old) as (values
    ('cmd.raid_order(uuid,text)', $t$    if p_order = 'FIGHT' then
$t$),
    ('world.raid_read(uuid)', $t$    'order', coalesce((select o.raid_order from public.fleet_raid_orders o where o.fleet_id = p_fleet), 'FIGHT'),
    'guns', exists (select 1 from jsonb_array_elements(v_hulls) e
                     where (e->>'attack')::numeric > 0 and (e->>'accuracy')::numeric > 0 and (e->>'hull')::numeric > 0),
$t$),
    ('voyage.freeze_order(jsonb,uuid)', $t$                               from public.fleet_raid_orders o where o.fleet_id = p_fleet), p_segments) end
$t$),
    ('public.battle_opening_stance(uuid)', $t$  select coalesce((select o.raid_order
                     from public.fleet_raid_orders o
                     join public.fleets f on f.id = o.fleet_id
                     join public.players p on p.id = f.player_id
                    where o.fleet_id = p_fleet and not p.is_npc and public.raid_orders_on()), 'FIGHT')
$t$),
    ('public.sea_choice_plan(uuid,timestamp with time zone)', $t$            v.departed_at + make_interval(secs => (v_secs * least(1, greatest(0, public.wc_num('sea_choices_appear_at'))))::double precision), p_at);
$t$),
    ('public.sea_choice_settle(uuid)', $t$    v_by := case when c.chosen is null then 'default' else 'you' end;
$t$),
    ('world.sea_choices()', $t$              where c.player_id = v_me and c.state = 'open' and c.appears_at <= now() and v.status = 'SAILING'),
$t$),
    ('public.client_rpc_entry_points()', $t$      ('world',       'sea_choices',           ''),$t$)
)
select (select max(version) from supabase_migrations.schema_migrations) as head, jsonb_build_object(
  'hunks', (select jsonb_object_agg(h.fn, (length(d.def) - length(replace(d.def, h.old, ''))) / length(h.old))
              from h cross join lateral (select replace(pg_get_functiondef(h.fn::regprocedure), E'\r', '') as def) d),
  'here', to_regclass('public.fleet_sea_orders') is not null or to_regprocedure('public.raid_order_of(uuid)') is not null
          or exists (select 1 from public.world_config c where c.key = 'sea_orders_enabled'),
  'checks', (select count(*) from pg_constraint c where c.conname in ('fleet_raid_orders_raid_order_check', 'sea_choices_decided_by_check')
                and c.conrelid in ('public.fleet_raid_orders'::regclass, 'public.sea_choices'::regclass)),
  'name_free', not exists (select 1 from public.players p where p.company_name = 'Casa da Ordem 0554'),
  'course', exists (select 1 from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR'),
  'raid_orders', (select c.value from public.world_config c where c.key = 'raid_orders_enabled'),
  'sea_choices', (select c.value from public.world_config c where c.key = 'sea_choices_enabled'),
  'early_sighting', (select c.value from public.world_config c where c.key = 'early_sighting_enabled'),
  'orders_kept', (select coalesce(jsonb_object_agg(q.raid_order, q.n), '{}'::jsonb) from (select o.raid_order, count(*) as n from public.fleet_raid_orders o group by 1) q),
  'company_fleets', (select count(*) from public.fleets f join public.players p on p.id = f.player_id where not p.is_npc),
  'company_fleets_no_order', (select count(*) from public.fleets f join public.players p on p.id = f.player_id
                               where not p.is_npc and not exists (select 1 from public.fleet_raid_orders o where o.fleet_id = f.id)),
  'sea_choice_rows', (select coalesce(jsonb_object_agg(q.k, q.n), '{}'::jsonb)
                        from (select c.state || ':' || coalesce(c.decided_by, '-') as k, count(*) as n from public.sea_choices c group by 1) q)) as r;
rollback;
