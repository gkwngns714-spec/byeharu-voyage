-- 0571 PROD CHECK 2 (read only): world.quests' facts for every human company, by key (the read's own statements, no write).
begin transaction read only;
set local statement_timeout = '15s';
select count(*) as companies,
       count(*) filter (where buy) as bought, count(*) filter (where sail) as sailed, count(*) filter (where sell) as sold,
       count(*) filter (where new_city) as new_city, count(*) filter (where cargo) as cargo, count(*) filter (where trading2) as trading2,
       count(*) filter (where fleet2) as fleet2
  from (
    select pl.id,
      (select count(*) from (select 1 from public.events e where e.player_id = pl.id and e.kind = 'BOUGHT' limit 2) b)
        >= 1 + case when pl.first_cargo->>'good' is not null then 1 else 0 end as buy,
      exists (select 1 from public.fleets f where f.player_id = pl.id
                and (f.status = 'SAILING' or exists (select 1 from public.voyages v where v.fleet_id = f.id and v.status <> 'SAILING'))) as sail,
      exists (select 1 from public.events e where e.player_id = pl.id and e.kind = 'SOLD') as sell,
      exists (select 1 from public.fleets f join public.voyages v on v.fleet_id = f.id and v.status <> 'SAILING'
               where f.player_id = pl.id and v.status = 'ARRIVED' and v.dest_port_id is distinct from v.origin_port_id) as new_city,
      exists (select 1 from public.events e where e.player_id = pl.id and e.kind in ('STORED', 'TAKEN', 'CARGO_MOVED')) as cargo,
      coalesce((select m.level from public.house_level_marks m where m.player_id = pl.id and m.track = 'trading'), 1) >= 2 as trading2,
      (select count(*) from public.fleets f where f.player_id = pl.id and exists (select 1 from public.ships s where s.fleet_id = f.id)) >= 2 as fleet2
    from public.players pl where not pl.is_npc) q;
rollback;
