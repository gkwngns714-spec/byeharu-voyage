-- 0599 (the news comes a day ahead; Saturday's rumour), AFTER the deploy: at +1 and +30 minutes, and again after the next 01:00 and
-- 16:00 Korean time (the hours an event is named). Read-only, one statement, no volatile function.
-- Expect: the knobs as the file sets them (lead 72000, hours [12, 21], kinds FAMINE and FESTIVAL, houses false, the rumour false; no
-- slot, no chance); the five functions; `hunks` each 1. `events`: those named before the deploy run out (source 'event:<slot>'); each
-- new one has source 'event:at:<hour>', starts at 12:00 or 21:00 Korean time, was named 20 hours before, is a FAMINE or a FESTIVAL
-- and `square_shut` false. Never more than three. `news`: one EVENT_ row an event.
-- With week_rumour_enabled lit: `standing.rumours` is null until Saturday 12:00 Korean time, then {told_at, told}; after Monday's turn
-- the new row carries {results}; `rumour_news` are the lines (HELD against FAILED, week by week, is the rumour's hold rate).
begin transaction read only;
select (select max(version) from supabase_migrations.schema_migrations) as head,
       (select jsonb_object_agg(c.key, c.value) from public.world_config c where c.key like 'world_event%' or c.key like 'week_rumour%') as knobs,
       (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('event_seller', 'week_rumour', 'week_rumour_on', 'week_rumour_at', 'week_rumour_close')) as functions,
       jsonb_build_object(
         'event_want', (select (length(d) - length(replace(d, 'and not public.port_offers(p_port, p_good)', ''))) / length('and not public.port_offers(p_port, p_good)') from (select pg_get_functiondef('public.event_want(uuid,uuid)'::regprocedure) as d) x),
         'do_sell', (select (length(d) - length(replace(d, 'perform public.event_seller(f.player_id);', ''))) / length('perform public.event_seller(f.player_id);') from (select pg_get_functiondef('cmd.do_sell(uuid,jsonb)'::regprocedure) as d) x),
         'week_turn', (select (length(d) - length(replace(d, 'public.week_rumour', ''))) / length('public.week_rumour') from (select pg_get_functiondef('public.week_turn(timestamp with time zone)'::regprocedure) as d) x)) as hunks,
       (select jsonb_agg(jsonb_build_object('kind', ab.kind_code, 'port', p.code, 'source', ab.source,
                                            'starts_kst', to_char(ab.starts_at at time zone 'Asia/Seoul', 'MM-DD HH24:MI'), 'ends_kst', to_char(ab.ends_at at time zone 'Asia/Seoul', 'MM-DD HH24:MI'),
                                            'named_kst', (select to_char(n.at at time zone 'Asia/Seoul', 'MM-DD HH24:MI') from public.world_news n where n.key = 'world-event:' || ab.id::text),
                                            'square_shut', exists (select 1 from public.map_squares s where s.id = public.harbour_square(p.id) and not s.open),
                                            'want_fills_now', (select round(sum(f.units)) from public.city_want_fills f where f.port_id = p.id and f.period = (select max(f2.period) from public.city_want_fills f2 where f2.port_id = p.id)))
                         order by ab.starts_at)
          from public.active_buffs ab join public.ports p on p.id = ab.subject_id where ab.source like 'event:%' and ab.ends_at > now() - interval '24 hours') as events,
       (select jsonb_build_object('week', w.week_start, 'turned_at', w.turned_at, 'rumours', w.rumours) from public.price_weeks w where w.ended_at is null order by w.week_start desc limit 1) as standing,
       (select jsonb_agg(jsonb_build_object('at', n.at, 'kind', n.kind, 'words', n.detail -> 'words', 'pct', n.detail -> 'pct') order by n.id)
          from public.world_news n where n.kind like 'WEEK_RUMOUR%' and n.at > now() - interval '15 days') as rumour_news;
rollback;
