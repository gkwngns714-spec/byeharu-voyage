-- after-0612.sql: READ ONLY, one select inside a read-only transaction. Run AFTER the deploy of 0612: at +1 minute and at +30 minutes.
-- WANTED: head 20260818000612 or later; door true (authenticated alone); entry 1; callers 0 (no function calls it: it is her press
-- alone); landed_30m: the presses of the last 30 minutes and the tons they put ashore (any number; each is a player's own press);
-- full_ships: as before-0612.sql (it falls only as players press).
-- A FAIL: a new migration reverses the hunk and drops the function (the migration's header). Stores put ashore are not given back.
begin transaction read only;
set local statement_timeout = '15s';
select
  (select max(version) from supabase_migrations.schema_migrations) as head,
  has_function_privilege('authenticated', 'cmd.land_stores(uuid,boolean)', 'execute') and not has_function_privilege('anon', 'cmd.land_stores(uuid,boolean)', 'execute') as door,
  (select count(*) from public.client_rpc_entry_points() e where e.function_name = 'land_stores' and e.fn is not null) as entry,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.proname <> 'land_stores' and p.proname <> 'client_rpc_entry_points' and p.prosrc ~ 'land_stores\s*\(') as callers,
  (select jsonb_build_object('presses', count(*), 'tons', coalesce(sum((e.payload ->> 'tons')::numeric), 0)) from public.events e
    where e.kind = 'STORES_LANDED' and e.created_at > now() - interval '30 minutes') as landed_30m,
  (select count(*) from public.ships s join public.fleets f on f.id = s.fleet_id join public.players p on p.id = f.player_id and not p.is_npc
    cross join (select public.wc_num('water_per_crew_day') as w, public.wc_num('food_per_crew_day') as f, public.wc_num('make_ready_days') as k) x
    where s.crew > 0 and greatest(s.water_t - s.crew * x.w * x.k, 0) + greatest(s.food_t - s.crew * x.f * x.k, 0) >= 9) as full_ships;
commit;
