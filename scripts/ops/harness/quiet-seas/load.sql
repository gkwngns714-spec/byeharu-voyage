-- QUIET SEAS, THE LOAD (0558, owner row 403). A PROD CHECK: read-only, ONE statement, no volatile function.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/quiet-seas/load.sql
-- Every NPC fleet by kind and by whether her HOME lies in a sea above the boundary (world_config seas_open_rung): how many there are, how
-- many sail now, how many merchants are laid up already; the merchants of an OPEN home whose route calls at a closed harbour (they keep
-- sailing: decided by default); and the merchants with no house on record (no home: they keep sailing). A harbour's rung is its own row
-- in public.sea_leg_asks (from = to), the first zone's public.sea_zones.title_min: the reading 0541 judges by.
begin transaction read only;
set local statement_timeout = '15s';
with k as (select (select (c.value #>> '{}')::numeric::int from public.world_config c where c.key = 'seas_open_rung') as rung),
rung as (select a.from_port as port_id, z.title_min as rung from public.sea_leg_asks a join public.sea_zones z on z.code = a.zones[1] where a.from_port = a.to_port),
fl as (
  select 'MERCHANT'::text as kind, nf.fleet_id, nh.home_port_id as home, sr.paused_reason,
         exists (select 1 from public.standing_route_stops st join rung r2 on r2.port_id = st.port_id cross join k where st.route_id = nf.route_id and r2.rung > k.rung) as calls_closed
    from public.npc_fleets nf left join public.npc_houses nh on nh.player_id = nf.player_id left join public.standing_routes sr on sr.id = nf.route_id
  union all select 'CARGO', c.fleet_id, c.home_port_id, null, false from public.cargo_ships c where c.laid_up_at is null
  union all select 'PIRATE', p.fleet_id, p.home_port, null, false from public.pirate_ships p where p.laid_up_at is null
  union all select 'NAVY', n.fleet_id, n.station_port, null, false from public.navy_ships n where n.laid_up_at is null)
select (select k.rung from k) as seas_open_rung,
       (select count(*) from rung r cross join k where r.rung > k.rung) as harbours_closed,
       (select count(*) from rung r cross join k where r.rung <= k.rung) as harbours_open,
       (select count(*) from public.npc_houses h join rung r on r.port_id = h.home_port_id cross join k where r.rung > k.rung) as houses_closed,
       (select count(*) from public.npc_houses h) as houses,
       (select jsonb_object_agg(x.kind, x.j) from (
          select fl.kind, jsonb_build_object(
                   'fleets', count(*),
                   'home_closed', count(*) filter (where r.rung > k.rung),
                   'home_closed_sailing', count(*) filter (where r.rung > k.rung and f.status in ('SAILING', 'ROUNDS')),
                   'home_open_sailing', count(*) filter (where r.rung <= k.rung and f.status in ('SAILING', 'ROUNDS')),
                   'home_closed_laid_up', count(*) filter (where r.rung > k.rung and fl.paused_reason = 'laid_up'),
                   'home_open_laid_up', count(*) filter (where r.rung <= k.rung and fl.paused_reason = 'laid_up'),
                   'home_open_calls_closed', count(*) filter (where r.rung <= k.rung and fl.calls_closed),
                   'no_home', count(*) filter (where r.rung is null)) as j
            from fl join public.fleets f on f.id = fl.fleet_id left join rung r on r.port_id = fl.home cross join k
           group by fl.kind) x) as by_kind;
commit;
