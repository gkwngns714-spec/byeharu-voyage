-- 0541 AFTER THE BOUNDARY AND THE MOVE HOME, at +1, +10 and +30 minutes; read only, ONE statement (stable functions only: fleet_census, fleet_tally, sea_lies,
-- sea_home, sea_open_rung). Wanted: knob 1; outside_europe = only the companies whose capital lies beyond it (prod 2026-12-02: 1, Sakai, at home);
-- no player fleet in a broken state (census states as before: port/sea, none new in wrecked); fleet_tally's merchants as before; brought_home events = the
-- fleets moved (prod: 5); refusals E_SEA_CLOSED only for legs beyond Europe; departures not near 0; beat avg under 2,000 ms, errors 0.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/europe-only/after-check.sql
begin transaction read only;
set local statement_timeout = '15s';
with fl as materialized (
  select f.id, f.player_id, f.status, c.state, public.sea_home(f.player_id) as home,
         (select z.title_min from public.sea_leg_asks a join public.sea_zones z on z.code = a.zones[1] where a.from_port = public.sea_lies(f.id) and a.to_port = a.from_port) as lies_rung,
         (select z.title_min from public.ports h join public.sea_leg_asks a on a.from_port = h.id and a.to_port = h.id join public.sea_zones z on z.code = a.zones[1]
           where h.code = public.sea_home(f.player_id)) as home_rung
    from public.fleets f join public.players pl on pl.id = f.player_id and not pl.is_npc and pl.retired_at is null
   cross join lateral public.fleet_census(f.id) c)
select jsonb_build_object(
  'read_at', now(),
  'knob', (select value from public.world_config where key = 'seas_open_rung'),
  'open_rung', public.sea_open_rung(),
  'bite', (select value from public.world_config where key = 'sea_conditions_bite'),
  'bite_npc', (select value from public.world_config where key = 'sea_conditions_bite_npc'),
  'player_fleets', (select count(*) from fl),
  'player_states', (select jsonb_object_agg(state, n) from (select state, count(*) n from fl group by state) q),
  'outside_europe', (select count(*) from fl where coalesce(lies_rung, 0) > coalesce(public.sea_open_rung(), 8)),
  'outside_europe_home_outside', (select count(*) from fl where coalesce(lies_rung, 0) > coalesce(public.sea_open_rung(), 8) and home_rung > coalesce(public.sea_open_rung(), 8)),
  'tally', public.fleet_tally(),
  'brought_home', (select count(*) from public.events e where e.kind = 'BROUGHT_HOME'),
  'refused_30m', (select coalesce(jsonb_object_agg(q.code, q.n), '{}'::jsonb) from (select o.error_code as code, count(*) as n from public.orders o join public.players p on p.id = o.player_id and not p.is_npc
                    where o.status = 'failed' and o.issued_at >= now() - interval '30 minutes' group by o.error_code) q),
  'jobs_stopped', (select coalesce(jsonb_object_agg(q.why, q.n), '{}'::jsonb) from (select j.paused_reason as why, count(*) as n from public.fleet_jobs j where j.paused_reason is not null group by 1) q),
  'departures_30m', (select count(*) from public.voyages v join public.players p on p.id = v.player_id and not p.is_npc where v.departed_at >= now() - interval '30 minutes'),
  'beats', (select jsonb_build_object('n', count(*), 'avg_ms', round(avg(b.ms)::numeric, 1), 'errors', count(*) filter (where b.error is not null))
              from public.arrivals_beats b where b.at >= now() - interval '30 minutes')
) as after;
rollback;
