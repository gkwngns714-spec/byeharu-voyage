-- READS-FAST 6 (0547): world.fleets' READ for the owner's company (JOOHOON HA), profiled. world.fleets is VOLATILE (it winds the calendar and settles
-- her voyages): it is NOT called. Its answer is its last SELECT, every function of which is STABLE (provolatile 's'): that SELECT is run here, word for
-- word, for her (her identity for this transaction alone; functions tracked for it alone). A PROD CHECK: read-only, ONE statement; ROLLBACK.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/reads-fast/profile-fleets.sql
begin transaction read only;
set local statement_timeout = '15s';
set local track_functions = 'all';
with who as materialized (
  select p.id, set_config('request.jwt.claim.sub', p.auth_uid::text, true) as a,
         set_config('request.jwt.claims', json_build_object('sub', p.auth_uid)::text, true) as b
    from public.players p where p.id = 'c85b31cb-8274-4801-999d-6c40f57ddf74'
), t0 as materialized (select clock_timestamp() as t, who.id as v_player from who
), rd as materialized (
  select (select coalesce(jsonb_agg(jsonb_build_object(
    'id', f.id, 'name', f.name, 'status', f.status, 'version', f.version,
    'port', (select code from public.ports where id = f.port_id),
    'anchor', case when f.lat is not null then jsonb_build_array(f.lat, f.lon) end,
    'busy_until', f.busy_until,
    'speed_kn', case when exists (select 1 from public.ships s where s.fleet_id = f.id) then voyage.fleet_speed(f.id) else 0 end,
    'endurance_days', round(voyage.endurance_days(f.id), 1),
    'free_hold', public.fleet_free_hold(f.id),
    'wave', public.fleet_wave(f.id),
    'cargo_basis', public.fleet_cargo_basis_map(f.id),
    'officer_pct', jsonb_build_object(
        'NAVIGATOR',     round(public.crew_pct(f.id, null, 'speed')      * 100, 2),
        'QUARTERMASTER', round(public.crew_pct(f.id, null, 'hold')       * 100, 2),
        'SURGEON',       round(public.crew_pct(f.id, null, 'crew_saved') * 100, 2),
        'PURSER',        round(public.crew_pct(f.id, null, 'spread')     * 100, 2)),
    'crew', world.crew_bonuses(f.id),
    'voyage', (select world.voyage_view(v.id, true) from public.voyages v where v.fleet_id = f.id and v.status = 'SAILING'),
    'ships', sv.ships,
    'totals', public.fleet_totals(f.id, sv.ships),
    'queue', cmd.queue(f.id))
    || case when f.ready_at > now() then jsonb_build_object('ready_at', f.ready_at) else '{}'::jsonb end
    || case when f.busy_until is not null then public.battle_navy_served(f.id) else '{}'::jsonb end
    || coalesce((select jsonb_build_object('peace_until', x.u) from (select public.fleet_peace_until(f.id) as u) x where x.u > now()), '{}'::jsonb)
    order by f.created_at), '[]'::jsonb)
    from public.fleets f
   cross join lateral (select coalesce(jsonb_agg(world.ship_view(s.id) order by s.is_flagship desc, s.name), '[]'::jsonb) as ships
                 from public.ships s where s.fleet_id = f.id offset 0) sv
   where f.player_id = t0.v_player) as r, t0.t as t0 from t0
), t1 as materialized (select rd.r, rd.t0, clock_timestamp() as t from rd)
select jsonb_build_object(
  'head', (select max(version) from supabase_migrations.schema_migrations),
  'beat_ms', (select round(avg(b.ms)) from public.arrivals_beats b where b.at > now() - interval '5 minutes'),
  'ms', (select round(extract(epoch from t - t0) * 1000) from t1), 'bytes', (select length(r::text) from t1),
  'fns', (select jsonb_agg(jsonb_build_array(f.schemaname || '.' || f.funcname, f.calls, round(f.total_time::numeric), round(f.self_time::numeric)) order by f.total_time desc)
            from (select * from pg_stat_xact_user_functions, t1 order by total_time desc limit 40) f)) as r;
rollback;
