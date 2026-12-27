-- 0552 BEFORE (read only; one statement): each of the six hunks' OLD text is in its live body once (public.hq_board_for 5, public.courier_moves 1),
-- nothing of 0552 is there, the probe's company name is free, and what the file's probe leans on is so (Lisbon; the sail's fitness rule and the
-- cards' cut exist; world.best_sales' budget line once). The head must be 20260818000551 when 0552 is deployed (0548, 0550, 0551 before it).
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/best-hour/before-0552.sql
-- Expected: hq_1 .. hq_5 and courier_1 each 1; here 0; name_free true; lisbon true; fit true; budget_line 1; day_lit true (the day's figure is what
-- the board serves today: jobs_wait_enabled); beat_ms under 2000.
begin transaction read only;
set local statement_timeout = '15s';
select (select max(version) from supabase_migrations.schema_migrations) as head, jsonb_build_object(
  'hq_1', (select (length(d) - length(replace(d, $t$  v_next    jsonb;
begin
  if p_player is null or v_purse is null then
$t$, ''))) / length($t$  v_next    jsonb;
begin
  if p_player is null or v_purse is null then
$t$) from (select replace(pg_get_functiondef('public.hq_board_for(uuid)'::regprocedure), E'\r', '') d) q),
  'hq_2', (select (length(d) - length(replace(d, $t$  loop
    if not v_caller or v_i >= v_fleets or (v_i > 0 and extract(epoch from clock_timestamp() - v_t0) * 1000 > v_budget) then
$t$, ''))) / length($t$  loop
    if not v_caller or v_i >= v_fleets or (v_i > 0 and extract(epoch from clock_timestamp() - v_t0) * 1000 > v_budget) then
$t$) from (select replace(pg_get_functiondef('public.hq_board_for(uuid)'::regprocedure), E'\r', '') d) q),
  'hq_3', (select (length(d) - length(replace(d, $t$        -- 0498: the cards cut to what each sale's harbour takes now, each with its day's coin an hour (public.cards_fit; dark: as they are)
        from jsonb_array_elements(public.cards_fit(p_player, f.id, f.port_id, v_bs->'goods', v_runs, true)) g(e)
$t$, ''))) / length($t$        -- 0498: the cards cut to what each sale's harbour takes now, each with its day's coin an hour (public.cards_fit; dark: as they are)
        from jsonb_array_elements(public.cards_fit(p_player, f.id, f.port_id, v_bs->'goods', v_runs, true)) g(e)
$t$) from (select replace(pg_get_functiondef('public.hq_board_for(uuid)'::regprocedure), E'\r', '') d) q),
  'hq_4', (select (length(d) - length(replace(d, $t$        -- 0498 (lit): coin an hour is the run's DAY (public.run_day through public.cards_fit), not one trip over its seconds; `profit` stays the trip's
        'score', case when public.jobs_wait_on() then (s.e->>'per_hour')::numeric else round(s.profit * 3600 / s.secs) end, 'profit', round(s.profit), 'seconds', round(s.secs),
$t$, ''))) / length($t$        -- 0498 (lit): coin an hour is the run's DAY (public.run_day through public.cards_fit), not one trip over its seconds; `profit` stays the trip's
        'score', case when public.jobs_wait_on() then (s.e->>'per_hour')::numeric else round(s.profit * 3600 / s.secs) end, 'profit', round(s.profit), 'seconds', round(s.secs),
$t$) from (select replace(pg_get_functiondef('public.hq_board_for(uuid)'::regprocedure), E'\r', '') d) q),
  'hq_5', (select (length(d) - length(replace(d, $t$    'unpriced', v_unpriced,
$t$, ''))) / length($t$    'unpriced', v_unpriced,
$t$) from (select replace(pg_get_functiondef('public.hq_board_for(uuid)'::regprocedure), E'\r', '') d) q),
  'courier_1', (select (length(d) - length(replace(d, $t$         and not exists (select 1 from public.fleet_jobs j where j.fleet_id = f.id)
    ), cc as materialized (
$t$, ''))) / length($t$         and not exists (select 1 from public.fleet_jobs j where j.fleet_id = f.id)
    ), cc as materialized (
$t$) from (select replace(pg_get_functiondef('public.courier_moves(uuid,bigint)'::regprocedure), E'\r', '') d) q),
  'here', (select count(*) from pg_proc p where p.oid in ('public.hq_board_for(uuid)'::regprocedure, 'public.courier_moves(uuid,bigint)'::regprocedure) and p.prosrc like '%0552%'),
  'name_free', not exists (select 1 from public.players p where p.company_name = 'Casa Hora 0552'),
  'lisbon', exists (select 1 from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR'),
  'fit', to_regprocedure('public.fleet_unfit(uuid)') is not null and to_regprocedure('public.cards_fit(uuid,uuid,uuid,jsonb,integer,boolean)') is not null,
  'budget_line', (select (length(d) - length(replace(d, $t$c_budget  constant interval := interval '2.5 seconds';$t$, ''))) / length($t$c_budget  constant interval := interval '2.5 seconds';$t$)
                    from (select replace(pg_get_functiondef('world.best_sales(uuid,uuid)'::regprocedure), E'\r', '') d) q),
  'day_lit', (select c.value = 'true'::jsonb from public.world_config c where c.key = 'jobs_wait_enabled'),
  'beat_ms', (select round(avg(b.ms)) from public.arrivals_beats b where b.at > now() - interval '5 minutes')) as r;
rollback;
