-- READS-FAST 4: the owner's other HQ reads, one each, timed and profiled together (her identity for this transaction alone; functions tracked for it
-- alone). STABLE reads only (world.fleets and world.market are VOLATILE: not called). A PROD CHECK: read-only, ONE statement; ROLLBACK.
begin transaction read only;
set local statement_timeout = '15s';
set local track_functions = 'all';
with who as materialized (
  select p.id, (select f.port_id from public.fleets f where f.player_id = p.id order by f.created_at limit 1) as port,
         set_config('request.jwt.claim.sub', p.auth_uid::text, true) as a,
         set_config('request.jwt.claims', json_build_object('sub', p.auth_uid)::text, true) as b
    from public.players p where p.id = 'c85b31cb-8274-4801-999d-6c40f57ddf74'
), t0 as materialized (select clock_timestamp() as t, who.port from who
), y as materialized (select length(world.building_yard(t0.port)::text) as n, t0.t as t0 from t0
), y1 as materialized (select y.*, clock_timestamp() as t from y
), pl as materialized (select length(world.player()::text) as n, y1.t as t0 from y1
), pl1 as materialized (select pl.*, clock_timestamp() as t from pl
), sz as materialized (select length(world.sea_zone_map()::text) as n, pl1.t as t0 from pl1
), sz1 as materialized (select sz.*, clock_timestamp() as t from sz
), lv as materialized (select length(world.levels()::text) as n, sz1.t as t0 from sz1
), lv1 as materialized (select lv.*, clock_timestamp() as t from lv
), sc as materialized (select length(world.sea_conditions()::text) as n, lv1.t as t0 from lv1
), sc1 as materialized (select sc.*, clock_timestamp() as t from sc)
select jsonb_build_object(
  'port', (select port from who),
  'yard_ms', (select round(extract(epoch from t - t0) * 1000) from y1),
  'player_ms', (select round(extract(epoch from t - t0) * 1000) from pl1),
  'sea_zone_map_ms', (select round(extract(epoch from t - t0) * 1000) from sz1),
  'levels_ms', (select round(extract(epoch from t - t0) * 1000) from lv1),
  'sea_conditions_ms', (select round(extract(epoch from t - t0) * 1000) from sc1),
  'fns', (select jsonb_agg(jsonb_build_array(f.schemaname || '.' || f.funcname, f.calls, round(f.total_time::numeric), round(f.self_time::numeric)) order by f.total_time desc)
            from (select * from pg_stat_xact_user_functions, sc1 order by total_time desc limit 50) f)) as r;
rollback;
