-- 0599 (the news comes a day ahead; Saturday's rumour), BEFORE the deploy, at head 0598. Read-only, one statement, no volatile
-- function. Written by the migration's own hunks (the twelve `hunks` texts are its pre-images).
-- Expect: head = the version before this file's (0598); `whole` each true (the four bodies it replaces are the ones it was written
-- over: any false and the migration refuses itself, nothing lands); every `hunks` figure 1; `already` all 0 or false.
-- The rest is the state the deploy meets: the events' knobs (lead 3600, chance 0.5, slot 3600, cap 0.25 before), the two kinds'
-- magnitudes (100 and 75 before), the events named now (they stay and run out, at the new price), how many harbours lie in open
-- squares, and the standing week.
begin transaction read only;
set local statement_timeout = '15s';
select (select max(version) from supabase_migrations.schema_migrations) as head,
       jsonb_build_object(
         'tick_world_events', md5(replace(pg_get_functiondef('public.tick_world_events(timestamp with time zone)'::regprocedure), E'\r', '')) = '12a63e632d4143660ba1bc2e59d24887',
         'world_events', md5(replace(pg_get_functiondef('world.world_events()'::regprocedure), E'\r', '')) = 'aad4712a5a1322d2f8c52599b3eb9546',
         'week_news', md5(replace(pg_get_functiondef('world.week_news()'::regprocedure), E'\r', '')) = '122a2de793fc741a7aa24dbe62ba963d',
         'event_want', md5(replace(pg_get_functiondef('public.event_want(uuid,uuid)'::regprocedure), E'\r', '')) = '5b3516b5382f3c77b03ac3d75d7810c6') as whole,
       jsonb_build_object(
         'do_sell_1', (select (length(d) - length(replace(d, E'  if g.id is null then raise exception ''E_NO_SUCH_GOOD: unknown good'' using errcode = ''P0001''; end if;', ''))) / length(E'  if g.id is null then raise exception ''E_NO_SUCH_GOOD: unknown good'' using errcode = ''P0001''; end if;')
                          from (select replace(pg_get_functiondef('cmd.do_sell(uuid,jsonb)'::regprocedure), E'\r', '') as d) x),
         'do_sell_2', (select (length(d) - length(replace(d, E'    -- 0263 (E6b fix, §4b): a short city drops its want premium FIRST — the whole lot re-priced at the normal price', ''))) / length(E'    -- 0263 (E6b fix, §4b): a short city drops its want premium FIRST — the whole lot re-priced at the normal price')
                          from (select replace(pg_get_functiondef('cmd.do_sell(uuid,jsonb)'::regprocedure), E'\r', '') as d) x),
         'do_sell_3', (select (length(d) - length(replace(d, E'  if current_setting(''byeharu.want_off'', true) = ''on'' then   -- 0263: the premium was dropped for this sale only\n    perform set_config(''byeharu.want_off'', '''', true);\n  end if;', ''))) / length(E'  if current_setting(''byeharu.want_off'', true) = ''on'' then   -- 0263: the premium was dropped for this sale only\n    perform set_config(''byeharu.want_off'', '''', true);\n  end if;')
                          from (select replace(pg_get_functiondef('cmd.do_sell(uuid,jsonb)'::regprocedure), E'\r', '') as d) x),
         'storage_sale_for_1', (select (length(d) - length(replace(d, E'    if public.economy_closed() then v_haul := 1; end if;\n    if round(q.total / v_haul) > v_bal\n       and exists (select 1 from world.want_left(p_port, g.id) w where w.left_units > 0) then', ''))) / length(E'    if public.economy_closed() then v_haul := 1; end if;\n    if round(q.total / v_haul) > v_bal\n       and exists (select 1 from world.want_left(p_port, g.id) w where w.left_units > 0) then')
                          from (select replace(pg_get_functiondef('public.storage_sale_for(uuid,uuid,uuid,numeric)'::regprocedure), E'\r', '') as d) x),
         'storage_sale_for_2', (select (length(d) - length(replace(d, E'  if current_setting(''byeharu.want_off'', true) = ''on'' then\n    perform set_config(''byeharu.want_off'', '''', true);\n  end if;\n\n  -- 0174: the townsfolk''s premium, as cmd.do_sell posts it', ''))) / length(E'  if current_setting(''byeharu.want_off'', true) = ''on'' then\n    perform set_config(''byeharu.want_off'', '''', true);\n  end if;\n\n  -- 0174: the townsfolk''s premium, as cmd.do_sell posts it')
                          from (select replace(pg_get_functiondef('public.storage_sale_for(uuid,uuid,uuid,numeric)'::regprocedure), E'\r', '') as d) x),
         'npc_leg_lines_1', (select (length(d) - length(replace(d, E'  select * into sr from public.standing_routes where id = p_route;\n  select * into h from public.npc_houses where player_id = sr.player_id;', ''))) / length(E'  select * into sr from public.standing_routes where id = p_route;\n  select * into h from public.npc_houses where player_id = sr.player_id;')
                          from (select replace(pg_get_functiondef('public.npc_leg_lines(uuid,uuid,uuid,numeric,integer,numeric)'::regprocedure), E'\r', '') as d) x),
         'npc_leg_lines_2', (select (length(d) - length(replace(d, E'  -- 0406: `cost` is what the kept parcels cost her at p_from: her cargo at cost when she makes p_to, the value public.npc_plan asks the dock fee for', ''))) / length(E'  -- 0406: `cost` is what the kept parcels cost her at p_from: her cargo at cost when she makes p_to, the value public.npc_plan asks the dock fee for')
                          from (select replace(pg_get_functiondef('public.npc_leg_lines(uuid,uuid,uuid,numeric,integer,numeric)'::regprocedure), E'\r', '') as d) x),
         'sale_totals_1', (select (length(d) - length(replace(d, E'        select q.total into v_all from world.quote(v_port, v_good, v_u0 + v_units, ''sell'', null, p_fleet) q;', ''))) / length(E'        select q.total into v_all from world.quote(v_port, v_good, v_u0 + v_units, ''sell'', null, p_fleet) q;')
                          from (select replace(pg_get_functiondef('world.sale_totals(uuid,jsonb)'::regprocedure), E'\r', '') as d) x),
         'contracts_1', (select (length(d) - length(replace(d, E'\n                                                    from world.quote(c.port_id, c.good_id, floor(c.premium_ducats / c.premium_per_unit), ''sell'') qs) end,', ''))) / length(E'\n                                                    from world.quote(c.port_id, c.good_id, floor(c.premium_ducats / c.premium_per_unit), ''sell'') qs) end,')
                          from (select replace(pg_get_functiondef('world.contracts(uuid)'::regprocedure), E'\r', '') as d) x),
         'contracts_2', (select (length(d) - length(replace(d, E'(select qs.total from world.quote(c.port_id, c.good_id, floor(c.premium_ducats / c.premium_per_unit), ''sell'') qs) end,', ''))) / length(E'(select qs.total from world.quote(c.port_id, c.good_id, floor(c.premium_ducats / c.premium_per_unit), ''sell'') qs) end,')
                          from (select replace(pg_get_functiondef('world.contracts(uuid)'::regprocedure), E'\r', '') as d) x),
         'week_turn_1', (select (length(d) - length(replace(d, E'  if exists (select 1 from public.price_weeks w where w.ended_at is null and w.week_start >= v_week) then\n    return null;\n  end if;\n  if not pg_try_advisory_xact_lock(hashtext(''byeharu-voyage:week-turn'')) then', ''))) / length(E'  if exists (select 1 from public.price_weeks w where w.ended_at is null and w.week_start >= v_week) then\n    return null;\n  end if;\n  if not pg_try_advisory_xact_lock(hashtext(''byeharu-voyage:week-turn'')) then')
                          from (select replace(pg_get_functiondef('public.week_turn(timestamp with time zone)'::regprocedure), E'\r', '') as d) x),
         'week_turn_2', (select (length(d) - length(replace(d, E'  return jsonb_build_object(''turned'', true, ''week'', v_week, ''rows'', v_n, ''news'', v_news);', ''))) / length(E'  return jsonb_build_object(''turned'', true, ''week'', v_week, ''rows'', v_n, ''news'', v_news);')
                          from (select replace(pg_get_functiondef('public.week_turn(timestamp with time zone)'::regprocedure), E'\r', '') as d) x)) as hunks,
       jsonb_build_object(
         'knobs', (select count(*) from public.world_config c where c.key in ('world_event_hours', 'world_event_kinds', 'world_event_houses', 'world_event_want_min_units') or c.key like 'week_rumour_%'),
         'functions', (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('event_seller', 'event_part_fit', 'quote_span', 'week_rumour', 'week_rumour_on', 'week_rumour_at', 'week_rumour_close')),
         'column', exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = 'price_weeks' and c.column_name = 'rumours'),
         'kinds', (select count(*) from public.news_kinds k where k.kind like 'WEEK_RUMOUR%')) as already,
       (select jsonb_object_agg(c.key, c.value) from public.world_config c
         where c.key like 'world_event%' or c.key in ('week_prices_enabled', 'map_squares_on', 'economy_closed', 'city_wants', 'city_treasury_enabled', 'want_period_seconds', 'week_news_min_pct', 'week_news_cap_pct', 'price_fall_enabled', 'price_fall_half_share')) as knobs,
       (select jsonb_object_agg(k.code, k.magnitude_pct) from public.buff_kinds k where k.code in ('FAMINE', 'FESTIVAL', 'BLOCKADE')) as magnitudes,
       (select jsonb_agg(jsonb_build_object('kind', ab.kind_code, 'port', p.code, 'source', ab.source, 'starts', ab.starts_at, 'ends', ab.ends_at,
                                            'square_shut', exists (select 1 from public.map_squares s where s.id = public.harbour_square(p.id) and not s.open)) order by ab.starts_at)
          from public.active_buffs ab join public.ports p on p.id = ab.subject_id where ab.source like 'event:%' and ab.ends_at > now()) as events_now,
       (select jsonb_build_object('harbours', count(*), 'in_open_squares', count(*) filter (where not exists (select 1 from public.map_squares s where s.id = public.harbour_square(p.id) and not s.open)))
          from public.ports p where p.kind = 'HARBOUR') as harbours,
       (select jsonb_build_object('week', w.week_start, 'turned_at', w.turned_at) from public.price_weeks w where w.ended_at is null order by w.week_start desc limit 1) as standing;
rollback;
