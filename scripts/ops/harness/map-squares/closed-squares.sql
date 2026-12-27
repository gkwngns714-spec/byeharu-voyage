-- 0573 (owner row 413): read only. Every company fleet in, bound for or sailing from a harbour of a square that is not open (public.map_squares,
-- 0570), and every company whose capital or an HQ lies in one. The owner chose a fresh world on launch day: nothing here is moved.
begin transaction read only;
set local statement_timeout = '15s';
with sq as (select s.id, s.name from public.map_squares s where not s.open),
fl as (
  select 'fleet' as what, pl.company_name as company, f.name as name, f.status as status,
         coalesce(pp.code, dp.code) as at_or_to, op.code as from_code,
         coalesce(public.square_of(pp.lat::float8, pp.lon::float8), public.square_of(dp.lat::float8, dp.lon::float8)) as sq_at,
         public.square_of(op.lat::float8, op.lon::float8) as sq_from,
         public.square_of(f.lat::float8, f.lon::float8) as sq_point
    from public.fleets f
    join public.players pl on pl.id = f.player_id and not pl.is_npc and pl.retired_at is null
    left join public.ports pp on pp.id = f.port_id
    left join public.voyages v on v.fleet_id = f.id and v.status = 'SAILING'
    left join public.ports dp on dp.id = v.dest_port_id
    left join public.ports op on op.id = v.origin_port_id),
co as (
  select 'capital' as what, pl.company_name as company, n.code as name, null::text as status, cap.code as at_or_to, null::text as from_code,
         public.square_of(cap.lat::float8, cap.lon::float8) as sq_at, null::text as sq_from, null::text as sq_point
    from public.players pl join public.nations n on n.id = pl.nation_id join public.ports cap on cap.code = n.capital_port_code and cap.kind = 'HARBOUR'
   where not pl.is_npc and pl.retired_at is null
  union all
  select 'hq', pl.company_name, h.slot::text, null, p.code, null, public.square_of(p.lat::float8, p.lon::float8), null, null
    from public.company_hqs h join public.players pl on pl.id = h.player_id and not pl.is_npc and pl.retired_at is null join public.ports p on p.id = h.port_id)
select x.what, x.company, x.name, x.status, x.at_or_to, x.from_code, coalesce(a.id, b.id, c.id) as square, coalesce(a.name, b.name, c.name) as square_name
  from (select * from fl union all select * from co) x
  left join sq a on a.id = x.sq_at
  left join sq b on b.id = x.sq_from
  left join sq c on c.id = x.sq_point
 where a.id is not null or b.id is not null or c.id is not null
 order by x.company, x.what, x.name;
commit;
