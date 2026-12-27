-- 0563 READ COST (read only; one statement; BEFORE the deploy, when world.good_prices is not there yet): the work one world.good_prices
-- does, written out with the functions prod already has, for EVERY company at once (19 on 2026-12-07) and one good each carries or the
-- first good by code: her light (her fleets and her HQ cities against the 254 harbours), world.price for each harbour in it, her
-- fleet's state, speed and cargo, and the stored miles from where she is. `worst` is the fog-dark case: world.price at all 254 harbours
-- for one good. Timed by the wall clock of the call against scripts/ops/harness/ux-prices/baseline.sql (clock_timestamp() is volatile
-- and is not called). One company's read is this statement's time less the baseline, less `worst`, divided by `companies`.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/ux-prices/read-cost-0563.sql
begin transaction read only;
set local statement_timeout = '15s';
with co as materialized (
  select p.id as player_id, public.chart_sight_nm(p.id)::float8 as sight from public.players p where not p.is_npc
), fl as materialized (
  select f.id, f.player_id, f.port_id, public.fleet_state(f.id) as state, voyage.fleet_speed(f.id) as speed,
         (select g.id from public.ships s cross join lateral jsonb_each(s.cargo) e join public.goods g on g.code = e.key
           where s.fleet_id = f.id order by g.code limit 1) as carried
    from public.fleets f join co on co.player_id = f.player_id
), good as materialized (
  select co.player_id, coalesce((select fl.carried from fl where fl.player_id = co.player_id and fl.carried is not null limit 1),
                                (select g.id from public.goods g order by g.code limit 1)) as good_id
    from co
), eyes as materialized (
  select fl.player_id, p.lat::float8 as lat, p.lon::float8 as lon, co.sight as nm
    from fl join co on co.player_id = fl.player_id join public.ports p on p.id = fl.port_id
  union all
  select fl.player_id, pos.lat::float8, pos.lon::float8, co.sight
    from fl join co on co.player_id = fl.player_id
   cross join lateral (select v.id from public.voyages v where v.fleet_id = fl.id and v.status = 'SAILING' order by v.departed_at desc limit 1) v
   cross join lateral voyage.position(v.id, now()) pos
   where fl.port_id is null
  union all
  select h.player_id, p.lat::float8, p.lon::float8, (select c.value::text::float8 from public.world_config c where c.key = 'chart_hq_nm')
    from public.company_hqs h join co on co.player_id = h.player_id join public.ports p on p.id = h.port_id
), lit as materialized (
  select co.player_id, p.id as port_id
    from co cross join public.ports p
   where p.kind = 'HARBOUR'
     and exists (select 1 from eyes e where e.player_id = co.player_id and voyage.gc_distance_nm(e.lat, e.lon, p.lat::float8, p.lon::float8) <= e.nm)
), priced as materialized (
  select lit.player_id, lit.port_id, pr.ask, pr.bid, public.port_offers(lit.port_id, good.good_id) as offers
    from lit join good on good.player_id = lit.player_id
    join public.port_goods pg on pg.port_id = lit.port_id and pg.good_id = good.good_id
   cross join lateral world.price(lit.port_id, good.good_id) pr
), away as materialized (
  select fl.id, count(*) as n, sum(r.nm) as nm
    from fl
    left join lateral (select y.dest_port_id from public.voyages y where y.fleet_id = fl.id and y.status = 'SAILING' order by y.departed_at desc limit 1) v0 on true
   cross join lateral voyage.reach_from(coalesce(fl.port_id, v0.dest_port_id)) r
   group by fl.id
), held as materialized (
  select fl.id, public.fleet_cargo_qty(fl.id, g.code) as units, public.fleet_cargo_basis(fl.id, g.code) as paid
    from fl join good on good.player_id = fl.player_id join public.goods g on g.id = good.good_id
), worst as materialized (
  select count(*) as n, sum(pr.bid) as s
    from public.ports p
    join public.port_goods pg on pg.port_id = p.id and pg.good_id = (select g.id from public.goods g order by g.code limit 1)
   cross join lateral world.price(p.id, pg.good_id) pr
   where p.kind = 'HARBOUR'
)
select jsonb_build_object(
  'companies', (select count(*) from co),
  'fleets', (select count(*) from fl),
  'states', (select jsonb_object_agg(q.state, q.n) from (select fl.state, count(*) as n from fl group by 1) q),
  'eyes', (select count(*) from eyes),
  'lit_rows', (select count(*) from lit),
  'lit_per_company_max', (select max(q.n) from (select count(*) as n from lit group by lit.player_id) q),
  'lit_per_company_avg', (select round(avg(q.n), 1) from (select count(*) as n from lit group by lit.player_id) q),
  'priced_rows', (select count(*) from priced),
  'away_rows', (select coalesce(sum(a.n), 0) from away a),
  'held_fleets', (select count(*) from held where units > 0),
  'worst_priced', (select w.n from worst w)) as r;
rollback;
