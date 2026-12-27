-- 0570 after-check (when map_squares_on is lit): the switch, the squares, and every company fleet in or bound for a shut square. Read only.
begin transaction read only;
set local statement_timeout = '15s';
select (select c.value from public.world_config c where c.key = 'map_squares_on') as lit,
       (select count(*) from public.map_squares s where s.open) as open_squares,
       (select coalesce(jsonb_agg(jsonb_build_object('fleet', f.name, 'status', f.status, 'at_or_to', coalesce(pp.code, dp.code))), '[]'::jsonb)
          from public.fleets f
          join public.players pl on pl.id = f.player_id and not pl.is_npc
          left join public.ports pp on pp.id = f.port_id
          left join public.voyages v on v.fleet_id = f.id and v.status = 'SAILING'
          left join public.ports dp on dp.id = v.dest_port_id
         where public.square_shut(public.square_of(coalesce(pp.lat, dp.lat)::float8, coalesce(pp.lon, dp.lon)::float8))) as fleets_in_shut_squares,
       (select count(*) from public.quiet_ports()) as quiet_harbours;
commit;
