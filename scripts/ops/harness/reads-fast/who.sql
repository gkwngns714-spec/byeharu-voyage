-- READS-FAST 2: the companies (not merchants) with their fleets, ships and idle docked fleets: whose HQ is read. A PROD CHECK: read-only, ONE statement.
begin transaction read only;
set local statement_timeout = '15s';
select jsonb_agg(x order by x.ships desc) as r from (
  select p.id, p.company_name, p.created_at::date as since,
         (select count(*) from public.ships s where s.player_id = p.id) as ships,
         (select count(*) from public.fleets f where f.player_id = p.id) as fleets,
         (select count(*) from public.fleets f where f.player_id = p.id and f.status = 'DOCKED') as docked,
         (select count(*) from public.fleets f where f.player_id = p.id and f.status = 'DOCKED'
             and not exists (select 1 from public.orders o where o.fleet_id = f.id and o.status in ('pending', 'active'))) as idle,
         (select count(*) from public.fleet_jobs j where j.player_id = p.id) as jobs,
         (select count(*) from public.standing_routes r where r.player_id = p.id) as routes
    from public.players p where not p.is_npc and p.auth_uid is not null) x;
rollback;
