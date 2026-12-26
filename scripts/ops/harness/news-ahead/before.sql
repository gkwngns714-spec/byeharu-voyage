-- 0599 (the news comes a day ahead; Saturday's rumour), BEFORE the deploy. Read-only, one statement, no volatile function.
-- Expect: head = the version before this file's; `whole` each true (the three bodies it replaces are the ones it was written over:
-- any false and the migration refuses itself, nothing lands); every `hunks` figure 1; `already` all 0 or false.
-- The rest is the state the deploy meets: the events' knobs (lead 3600, chance 0.5, slot 3600 before), the events named now (they
-- stay and run out), how many harbours lie in open squares, and the standing week.
begin transaction read only;
select (select max(version) from supabase_migrations.schema_migrations) as head,
       jsonb_build_object(
         'tick_world_events', md5(replace(pg_get_functiondef('public.tick_world_events(timestamp with time zone)'::regprocedure), E'\r', '')) = '12a63e632d4143660ba1bc2e59d24887',
         'world_events', md5(replace(pg_get_functiondef('world.world_events()'::regprocedure), E'\r', '')) = 'aad4712a5a1322d2f8c52599b3eb9546',
         'week_news', md5(replace(pg_get_functiondef('world.week_news()'::regprocedure), E'\r', '')) = '122a2de793fc741a7aa24dbe62ba963d') as whole,
       jsonb_build_object(
         'event_want', (select (length(d) - length(replace(d, E'     and k.subject_kind = ''PORT'' and k.effect = ''WANT'' and g.category = any (k.categories)\n', ''))) / length(E'     and k.subject_kind = ''PORT'' and k.effect = ''WANT'' and g.category = any (k.categories)\n')
                          from (select replace(pg_get_functiondef('public.event_want(uuid,uuid)'::regprocedure), E'\r', '') as d) x),
         'do_sell_good', (select (length(d) - length(replace(d, E'  if g.id is null then raise exception ''E_NO_SUCH_GOOD: unknown good'' using errcode = ''P0001''; end if;\n', ''))) / length(E'  if g.id is null then raise exception ''E_NO_SUCH_GOOD: unknown good'' using errcode = ''P0001''; end if;\n')
                          from (select replace(pg_get_functiondef('cmd.do_sell(uuid,jsonb)'::regprocedure), E'\r', '') as d) x),
         'do_sell_tally', (select (length(d) - length(replace(d, E'  if current_setting(''byeharu.want_off'', true) = ''on'' then   -- 0263: the premium was dropped for this sale only\n    perform set_config(''byeharu.want_off'', '''', true);\n  end if;\n', ''))) / length(E'  if current_setting(''byeharu.want_off'', true) = ''on'' then   -- 0263: the premium was dropped for this sale only\n    perform set_config(''byeharu.want_off'', '''', true);\n  end if;\n')
                          from (select replace(pg_get_functiondef('cmd.do_sell(uuid,jsonb)'::regprocedure), E'\r', '') as d) x),
         'week_turn_nothing', (select (length(d) - length(replace(d, E'  if exists (select 1 from public.price_weeks w where w.ended_at is null and w.week_start >= v_week) then\n    return null;\n  end if;\n  if not pg_try_advisory_xact_lock(hashtext(''byeharu-voyage:week-turn'')) then\n', ''))) / length(E'  if exists (select 1 from public.price_weeks w where w.ended_at is null and w.week_start >= v_week) then\n    return null;\n  end if;\n  if not pg_try_advisory_xact_lock(hashtext(''byeharu-voyage:week-turn'')) then\n')
                          from (select replace(pg_get_functiondef('public.week_turn(timestamp with time zone)'::regprocedure), E'\r', '') as d) x),
         'week_turn_return', (select (length(d) - length(replace(d, E'  return jsonb_build_object(''turned'', true, ''week'', v_week, ''rows'', v_n, ''news'', v_news);\n', ''))) / length(E'  return jsonb_build_object(''turned'', true, ''week'', v_week, ''rows'', v_n, ''news'', v_news);\n')
                          from (select replace(pg_get_functiondef('public.week_turn(timestamp with time zone)'::regprocedure), E'\r', '') as d) x)) as hunks,
       jsonb_build_object(
         'knobs', (select count(*) from public.world_config c where c.key in ('world_event_hours', 'world_event_kinds', 'world_event_houses') or c.key like 'week_rumour_%'),
         'functions', (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('event_seller', 'week_rumour', 'week_rumour_on', 'week_rumour_at', 'week_rumour_close')),
         'column', exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = 'price_weeks' and c.column_name = 'rumours'),
         'kinds', (select count(*) from public.news_kinds k where k.kind like 'WEEK_RUMOUR%')) as already,
       (select jsonb_object_agg(c.key, c.value) from public.world_config c
         where c.key like 'world_event%' or c.key in ('week_prices_enabled', 'map_squares_on', 'economy_closed', 'city_wants', 'want_period_seconds', 'week_news_min_pct', 'week_news_cap_pct', 'price_fall_enabled', 'price_fall_half_share')) as knobs,
       (select jsonb_agg(jsonb_build_object('kind', ab.kind_code, 'port', p.code, 'source', ab.source, 'starts', ab.starts_at, 'ends', ab.ends_at,
                                            'square_shut', exists (select 1 from public.map_squares s where s.id = public.harbour_square(p.id) and not s.open)) order by ab.starts_at)
          from public.active_buffs ab join public.ports p on p.id = ab.subject_id where ab.source like 'event:%' and ab.ends_at > now()) as events_now,
       (select jsonb_build_object('harbours', count(*), 'in_open_squares', count(*) filter (where not exists (select 1 from public.map_squares s where s.id = public.harbour_square(p.id) and not s.open)))
          from public.ports p where p.kind = 'HARBOUR') as harbours,
       (select jsonb_build_object('week', w.week_start, 'turned_at', w.turned_at) from public.price_weeks w where w.ended_at is null order by w.week_start desc limit 1) as standing;
rollback;
