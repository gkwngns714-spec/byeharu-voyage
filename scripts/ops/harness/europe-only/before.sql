-- 0541 EUROPE ONLY, BEFORE (read only; one statement; stable functions only: fleet_census, sea_lies, sea_home). Run on prod by the lead:
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/europe-only/before.sql
-- Answers: the switch, the companies whose capital lies outside Europe, the player fleets by state and where they lie, what the move home will write.
begin transaction read only;
set local statement_timeout = '15s';
with co as materialized (
  select pl.id, pl.company_name, n.capital_port_code as cap_code, public.sea_home(pl.id) as home,
         (select z.title_min from public.ports c join public.sea_leg_asks a on a.from_port = c.id and a.to_port = c.id join public.sea_zones z on z.code = a.zones[1]
           where c.code = public.sea_home(pl.id)) as home_rung
    from public.players pl left join public.nations n on n.id = pl.nation_id
   where not pl.is_npc and pl.retired_at is null),
fl as materialized (
  select f.id, f.player_id, f.status, f.port_id, c.state, c.ships, co.home, co.home_rung,
         (select z.title_min from public.sea_leg_asks a join public.sea_zones z on z.code = a.zones[1] where a.from_port = public.sea_lies(f.id) and a.to_port = a.from_port) as lies_rung,
         (select p.code from public.ports p where p.id = f.port_id) as at_code
    from public.fleets f join co on co.id = f.player_id
   cross join lateral public.fleet_census(f.id) c)
select jsonb_build_object(
  'bite', (select value from public.world_config where key = 'sea_conditions_bite'),
  'bite_npc', (select value from public.world_config where key = 'sea_conditions_bite_npc'),
  'knob_exists', exists (select 1 from public.world_config where key = 'seas_open_rung'),
  'companies', (select count(*) from co),
  'capital_outside_europe', (select count(*) from co where coalesce(home_rung, 0) <> 1),
  'home_is_lisbon_stand_in', (select count(*) from co where cap_code is distinct from home),
  'homes', (select jsonb_object_agg(home, n) from (select home, count(*) n from co group by home) q),
  'fleets', (select count(*) from fl),
  'fleets_by_state', (select jsonb_object_agg(state, n) from (select state, count(*) n from fl group by state) q),
  'fleets_by_status', (select jsonb_object_agg(status, n) from (select status, count(*) n from fl group by status) q),
  'fleets_at_home', (select count(*) from fl where at_code = home and status = 'DOCKED'),
  'to_move_by_state', (select jsonb_object_agg(state, n) from (select state, count(*) n from fl where not (at_code is not distinct from home and status = 'DOCKED') group by state) q),
  'outside_europe_by_state', (select jsonb_object_agg(state, n) from (select state, count(*) n from fl where coalesce(lies_rung, 0) <> 1 group by state) q),
  'empty_fleets', (select count(*) from fl where ships = 0),
  'voyages_sailing', (select count(*) from public.voyages v join fl on fl.id = v.fleet_id where v.status = 'SAILING'),
  'orders_open', (select jsonb_object_agg(status, n) from (select o.status, count(*) n from public.orders o join fl on fl.id = o.fleet_id where o.status in ('pending', 'active', 'failed') group by o.status) q),
  'jobs', (select jsonb_build_object('all', count(*), 'paused', count(*) filter (where j.paused_reason is not null), 'by_kind', jsonb_object_agg(j.kind, 1)) from public.fleet_jobs j join fl on fl.id = j.fleet_id),
  'jobs_on_fleets_to_move', (select count(*) from public.fleet_jobs j join fl on fl.id = j.fleet_id where not (fl.at_code is not distinct from fl.home and fl.status = 'DOCKED')),
  'routes', (select jsonb_build_object('all', count(*), 'running', count(*) filter (where r.paused_reason is null)) from public.standing_routes r join co on co.id = r.player_id),
  'battles_with_players', (select count(distinct b.id) from public.battles b join public.battle_sides bs on bs.battle_id = b.id join fl on fl.id = bs.fleet_id where b.status = 'FIGHTING'),
  'hq_first_not_home', (select count(*) from co join public.company_hqs h on h.player_id = co.id and h.slot = 1 join public.ports p on p.id = h.port_id where p.code <> co.home),
  'land_parties', (select count(*) from public.land_parties lp join co on co.id = lp.player_id)
) as before;
rollback;
