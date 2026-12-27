-- before-0612.sql: READ ONLY, one select inside a read-only transaction (supabase db query --linked -f). Run BEFORE the push of 0612.
-- Expect: head 20260818000611; applied false; anchor 1 (the one hunk is written against the entry points production serves); needs
-- true; knob 7; stores_in_hold true; full_ships: how many ships of companies hold stores worth a twentieth of their hold over the
-- knob's days (the ships this file is for; a figure for the after-check).
begin transaction read only;
set local statement_timeout = '15s';
select
  (select max(version) from supabase_migrations.schema_migrations) as head,
  to_regprocedure('cmd.land_stores(uuid,boolean)') is not null as applied,
  (select (length(d.def) - length(replace(d.def, $a$      ('world',       'away_done',             'timestamptz, timestamptz'),$a$, ''))) / length($a$      ('world',       'away_done',             'timestamptz, timestamptz'),$a$)
     from (select replace(pg_get_functiondef('public.client_rpc_entry_points()'::regprocedure), E'\r', '') as def) d) as anchor,
  to_regprocedure('public.fleet_trip_stores(uuid,uuid,text[])') is not null and to_regprocedure('public.fleet_state(uuid)') is not null as needs,
  (select c.value from public.world_config c where c.key = 'make_ready_days') as knob,
  (select c.value = 'false'::jsonb from public.world_config c where c.key = 'ship_stores_separate') as stores_in_hold,
  (select count(*) from public.ships s join public.fleets f on f.id = s.fleet_id join public.players p on p.id = f.player_id and not p.is_npc
    cross join (select public.wc_num('water_per_crew_day') as w, public.wc_num('food_per_crew_day') as f, public.wc_num('make_ready_days') as k) x
    where s.crew > 0 and greatest(s.water_t - s.crew * x.w * x.k, 0) + greatest(s.food_t - s.crew * x.f * x.k, 0) >= 9) as full_ships;
commit;
