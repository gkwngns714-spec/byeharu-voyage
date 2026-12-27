begin transaction read only;
set local statement_timeout = '15s';
select h.code, h.name, h.lat, h.lon, h.zone, h.zone_rung, h.knob,
       (h.zone_rung <= h.knob) as open_today,
       (h.lon >= -30 and h.lon < 45 and h.lat >= 30 and h.lat < 75) as open_squares
  from (select p.code, p.name, p.lat, p.lon, z.code as zone, z.title_min as zone_rung,
               (select (c.value #>> '{}')::numeric::int from public.world_config c where c.key = 'seas_open_rung') as knob
          from public.ports p
          left join public.sea_zones z on z.code = public.harbour_zone(p.id)
         where p.kind = 'HARBOUR') h
 where (h.zone_rung <= h.knob) is distinct from (h.lon >= -30 and h.lon < 45 and h.lat >= 30 and h.lat < 75)
 order by h.lon;
commit;
