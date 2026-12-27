-- after-0613.sql: READ ONLY, one select inside a read-only transaction (supabase db query --linked -f). Run AFTER the push of 0613,
-- again after the owner lights wreck_dive_enabled, and at +30 minutes and the next day.
-- Expect after the push: head 20260818000613; fns 10; depart 1, settle 1, entry 3; lit false; knobs as written (chance 0.25, min_s 180,
-- appear 0.1, day_max 8, pct 0.01, max 5000, unit_min 0.5, hull 0.05, floor 0.5, keep 3, steps five lines); rows 0 (nothing is sighted dark).
-- After the light: rows by state for the last day (public.wrecks holds at most 8 a company a day, three days: a small table);
-- most_a_day never over day_max; told: WRECK events of the last day by result (her own index, one day's window).
begin transaction read only;
set local statement_timeout = '15s';
select
  (select max(version) from supabase_migrations.schema_migrations) as head,
  (select count(*) from unnest(array['public.wreck_dive_on()', 'public.wreck_next(uuid)', 'public.wreck_row(uuid)', 'public.wreck_close(uuid,text,timestamp with time zone)',
                                     'public.wreck_tell(uuid)', 'public.wreck_plan(uuid,timestamp with time zone)', 'public.wreck_settle(uuid)',
                                     'world.wrecks()', 'cmd.wreck_dive(uuid,integer)', 'cmd.wreck_take(uuid)']) u(q) where to_regprocedure(u.q) is not null) as fns,
  (select (length(d.def) - length(replace(d.def, 'perform public.wreck_plan(v_voyage, p_at);', ''))) / length('perform public.wreck_plan(v_voyage, p_at);')
     from (select pg_get_functiondef('voyage.depart(uuid,jsonb,uuid,uuid,timestamp with time zone)'::regprocedure) as def) d) as depart,
  (select (length(d.def) - length(replace(d.def, 'perform public.wreck_settle(v.id);', ''))) / length('perform public.wreck_settle(v.id);')
     from (select pg_get_functiondef('voyage.settle(uuid,timestamp with time zone)'::regprocedure) as def) d) as settle,
  (select count(*) from public.client_rpc_entry_points() e where e.function_name in ('wrecks', 'wreck_dive', 'wreck_take') and e.fn is not null) as entry,
  (select c.value from public.world_config c where c.key = 'wreck_dive_enabled') as lit,
  (select jsonb_object_agg(c.key, c.value) from public.world_config c where c.key like 'wreck\_%' and c.key <> 'wreck_dive_enabled' and c.key <> 'wreck_sells_enabled') as knobs,
  (select count(*) from public.wrecks) as rows,
  (select jsonb_object_agg(x.state, x.n) from (select w.state, count(*) as n from public.wrecks w where w.created_at > now() - interval '1 day' group by w.state) x) as last_day,
  (select max(x.n) from (select count(*) as n from public.wrecks w where w.created_at > now() - interval '1 day' group by w.player_id, (w.created_at at time zone 'utc')::date) x) as most_a_day,
  (select jsonb_object_agg(x.result, x.n) from (select e.payload->>'result' as result, count(*) as n from public.events e
                                                 where e.kind = 'WRECK' and e.created_at > now() - interval '1 day' group by 1) x) as told;
commit;
