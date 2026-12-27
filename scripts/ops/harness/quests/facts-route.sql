-- 0574 PROD CHECK (read only): the three route steps' facts for every human company, by key (the read's own statement, no write).
-- world.quests is STABLE; this file calls nothing volatile, only selects. One statement.
begin transaction read only;
set local statement_timeout = '15s';
select count(*) as companies,
       count(*) filter (where plan_at is not null) as plan_route,
       count(*) filter (where repeat) as repeat_route,
       count(*) filter (where plan_at is not null and public.week_start(now()) > public.week_start(plan_at)) as week_end,
       max(orders_read) as most_orders_read
  from (
    select pl.id,
      (select count(*) from public.orders o where o.fleet_id in (select f.id from public.fleets f where f.player_id = pl.id)) as orders_read,
      (select min(p.first_at) from (
         select o.fleet_id, o.plan_id, min(o.issued_at) as first_at, count(*) filter (where o.verb = 'SAIL') as sails
           from public.orders o where o.fleet_id in (select f.id from public.fleets f where f.player_id = pl.id) and o.plan_id is not null
          group by o.fleet_id, o.plan_id) p where p.sails >= 2) as plan_at,
      exists (select 1 from (
         select o.fleet_id, o.plan_id, count(*) filter (where o.verb = 'SAIL') as sails,
                string_agg(o.verb || ':' || coalesce(o.args->>'dest', o.args->>'good', ''), '>' order by o.seq) as lines
           from public.orders o where o.fleet_id in (select f.id from public.fleets f where f.player_id = pl.id) and o.plan_id is not null
          group by o.fleet_id, o.plan_id) a
         join (
         select o.fleet_id, o.plan_id,
                string_agg(o.verb || ':' || coalesce(o.args->>'dest', o.args->>'good', ''), '>' order by o.seq) as lines
           from public.orders o where o.fleet_id in (select f.id from public.fleets f where f.player_id = pl.id) and o.plan_id is not null
          group by o.fleet_id, o.plan_id) b on b.fleet_id = a.fleet_id and b.plan_id <> a.plan_id and b.lines = a.lines
        where a.sails >= 1) as repeat
    from public.players pl where not pl.is_npc) q;
rollback;
