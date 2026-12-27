-- 0559 BEFORE (read only; one statement): each of the six hunks' OLD text is in its live body once (public.hq_board_for 1, public.sea_judge 4,
-- public.player_progress 1), nothing of 0559 is there, the probes' company names are free, and what the file's probe leans on is so (Lisbon, the
-- captain BARROS, world.best_sales' budget line once). The head must be 20260818000558 when 0559 is deployed (0553-0558 before it; 0553 makes
-- public.sea_judge plpgsql with its body word for word: the hunks are found in it all the same, checked locally on #945's file).
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/hq-fast/before-0559.sql
-- Expected: hq_1, judge_1 .. judge_4 and progress_1 each 1; here 0; names_free true; lisbon true; barros true; budget_line 1; beat_ms under 2000.
begin transaction read only;
set local statement_timeout = '15s';
select (select max(version) from supabase_migrations.schema_migrations) as head, jsonb_build_object(
  'hq_1', (select (length(d) - length(replace(d, $t$                                from (select case when public.sea_courses_on() then public.sale_lines(f.id, f.port_id, s.e, v_stops->(s.e->>'port')) end as x) l
$t$, ''))) / length($t$                                from (select case when public.sea_courses_on() then public.sale_lines(f.id, f.port_id, s.e, v_stops->(s.e->>'port')) end as x) l
$t$) from (select replace(pg_get_functiondef('public.hq_board_for(uuid)'::regprocedure), E'\r', '') d) q),
  'judge_1', (select (length(d) - length(replace(d, $t$            public.sea_refusal(p_title, p_wave,
              (select array_agg(z.code) from public.sea_zones z
                where z.code = any (coalesce(p_zones, '{}'::text[]))
                  -- 0510: a merchant (no title) keeps the groups of the seas as they were before it
                  and (case when p_title is null then coalesce(z.title_was, z.title_min) else z.title_min end) is distinct from p_lie_title and (case when p_title is null then coalesce(z.title_was, z.title_min) else z.title_min end) is distinct from p_home_title), null, case when p_title is not null then public.sea_open_rung() end)$t$, ''))) / length($t$            public.sea_refusal(p_title, p_wave,
              (select array_agg(z.code) from public.sea_zones z
                where z.code = any (coalesce(p_zones, '{}'::text[]))
                  -- 0510: a merchant (no title) keeps the groups of the seas as they were before it
                  and (case when p_title is null then coalesce(z.title_was, z.title_min) else z.title_min end) is distinct from p_lie_title and (case when p_title is null then coalesce(z.title_was, z.title_min) else z.title_min end) is distinct from p_home_title), null, case when p_title is not null then public.sea_open_rung() end)$t$) from (select replace(pg_get_functiondef('public.sea_judge(integer,numeric,text[],integer,integer,integer,integer)'::regprocedure), E'\r', '') d) q),
  'judge_2', (select (length(d) - length(replace(d, $t$            public.sea_refusal(case when p_title is not null then greatest(p_title, p_lie_title, p_home_title) end,
                               case when p_wave is not null then greatest(p_wave, case when p_lie_title is not distinct from p_home_title then greatest(p_lie_wave, p_home_wave) else p_lie_wave end) end,
              (select array_agg(z.code) from public.sea_zones z where z.code = any (coalesce(p_zones, '{}'::text[])) and (case when p_title is null then coalesce(z.title_was, z.title_min) else z.title_min end) = p_lie_title), null, case when p_title is not null then public.sea_open_rung(p_lie_title is not distinct from p_home_title) end)$t$, ''))) / length($t$            public.sea_refusal(case when p_title is not null then greatest(p_title, p_lie_title, p_home_title) end,
                               case when p_wave is not null then greatest(p_wave, case when p_lie_title is not distinct from p_home_title then greatest(p_lie_wave, p_home_wave) else p_lie_wave end) end,
              (select array_agg(z.code) from public.sea_zones z where z.code = any (coalesce(p_zones, '{}'::text[])) and (case when p_title is null then coalesce(z.title_was, z.title_min) else z.title_min end) = p_lie_title), null, case when p_title is not null then public.sea_open_rung(p_lie_title is not distinct from p_home_title) end)$t$) from (select replace(pg_get_functiondef('public.sea_judge(integer,numeric,text[],integer,integer,integer,integer)'::regprocedure), E'\r', '') d) q),
  'judge_3', (select (length(d) - length(replace(d, $t$            public.sea_refusal(case when p_title is not null then greatest(p_title, p_home_title) end,
                               case when p_wave is not null then greatest(p_wave, p_home_wave) end,
              (select array_agg(z.code) from public.sea_zones z
                where z.code = any (coalesce(p_zones, '{}'::text[])) and (case when p_title is null then coalesce(z.title_was, z.title_min) else z.title_min end) = p_home_title and (case when p_title is null then coalesce(z.title_was, z.title_min) else z.title_min end) is distinct from p_lie_title), null, case when p_title is not null then public.sea_open_rung(true) end)$t$, ''))) / length($t$            public.sea_refusal(case when p_title is not null then greatest(p_title, p_home_title) end,
                               case when p_wave is not null then greatest(p_wave, p_home_wave) end,
              (select array_agg(z.code) from public.sea_zones z
                where z.code = any (coalesce(p_zones, '{}'::text[])) and (case when p_title is null then coalesce(z.title_was, z.title_min) else z.title_min end) = p_home_title and (case when p_title is null then coalesce(z.title_was, z.title_min) else z.title_min end) is distinct from p_lie_title), null, case when p_title is not null then public.sea_open_rung(true) end)$t$) from (select replace(pg_get_functiondef('public.sea_judge(integer,numeric,text[],integer,integer,integer,integer)'::regprocedure), E'\r', '') d) q),
  'judge_4', (select (length(d) - length(replace(d, $t$) as x) r   -- 0541: her home waters stay open
$t$, ''))) / length($t$) as x) r   -- 0541: her home waters stay open
$t$) from (select replace(pg_get_functiondef('public.sea_judge(integer,numeric,text[],integer,integer,integer,integer)'::regprocedure), E'\r', '') d) q),
  'progress_1', (select (length(d) - length(replace(d, $t$  -- Read off the LEDGER's own movements, not off a payload field, so a verb that one day writes a
  -- differently-shaped payload still counts correctly. This is 0014's rule, kept.
  select coalesce(sum(abs(l.ducats_delta)), 0) into v_turnover
    from public.ledger l
    join public.events e on e.id = l.ref_event_id
   where l.player_id = p_player
     and e.kind in ('BOUGHT', 'SOLD');

  select count(distinct e.payload->>'to') into v_ports
    from public.events e
   where e.player_id = p_player
     and e.kind = 'VOYAGE_REPORT'
     and e.payload ? 'to';

  -- THE HALF THAT IS NEW. total_nm has been on every voyage report since 0036; nothing was asking.
  -- 0127: THE COMBAT TRACK rides THIS scan — while lit, each report's PIRATES days at fight_points
  -- (EVADED 5, DRIVEN_OFF 15); dark, the case below is never true and nothing more is read. A
  -- merchant's levels are constant (owner, 2026-10-15): never derived.
  if v_bite then
    v_lit := not exists (select 1 from public.players p where p.id = p_player and p.is_npc);
  end if;
  select coalesce(sum((e.payload->>'total_nm')::numeric), 0),
         coalesce(sum(case when v_lit and e.payload ? 'voyage_id' then
                        (select sum(public.fight_points(ve.payload->>'outcome')) from public.voyage_events ve
                          where ve.voyage_id = (e.payload->>'voyage_id')::uuid and ve.kind = 'PIRATES') end), 0)
    into v_nm, v_combat
    from public.events e
   where e.player_id = p_player
     and e.kind = 'VOYAGE_REPORT'
     and e.payload ? 'total_nm';

  -- 0148 (D11): coin given INTO cities (Invest, Donate) counts as turnover does, off the ledger; and
  -- each day as a mayor (a MAYOR_DAY event) counts fame_per_mayor_day.
  select coalesce(sum(abs(l.ducats_delta)), 0) into v_given
    from public.ledger l
    join public.events e on e.id = l.ref_event_id
   where l.player_id = p_player
     and e.kind in ('INVESTED', 'DONATED');
  select count(*) into v_mdays from public.events e where e.player_id = p_player and e.kind = 'MAYOR_DAY';
$t$, ''))) / length($t$  -- Read off the LEDGER's own movements, not off a payload field, so a verb that one day writes a
  -- differently-shaped payload still counts correctly. This is 0014's rule, kept.
  select coalesce(sum(abs(l.ducats_delta)), 0) into v_turnover
    from public.ledger l
    join public.events e on e.id = l.ref_event_id
   where l.player_id = p_player
     and e.kind in ('BOUGHT', 'SOLD');

  select count(distinct e.payload->>'to') into v_ports
    from public.events e
   where e.player_id = p_player
     and e.kind = 'VOYAGE_REPORT'
     and e.payload ? 'to';

  -- THE HALF THAT IS NEW. total_nm has been on every voyage report since 0036; nothing was asking.
  -- 0127: THE COMBAT TRACK rides THIS scan — while lit, each report's PIRATES days at fight_points
  -- (EVADED 5, DRIVEN_OFF 15); dark, the case below is never true and nothing more is read. A
  -- merchant's levels are constant (owner, 2026-10-15): never derived.
  if v_bite then
    v_lit := not exists (select 1 from public.players p where p.id = p_player and p.is_npc);
  end if;
  select coalesce(sum((e.payload->>'total_nm')::numeric), 0),
         coalesce(sum(case when v_lit and e.payload ? 'voyage_id' then
                        (select sum(public.fight_points(ve.payload->>'outcome')) from public.voyage_events ve
                          where ve.voyage_id = (e.payload->>'voyage_id')::uuid and ve.kind = 'PIRATES') end), 0)
    into v_nm, v_combat
    from public.events e
   where e.player_id = p_player
     and e.kind = 'VOYAGE_REPORT'
     and e.payload ? 'total_nm';

  -- 0148 (D11): coin given INTO cities (Invest, Donate) counts as turnover does, off the ledger; and
  -- each day as a mayor (a MAYOR_DAY event) counts fame_per_mayor_day.
  select coalesce(sum(abs(l.ducats_delta)), 0) into v_given
    from public.ledger l
    join public.events e on e.id = l.ref_event_id
   where l.player_id = p_player
     and e.kind in ('INVESTED', 'DONATED');
  select count(*) into v_mdays from public.events e where e.player_id = p_player and e.kind = 'MAYOR_DAY';
$t$) from (select replace(pg_get_functiondef('public.player_progress(uuid)'::regprocedure), E'\r', '') d) q),
  'here', (select count(*) from pg_proc p where p.oid in ('public.hq_board_for(uuid)'::regprocedure, 'public.sea_judge(integer,numeric,text[],integer,integer,integer,integer)'::regprocedure, 'public.player_progress(uuid)'::regprocedure) and p.prosrc like '%0559%'),
  'names_free', not exists (select 1 from public.players p where p.company_name in ('Casa Bolsa 0559', 'Casa Simples 0559')),
  'lisbon', exists (select 1 from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR'),
  'barros', exists (select 1 from public.officers o where o.code = 'BARROS'),
  'budget_line', (select (length(d) - length(replace(d, $t$c_budget  constant interval := interval '2.5 seconds';$t$, ''))) / length($t$c_budget  constant interval := interval '2.5 seconds';$t$)
                    from (select replace(pg_get_functiondef('world.best_sales(uuid,uuid)'::regprocedure), E'\r', '') d) q),
  'beat_ms', (select round(avg(b.ms)) from public.arrivals_beats b where b.at > now() - interval '5 minutes')) as r;
rollback;
