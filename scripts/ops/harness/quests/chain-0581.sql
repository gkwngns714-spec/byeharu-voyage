-- 0581 PROD CHECK (read only): (1) the four hunks' anchors, once each in the live bodies; (2) for every human company, the step she stood
-- at in the old chain (0574) and the one she stands at in the new (0581), by the facts world.quests reads. Device-kept passes are not
-- here (the server never knew them). Run before the push and after it: `moved` is the same, the anchors read 0 after. One statement.
begin transaction read only;
set local statement_timeout = '15s';
with b as (
  select replace(pg_get_functiondef('public.quest_chain()'::regprocedure), E'\r', '') as c,
         replace(pg_get_functiondef('world.quests()'::regprocedure), E'\r', '') as q),
plans as (
  select f.player_id, o.fleet_id, o.plan_id, min(o.issued_at) as first_at, count(*) filter (where o.verb = 'SAIL') as sails,
         string_agg(o.verb || ':' || coalesce(o.args->>'dest', o.args->>'good', ''), '>' order by o.seq) as lines
    from public.players p join public.fleets f on f.player_id = p.id join public.orders o on o.fleet_id = f.id
   where not p.is_npc and o.plan_id is not null
   group by f.player_id, o.fleet_id, o.plan_id),
f as (
  select pl.id, pl.quests_off_at is not null as hidden,
    (select count(*) from (select 1 from public.events e where e.player_id = pl.id and e.kind = 'BOUGHT' limit 2) x)
      >= 1 + case when pl.first_cargo->>'good' is not null then 1 else 0 end as buy,
    exists (select 1 from public.fleets fl where fl.player_id = pl.id
              and (fl.status = 'SAILING' or exists (select 1 from public.voyages v where v.fleet_id = fl.id and v.status <> 'SAILING'))) as sail,
    exists (select 1 from public.events e where e.player_id = pl.id and e.kind = 'SOLD') as sell,
    exists (select 1 from public.fleets fl join public.voyages v on v.fleet_id = fl.id and v.status = 'ARRIVED'
             where fl.player_id = pl.id and v.dest_port_id is distinct from v.origin_port_id) as new_city,
    exists (select 1 from public.events e where e.player_id = pl.id and e.kind in ('STORED', 'TAKEN', 'CARGO_MOVED')) as cargo,
    coalesce((select m.level from public.house_level_marks m where m.player_id = pl.id and m.track = 'trading'), 1) >= 2 as trading2,
    exists (select 1 from plans p where p.player_id = pl.id and p.sails >= 2) as plan_route,
    exists (select 1 from plans a join plans z on z.fleet_id = a.fleet_id and z.plan_id <> a.plan_id and z.lines = a.lines
             where a.player_id = pl.id and a.sails >= 1) as repeat_route,
    coalesce(public.week_start(now()) > public.week_start((select min(p.first_at) from plans p where p.player_id = pl.id and p.sails >= 2)), false) as week_end,
    (select count(*) from public.fleets fl where fl.player_id = pl.id and exists (select 1 from public.ships s where s.fleet_id = fl.id)) >= 2 as fleet2,
    pl.first_cargo->>'sell_at' is not null as names_city
  from public.players pl where not pl.is_npc),
s as (
  select f.*,
    case when not (buy or sail or sell or new_city or cargo or trading2 or plan_route or repeat_route or week_end or fleet2) then 'look_port'
         when not buy then 'buy' when not plan_route then 'plan_route' when not sail then 'sail' when not sell then 'sell' when not new_city then 'new_city'
         when not cargo then 'cargo' when not trading2 then 'trading2' when not repeat_route then 'repeat_route' when not week_end then 'week_end'
         when not fleet2 then 'fleet2' else 'over' end as was,
    case when not sail then 'sail' when not (buy or plan_route or cargo or repeat_route or week_end or fleet2) then 'prices'
         when not buy then 'buy' when not plan_route then 'plan_route' when not cargo then 'cargo' when not repeat_route then 'repeat_route'
         when not week_end then 'week_end' when not fleet2 then 'fleet2' else 'over' end as is_now
  from f)
select (length(b.c) - length(replace(b.c, $h$    (7,  'sell',      'act'),$h$, ''))) / length($h$    (7,  'sell',      'act'),$h$) as chain_rows,
       (length(b.c) - length(replace(b.c, $h$11 Repeat the route and 12 Week's end came with 0574$h$, ''))) / length($h$11 Repeat the route and 12 Week's end came with 0574$h$) as chain_words,
       (length(b.q) - length(replace(b.q, $h$    'sell',     exists$h$, ''))) / length($h$    'sell',     exists$h$) as facts,
       (length(b.q) - length(replace(b.q, $h$'done', d.done) order by d.ord)$h$, ''))) / length($h$'done', d.done) order by d.ord)$h$) as city,
       (select count(*) from s) as companies, (select count(*) from s where hidden) as hidden,
       (select count(*) from s where not sail and names_city) as told_a_city,
       (select jsonb_object_agg(m.k, m.n) from (select was || ' -> ' || is_now as k, count(*) as n from s group by 1) m) as moved
  from b;
rollback;
