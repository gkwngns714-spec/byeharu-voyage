-- 0591 PROD CHECK (read only). Run before the push and after it. One statement; it calls no function but pg_get_functiondef, to_reg*, md5 and
--   public.wc_num (STABLE, a knob's reading).
--   before: head 20260818000590; lit true (the door sells only while the squares are lit); each h_* 1 (the hunk's old text is in the live
--           body once): h_refusal, h_reach, h_reach_way, h_routes, h_home, h_rate, h_gate, h_profit, h_routes_asked; unstick_n 4;
--           reach_closed_n 3; gate_way 0 (the second cut of public.sea_gate: its new text is not there yet); h_gate_ret 1 (that cut's old
--           text, once); plan_week_line 1; entry 0; new_fns 0; doors 0; open_to_others 0; old_leg true; leg_callers "sea_routes" alone;
--           tbl false; kept false; kept_rows null; keeper 0; knob null; word 0; news 0; squares 288, open 15; probe_left 0.
--           seed_world MUST READ b332c36abe5ca20bcf0ba645f67aea51 (the world the kept squares were walked on: the harbours and their places,
--           the stored courses, the squares, sea_sample_nm). Any other value: the file refuses itself and nothing is applied; run
--           scripts/build-leg-squares.mjs against that world first. courses 32128 (the kept rows will be twice that).
--           Also read, not judged: sea_levels_bite, canaries_title (the level the Canaries' sea asks; coin opens it for a square she pays
--           for), hull_tier_max and best_wave_sold (1 and 15 on the local world: a sea asking a wave above best_wave_sold keeps its squares
--           unsold, E_SQUARE_NO_PORT), no_way_waves
--   after:  head 20260818000591; every h_* 0 but h_gate_ret (still 1: the old lines stand inside the new text) and h_reach_way (still 1,
--           likewise), unstick_n 0, reach_closed_n 0; gate_way 1; reach_way 1; plan_week_line still 1; entry 1; new_fns 17; doors 3
--           (authenticated alone); open_to_others 0; old_leg false; leg_callers "sea_routes"; tbl true; kept true; kept_rows 64256;
--           keeper 1; knob the ladder; word 1; news 1; squares 288, open 15 (the world's squares unmoved); probe_left 0; seed_world as before
begin transaction read only;
set local statement_timeout = '15s';
with d as (
  select replace(pg_get_functiondef('public.square_refusal(uuid,text[])'::regprocedure), E'\r', '') as refusal,
         replace(pg_get_functiondef('voyage.reach_passage(uuid,uuid,uuid,numeric)'::regprocedure), E'\r', '') as reach,
         replace(pg_get_functiondef('public.sea_routes(uuid,integer,numeric,jsonb)'::regprocedure), E'\r', '') as routes,
         replace(pg_get_functiondef('public.company_bring_home(uuid)'::regprocedure), E'\r', '') as home,
         replace(pg_get_functiondef('public.company_unstick(uuid)'::regprocedure), E'\r', '') as unstick,
         replace(pg_get_functiondef('public.company_rate_line(text)'::regprocedure), E'\r', '') as rate,
         replace(pg_get_functiondef('public.client_rpc_entry_points()'::regprocedure), E'\r', '') as reg,
         replace(pg_get_functiondef('public.sea_gate(uuid,uuid,uuid,jsonb)'::regprocedure), E'\r', '') as gate,
         replace(pg_get_functiondef('public.flow_is_profit(text)'::regprocedure), E'\r', '') as profit),
n as (select array['public.square_shut_for(uuid,text)', 'public.square_touches_open(uuid,text)', 'public.square_price_for(uuid)', 'public.square_reach(uuid,text)',
                   'public.company_seas_shut(uuid)', 'public.company_seas_closed(uuid)', 'public.squares_use(uuid)', 'public.square_paid(uuid,uuid)',
                   'public.leg_title(uuid,uuid,uuid,jsonb)', 'public.sea_closed_hull(uuid,uuid,text[])',
                   'public.square_open_refusal(uuid,text)', 'public.leg_squares(uuid,uuid,uuid)', 'world.my_squares()', 'world.square_offer(text)',
                   'public.leg_squares_walked(uuid,uuid)', 'public.sea_leg_squares_keep()',
                   'cmd.open_square(text)'] as fns)
select (select max(version) from supabase_migrations.schema_migrations) as head,
       (select c.value from public.world_config c where c.key = 'map_squares_on') as lit,
       (select c.value from public.world_config c where c.key = 'sea_conditions_bite') as sea_levels_bite,
       (length(d.refusal) - length(replace(d.refusal, E'   where public.square_shut(s.id)\n', ''))) / length(E'   where public.square_shut(s.id)\n') as h_refusal,
       (length(d.reach) - length(replace(d.reach, '(a.id = p_from or not public.square_shut(public.square_of(p.lat::float8, p.lon::float8)))', '')))
         / length('(a.id = p_from or not public.square_shut(public.square_of(p.lat::float8, p.lon::float8)))') as h_reach,
       -- the boards' cut (a leg across a square shut to her is shut): its old lines once before and after; its new text 0 before, 1 after
       (length(d.reach) - length(replace(d.reach, E'      join public.ports p on p.id = a.id;\n', ''))) / length(E'      join public.ports p on p.id = a.id;\n') as h_reach_way,
       (length(d.reach) - length(replace(d.reach, 'not (k.squares <@ v_sq)', ''))) / length('not (k.squares <@ v_sq)') as reach_way,
       (length(d.routes) - length(replace(d.routes, E'    select d.a, d.b, public.leg_squares(d.a, d.b) as squares\n', ''))) / length(E'    select d.a, d.b, public.leg_squares(d.a, d.b) as squares\n') as h_routes,
       (length(d.home) - length(replace(d.home, '     or public.square_shut(public.harbour_square(v_home)) then', ''))) / length('     or public.square_shut(public.harbour_square(v_home)) then') as h_home,
       (length(d.unstick) - length(replace(d.unstick, 'public.square_shut(', ''))) / length('public.square_shut(') as unstick_n,
       (length(d.rate) - length(replace(d.rate, $h$('SLOT', 'room', true), ('HQ', 'room', true),$h$, ''))) / length($h$('SLOT', 'room', true), ('HQ', 'room', true),$h$)
         - (length(d.rate) - length(replace(d.rate, $h$('SQUARE', 'room', true)$h$, ''))) / length($h$('SQUARE', 'room', true)$h$) as h_rate,
       (length(d.reg) - length(replace(d.reg, E'      (''cmd'',         ''plan_week'',             ''uuid, jsonb, bigint''),\n', '')))
         / length(E'      (''cmd'',         ''plan_week'',             ''uuid, jsonb, bigint''),\n') as plan_week_line,
       (length(d.reg) - length(replace(d.reg, 'open_square', ''))) / length('open_square') as entry,
       -- 0591's other cuts: the old text of each, counted in the live body (1 before, 0 after)
       (length(d.gate) - length(replace(d.gate, 'v_shut := (select public.sea_judge(public.title_level(p_player), public.fleet_wave(p_fleet), v_zones,', '')))
         / length('v_shut := (select public.sea_judge(public.title_level(p_player), public.fleet_wave(p_fleet), v_zones,') as h_gate,
       -- the second cut of the door (a shut square on the way is said plainly): its old lines once before and after; its new figure 0 before, 1 after
       (length(d.gate) - length(replace(d.gate, E'      return v_shut;\n    end if;\n  end if;\n', ''))) / length(E'      return v_shut;\n    end if;\n  end if;\n') as h_gate_ret,
       (length(d.gate) - length(replace(d.gate, $h$'on_way', true$h$, ''))) / length($h$'on_way', true$h$) as gate_way,
       (length(d.profit) - length(replace(d.profit, $h$'SHARE', 'HQ', 'COMPANY_CLOSED')$h$, ''))) / length($h$'SHARE', 'HQ', 'COMPANY_CLOSED')$h$) as h_profit,
       (length(d.reach) - length(replace(d.reach, 'coalesce(not s.zones && v_closed, true)', ''))) / length('coalesce(not s.zones && v_closed, true)') as reach_closed_n,
       (length(d.routes) - length(replace(d.routes, 'array_agg(distinct o.zone) filter (where not o.pass) as asked from zone_of o group by o.i) zs on zs.i = q.i),', '')))
         / length('array_agg(distinct o.zone) filter (where not o.pass) as asked from zone_of o group by o.i) zs on zs.i = q.i),') as h_routes_asked,
       (select c.value from public.world_config c where c.key = 'player_hull_tier_max') as hull_tier_max,
       (select max(c.wave) from public.ship_classes c where c.tier <= (select (x.value #>> '{}')::int from public.world_config x where x.key = 'player_hull_tier_max')) as best_wave_sold,
       (select count(*) from unnest(n.fns) q where to_regprocedure(q) is not null) as new_fns,
       (select count(*) from unnest(n.fns) q where to_regprocedure(q) is not null and has_function_privilege('authenticated', to_regprocedure(q), 'execute')) as doors,
       (select count(*) from unnest(n.fns) q, unnest(array['anon', 'service_role']) r where to_regprocedure(q) is not null and has_function_privilege(r, to_regprocedure(q), 'execute')) as open_to_others,
       to_regprocedure('public.leg_squares(uuid,uuid)') is not null as old_leg,
       (select string_agg(p.proname, ',' order by p.proname) from pg_proc p join pg_namespace s on s.oid = p.pronamespace
         where s.nspname in ('public', 'cmd', 'world', 'voyage') and p.prosrc like '%leg_squares(%' and p.proname <> 'leg_squares') as leg_callers,
       to_regclass('public.company_squares') is not null as tbl,
       to_regclass('public.sea_leg_squares') is not null as kept,
       (select c.reltuples::bigint from pg_class c where c.oid = to_regclass('public.sea_leg_squares')) as kept_rows,
       (select count(*) from pg_trigger g where g.tgrelid = 'public.sea_courses'::regclass and g.tgname = 'sea_leg_squares_on_courses') as keeper,
       (select sum(cardinality(c.tos)) from public.sea_courses c) as courses,
       md5((select string_agg(p.code || ':' || p.lat::text || ':' || p.lon::text, ',' order by p.code collate "C") from public.ports p where p.kind = 'HARBOUR')
           || '|' || (select string_agg(p.code || ':' || array_to_string(c.tos, ' ') || ':' || md5(c.pts), ',' order by p.code collate "C")
                        from public.sea_courses c join public.ports p on p.id = c.port_id)
           || '|' || (select string_agg(s.id, ',' order by s.id) from public.map_squares s)
           || '|' || public.wc_num('sea_sample_nm')::text) as seed_world,
       (select c.value from public.world_config c where c.key = 'square_prices') as knob,
       (select count(*) from public.stats_flow_words w where w.kind = 'SQUARE') as word,
       (select count(*) from public.world_news w where w.key = 'update:0591') as news,
       (select z.title_min from public.sea_zones z where z.code = 'NOR-MAC') as canaries_title,
       -- read, not judged: the wave the Red Sea and the Persian Gulf ask. The file's probe needs ONE square of ports beside a new company's map with no
       -- way in; theirs are the two (locally 10 and 10, under best_wave_sold). Were both above best_wave_sold the file would refuse itself (nothing applied).
       (select jsonb_object_agg(z.code, z.wave_min) from public.sea_zones z where z.code in ('RED', 'PER')) as no_way_waves,
       (select count(*) from public.map_squares) as squares,
       (select count(*) from public.map_squares s where s.open) as open,
       (select count(*) from public.players p where p.company_name in ('Casa Quadrada 0591', 'Casa Vizinha 0591', 'Mercador 0591')) as probe_left
  from d, n;
rollback;
