begin transaction read only;
set local statement_timeout = '15s';
select pl.id as player, f.id as fleet, f.name, f.status, coalesce(pp.code, dp.code) as at_or_to, op.code as from_code,
       case when pp.id is not null then 'in port' else 'sailing to' end as how
  from public.fleets f
  join public.players pl on pl.id = f.player_id and not pl.is_npc
  left join public.ports pp on pp.id = f.port_id
  left join public.voyages v on v.fleet_id = f.id and v.status = 'SAILING'
  left join public.ports dp on dp.id = v.dest_port_id
  left join public.ports op on op.id = v.origin_port_id
 where not (coalesce(pp.lon, dp.lon) >= -30 and coalesce(pp.lon, dp.lon) < 45 and coalesce(pp.lat, dp.lat) >= 30 and coalesce(pp.lat, dp.lat) < 75)
    or (op.id is not null and not (op.lon >= -30 and op.lon < 45 and op.lat >= 30 and op.lat < 75));
commit;
