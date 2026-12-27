-- 0541 EUROPE ONLY, DETAIL (read only; one statement): every player fleet not lying DOCKED at her home, where she lies and its rung, her job and route.
begin transaction read only;
set local statement_timeout = '15s';
select jsonb_agg(jsonb_build_object(
         'home', public.sea_home(f.player_id), 'at', p.code, 'status', f.status, 'state', (select c.state from public.fleet_census(f.id) c),
         'rung', (select z.title_min from public.sea_leg_asks a join public.sea_zones z on z.code = a.zones[1] where a.from_port = f.port_id and a.to_port = f.port_id),
         'nation', n.code, 'job', (select jsonb_build_object('kind', j.kind, 'paused', j.paused_reason, 'next_at', j.next_at) from public.fleet_jobs j where j.fleet_id = f.id),
         'route', (select jsonb_build_object('paused', r.paused_reason) from public.standing_routes r where r.fleet_id = f.id),
         'orders', (select count(*) from public.orders o where o.fleet_id = f.id and o.status in ('pending', 'active')),
         'ready_at_future', f.ready_at > now(), 'title', public.title_level(f.player_id)) order by p.code) as fleets
  from public.fleets f join public.players pl on pl.id = f.player_id and not pl.is_npc and pl.retired_at is null
  left join public.nations n on n.id = pl.nation_id
  left join public.ports p on p.id = f.port_id
 where not (p.code is not distinct from public.sea_home(f.player_id) and f.status = 'DOCKED')
    or exists (select 1 from public.standing_routes r where r.fleet_id = f.id) or public.sea_home(f.player_id) <> 'LIS';
rollback;
