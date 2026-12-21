-- 0587 PROD CHECK (read only). Run before the push and after it. One statement; it calls no function but pg_get_functiondef and to_reg*.
--   before: head 0586; lit true (the door sells only while the squares are lit); each `h_*` 1 (the hunk's old text is in the live body
--           once: unstick_n 4 uses, the other bodies 1); new_fns 0; doors 0; open_to_others 0; old_leg true; leg_callers "sea_routes" alone; tbl false;
--           knob null; word 0; news 0; squares 288, open 15; probe_left 0. Also read, not judged: sea_levels_bite, and canaries_title (the
--           level the Canaries' sea asks: while it is above 1 a new company is not sold the Canaries' square, E_SQUARE_NO_PORT)
--   after:  head 0587; every `h_*` 0 (unstick_n 0, plan_week_line still 1, entry 1); new_fns 11; doors 3 (authenticated alone);
--           open_to_others 0; old_leg false; leg_callers "sea_routes"; tbl true; knob the ladder; word 1; news 1; squares 288, open 15
--           (the world's squares unmoved); probe_left 0
begin transaction read only;
with d as (
  select replace(pg_get_functiondef('public.square_refusal(uuid,text[])'::regprocedure), E'\r', '') as refusal,
         replace(pg_get_functiondef('voyage.reach_passage(uuid,uuid,uuid,numeric)'::regprocedure), E'\r', '') as reach,
         replace(pg_get_functiondef('public.sea_routes(uuid,integer,numeric,jsonb)'::regprocedure), E'\r', '') as routes,
         replace(pg_get_functiondef('public.company_bring_home(uuid)'::regprocedure), E'\r', '') as home,
         replace(pg_get_functiondef('public.company_unstick(uuid)'::regprocedure), E'\r', '') as unstick,
         replace(pg_get_functiondef('public.company_rate_line(text)'::regprocedure), E'\r', '') as rate,
         replace(pg_get_functiondef('public.client_rpc_entry_points()'::regprocedure), E'\r', '') as reg),
n as (select array['public.square_shut_for(uuid,text)', 'public.square_touches_open(uuid,text)', 'public.square_price_for(uuid)', 'public.square_reach(uuid,text)',
                   'public.company_seas_shut(uuid)', 'public.square_barred(uuid,text,text[])',
                   'public.square_open_refusal(uuid,text)', 'public.leg_squares(uuid,uuid,uuid)', 'world.my_squares()', 'world.square_offer(text)',
                   'cmd.open_square(text)'] as fns)
select (select max(version) from supabase_migrations.schema_migrations) as head,
       (select c.value from public.world_config c where c.key = 'map_squares_on') as lit,
       (select c.value from public.world_config c where c.key = 'sea_conditions_bite') as sea_levels_bite,
       (length(d.refusal) - length(replace(d.refusal, E'   where public.square_shut(s.id)\n', ''))) / length(E'   where public.square_shut(s.id)\n') as h_refusal,
       (length(d.reach) - length(replace(d.reach, '(a.id = p_from or not public.square_shut(public.square_of(p.lat::float8, p.lon::float8)))', '')))
         / length('(a.id = p_from or not public.square_shut(public.square_of(p.lat::float8, p.lon::float8)))') as h_reach,
       (length(d.routes) - length(replace(d.routes, E'    select d.a, d.b, public.leg_squares(d.a, d.b) as squares\n', ''))) / length(E'    select d.a, d.b, public.leg_squares(d.a, d.b) as squares\n') as h_routes,
       (length(d.home) - length(replace(d.home, '     or public.square_shut(public.harbour_square(v_home)) then', ''))) / length('     or public.square_shut(public.harbour_square(v_home)) then') as h_home,
       (length(d.unstick) - length(replace(d.unstick, 'public.square_shut(', ''))) / length('public.square_shut(') as unstick_n,
       (length(d.rate) - length(replace(d.rate, $h$('SLOT', 'room', true), ('HQ', 'room', true),$h$, ''))) / length($h$('SLOT', 'room', true), ('HQ', 'room', true),$h$)
         - (length(d.rate) - length(replace(d.rate, $h$('SQUARE', 'room', true)$h$, ''))) / length($h$('SQUARE', 'room', true)$h$) as h_rate,
       (length(d.reg) - length(replace(d.reg, E'      (''cmd'',         ''plan_week'',             ''uuid, jsonb, bigint''),\n', '')))
         / length(E'      (''cmd'',         ''plan_week'',             ''uuid, jsonb, bigint''),\n') as plan_week_line,
       (length(d.reg) - length(replace(d.reg, 'open_square', ''))) / length('open_square') as entry,
       (select count(*) from unnest(n.fns) q where to_regprocedure(q) is not null) as new_fns,
       (select count(*) from unnest(n.fns) q where to_regprocedure(q) is not null and has_function_privilege('authenticated', to_regprocedure(q), 'execute')) as doors,
       (select count(*) from unnest(n.fns) q, unnest(array['anon', 'service_role']) r where to_regprocedure(q) is not null and has_function_privilege(r, to_regprocedure(q), 'execute')) as open_to_others,
       to_regprocedure('public.leg_squares(uuid,uuid)') is not null as old_leg,
       (select string_agg(p.proname, ',' order by p.proname) from pg_proc p join pg_namespace s on s.oid = p.pronamespace
         where s.nspname in ('public', 'cmd', 'world', 'voyage') and p.prosrc like '%leg_squares(%' and p.proname <> 'leg_squares') as leg_callers,
       to_regclass('public.company_squares') is not null as tbl,
       (select c.value from public.world_config c where c.key = 'square_prices') as knob,
       (select count(*) from public.stats_flow_words w where w.kind = 'SQUARE') as word,
       (select count(*) from public.world_news w where w.key = 'update:0587') as news,
       (select z.title_min from public.sea_zones z where z.code = 'NOR-MAC') as canaries_title,
       (select count(*) from public.map_squares) as squares,
       (select count(*) from public.map_squares s where s.open) as open,
       (select count(*) from public.players p where p.company_name in ('Casa Quadrada 0587', 'Casa Vizinha 0587', 'Mercador 0587')) as probe_left
  from d, n;
rollback;
