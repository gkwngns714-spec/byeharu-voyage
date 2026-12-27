-- 0587 PRE-CHECK OF EXISTING COMPANY PROGRESS (read only; run once BEFORE the push, and once after: the rows must be the same,
-- because no fact changes). One statement. It calls public.week_start (STABLE) and nothing that writes; it does NOT call world.quests
-- (that read answers only for the caller). The facts below are world.quests' own (0571, 0574, 0581), re-read for every company of
-- people, so the read is over her own events, voyages, orders and fleets by key: a few dozen companies.
--   One row for each place the companies stand: `was` = the first step not done in the old order, `is` = in the new order, `n` =
--   how many companies, `done` = how many steps they have done (the same in both orders).
--   What to expect, whatever the counts:  was = is  for every row but one kind:  was week_end, is fleet2  (on quest 8, one fleet).
--   A row "was fleet2, is fleet2, done 8" is a company past quest 8 with one fleet: same step, 8 steps done before and after.
--   A row "was week_end, is week_end, done 8" is a company on quest 8 with a second fleet already.
--   `hidden` companies (Menu, Hide quests) see no line; they are counted in their own row.
--   Not seen from here: steps a player passed on her own device (a look step she looked at, an old Skip).
begin transaction read only;
set local statement_timeout = '15s';
with pl as (
  select p.id, p.quests_off_at is not null as hidden, case when p.first_cargo->>'good' is not null then 1 else 0 end as given
    from public.players p where not coalesce(p.is_npc, true)),
plans as (
  select f.player_id, o.fleet_id, o.plan_id, min(o.issued_at) as first_at, count(*) filter (where o.verb = 'SAIL') as sails,
         string_agg(o.verb || ':' || coalesce(o.args->>'dest', o.args->>'good', ''), '>' order by o.seq) as lines
    from public.orders o join public.fleets f on f.id = o.fleet_id join pl on pl.id = f.player_id
   where o.plan_id is not null group by f.player_id, o.fleet_id, o.plan_id),
f as (
  select pl.id, pl.hidden,
         exists (select 1 from public.fleets fl where fl.player_id = pl.id
                  and (fl.status = 'SAILING' or exists (select 1 from public.voyages v where v.fleet_id = fl.id and v.status <> 'SAILING'))) as sail,
         (select count(*) from (select 1 from public.events e where e.player_id = pl.id and e.kind = 'BOUGHT' limit 2) b) >= pl.given + 1 as buy,
         exists (select 1 from plans a where a.player_id = pl.id and a.sails >= 2) as plan_route,
         exists (select 1 from public.events e where e.player_id = pl.id and e.kind in ('STORED', 'TAKEN', 'CARGO_MOVED')) as cargo,
         exists (select 1 from plans a join plans b on b.fleet_id = a.fleet_id and b.plan_id <> a.plan_id and b.lines = a.lines
                  where a.player_id = pl.id and a.sails >= 1) as repeat_route,
         coalesce(public.week_start(now()) > public.week_start((select min(a.first_at) from plans a where a.player_id = pl.id and a.sails >= 2)), false) as week_end,
         (select count(*) from public.fleets fl where fl.player_id = pl.id and exists (select 1 from public.ships s where s.fleet_id = fl.id)) >= 2 as fleet2
    from pl),
g as (
  select f.*, (f.buy or f.plan_route or f.cargo or f.repeat_route or f.week_end or f.fleet2) as prices from f),
s as (
  select g.id, g.hidden,
         1 + g.sail::int + g.prices::int + g.buy::int + g.plan_route::int + g.cargo::int + g.repeat_route::int + g.week_end::int + g.fleet2::int as done,
         case when not g.sail then 'sail' when not g.prices then 'prices' when not g.buy then 'buy' when not g.plan_route then 'plan_route'
              when not g.cargo then 'cargo' when not g.repeat_route then 'repeat_route'
              when not g.week_end then 'week_end' when not g.fleet2 then 'fleet2' else 'over' end as was,
         case when not g.sail then 'sail' when not g.prices then 'prices' when not g.buy then 'buy' when not g.plan_route then 'plan_route'
              when not g.cargo then 'cargo' when not g.repeat_route then 'repeat_route'
              when not g.fleet2 then 'fleet2' when not g.week_end then 'week_end' else 'over' end as is_now
    from g)
select s.hidden, s.was, s.is_now as "is", s.done, count(*) as n
  from s group by s.hidden, s.was, s.is_now, s.done order by s.hidden, s.done, s.was;
rollback;
