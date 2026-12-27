-- 0567 MEASURE (read only; one statement): what world.needs_me() will cost on prod, BEFORE it is there. The read's own statement, written
-- out here for one company (the one with the most fleets, so the dearest), run TWICE in one transaction: the first warms the plans and the
-- pages, the second is the figure. Only stable functions are called (public.fleet_state, public.storage_used, public.storage_cap,
-- public.land_on, public.land_progress); nothing is written. Run with the gate green, one reader at a time.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/ux-needs/measure-0567.sql
-- Answer: first_ms, second_ms, the kinds it found, and how big the company is (fleets, ships, orders ever, Storage lines).
begin transaction read only;
set local statement_timeout = '15s';
with who as materialized (
  select f.player_id as id from public.fleets f join public.players p on p.id = f.player_id and not p.is_npc
   group by f.player_id order by count(*) desc, f.player_id limit 1
), t0 as materialized (select clock_timestamp() as t, who.id from who
), r1 as materialized (
  select t0.t as t0, t0.id,
    (select jsonb_agg(x.kind) from (
       select case when j.fleet_id is not null and j.paused_reason is not null then 'stopped'
                   when j.fleet_id is not null and j.last->>'wait' like 'E\_%' and j.next_at > now() then 'waiting'
                   when st.s = 'wrecked' and f.port_id is not null and exists (select 1 from public.ships s where s.fleet_id = f.id) then 'wrecked'
                   when r.id is not null and r.paused_reason in ('reserve', 'losing', 'off_route', 'error') then 'route'
                   when j.fleet_id is null and r.id is null and st.s = 'port' and f.status = 'DOCKED'
                        and exists (select 1 from public.ships s where s.fleet_id = f.id)
                        and not (coalesce(lo.status in ('pending', 'active'), false)
                                 or exists (select 1 from public.orders o where o.fleet_id = f.id and o.status = 'pending')) then
                     case when (select count(distinct e.key) from public.ships s cross join lateral jsonb_each(s.cargo) e
                                 where s.fleet_id = f.id and jsonb_typeof(e.value) = 'number' and (e.value)::text::numeric > 0) = 0 then 'idle'
                          when lo.verb = 'SAIL' then 'cargo' end
              end as kind
         from public.fleets f
         left join public.ports pt on pt.id = f.port_id
         left join public.fleet_jobs j on j.fleet_id = f.id
         left join public.standing_routes r on r.fleet_id = f.id
         left join lateral (select o.verb, o.status from public.orders o where o.fleet_id = f.id order by o.seq desc limit 1) lo on true
        cross join lateral (select public.fleet_state(f.id) as s) st
        where f.player_id = t0.id
       union all
       select 'choice' from public.sea_choices c join public.voyages v on v.id = c.voyage_id and v.status = 'SAILING' and v.eta > now()
        where c.player_id = t0.id and c.state = 'open' and c.chosen is null and c.appears_at <= now()
       union all
       select 'storage' from (select distinct ps.port_id from public.player_storage ps where ps.player_id = t0.id and ps.qty > 0) d
        cross join lateral (select public.storage_used(t0.id, d.port_id) as used, public.storage_cap(d.port_id) as cap) u
        where u.cap > 0 and u.used >= u.cap
       union all
       select case when y.waiting > 0 or y.found_waiting <> '{}'::jsonb then 'shed'
                   when y.action is not null and (coalesce((pr.j->>'stopped')::boolean, false) or coalesce((pr.j->>'done')::boolean, false)) then 'collect' end
         from public.land_parties y
         left join lateral (select public.land_progress(y.id, now()) as j where y.action is not null and y.waiting = 0 and y.found_waiting = '{}'::jsonb) pr on true
        where y.player_id = t0.id and public.land_on()) x) as kinds
    from t0
), t1 as materialized (select r1.*, clock_timestamp() as t1 from r1
), r2 as materialized (
  select t1.t0, t1.t1, t1.id, t1.kinds,
    (select jsonb_agg(x.kind) from (
       select case when j.fleet_id is not null and j.paused_reason is not null then 'stopped'
                   when j.fleet_id is not null and j.last->>'wait' like 'E\_%' and j.next_at > now() then 'waiting'
                   when st.s = 'wrecked' and f.port_id is not null and exists (select 1 from public.ships s where s.fleet_id = f.id) then 'wrecked'
                   when r.id is not null and r.paused_reason in ('reserve', 'losing', 'off_route', 'error') then 'route'
                   when j.fleet_id is null and r.id is null and st.s = 'port' and f.status = 'DOCKED'
                        and exists (select 1 from public.ships s where s.fleet_id = f.id)
                        and not (coalesce(lo.status in ('pending', 'active'), false)
                                 or exists (select 1 from public.orders o where o.fleet_id = f.id and o.status = 'pending')) then
                     case when (select count(distinct e.key) from public.ships s cross join lateral jsonb_each(s.cargo) e
                                 where s.fleet_id = f.id and jsonb_typeof(e.value) = 'number' and (e.value)::text::numeric > 0) = 0 then 'idle'
                          when lo.verb = 'SAIL' then 'cargo' end
              end as kind
         from public.fleets f
         left join public.ports pt on pt.id = f.port_id
         left join public.fleet_jobs j on j.fleet_id = f.id
         left join public.standing_routes r on r.fleet_id = f.id
         left join lateral (select o.verb, o.status from public.orders o where o.fleet_id = f.id order by o.seq desc limit 1) lo on true
        cross join lateral (select public.fleet_state(f.id) as s) st
        where f.player_id = t1.id
       union all
       select 'choice' from public.sea_choices c join public.voyages v on v.id = c.voyage_id and v.status = 'SAILING' and v.eta > now()
        where c.player_id = t1.id and c.state = 'open' and c.chosen is null and c.appears_at <= now()
       union all
       select 'storage' from (select distinct ps.port_id from public.player_storage ps where ps.player_id = t1.id and ps.qty > 0) d
        cross join lateral (select public.storage_used(t1.id, d.port_id) as used, public.storage_cap(d.port_id) as cap) u
        where u.cap > 0 and u.used >= u.cap
       union all
       select case when y.waiting > 0 or y.found_waiting <> '{}'::jsonb then 'shed'
                   when y.action is not null and (coalesce((pr.j->>'stopped')::boolean, false) or coalesce((pr.j->>'done')::boolean, false)) then 'collect' end
         from public.land_parties y
         left join lateral (select public.land_progress(y.id, now()) as j where y.action is not null and y.waiting = 0 and y.found_waiting = '{}'::jsonb) pr on true
        where y.player_id = t1.id and public.land_on()) x) as kinds2
    from t1
), t2 as materialized (select r2.*, clock_timestamp() as t2 from r2)
select jsonb_build_object(
  'head', (select max(version) from supabase_migrations.schema_migrations),
  'beat_ms', (select round(avg(b.ms)) from public.arrivals_beats b where b.at > now() - interval '5 minutes'),
  'first_ms', round((extract(epoch from t2.t1 - t2.t0) * 1000)::numeric, 1),
  'second_ms', round((extract(epoch from t2.t2 - t2.t1) * 1000)::numeric, 1),
  'kinds', (select jsonb_agg(k) from jsonb_array_elements(t2.kinds2) k where k <> 'null'::jsonb),
  'fleets', (select count(*) from public.fleets f where f.player_id = t2.id),
  'ships', (select count(*) from public.ships s where s.player_id = t2.id),
  'orders', (select count(*) from public.orders o where o.player_id = t2.id),
  'storage_lines', (select count(*) from public.player_storage ps where ps.player_id = t2.id),
  'jobs', (select count(*) from public.fleet_jobs j where j.player_id = t2.id)) as r
  from t2;
rollback;
