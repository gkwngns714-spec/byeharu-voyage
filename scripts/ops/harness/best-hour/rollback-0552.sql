do $$ begin if inet_server_addr() is not null then raise exception 'local PGlite world only: this scene writes'; end if; end $$;
-- 0552 ROLLBACK DRAFT (a WRITE: never run on prod by hand; it becomes the next migration if the change must go). Reverses the six hunks:
-- public.hq_board_for reads the day's coin an hour again for a trade card (public.cards_fit's, while jobs_wait_enabled is lit), asks no fitness and
-- serves no `unfit`; public.courier_moves offers a contract to take to any idle fleet. The client needs nothing: it reads `unfit` as optional and
-- draws whatever `score` is served.
do $r$
declare
  v_new text[] := '{}';
  v_old text[] := '{}';
  v_fn  text[] := '{}';
  v_def text;
  f     text;
  i     int;
begin
  -- hunk 1 of public.hq_board_for(uuid)
  select array_append(v_new, $h$  v_next    jsonb;
  -- 0552: her idle fleets in harbour that cannot sail now (public.fleet_unfit, the sail's own fitness), each with the sail's own refusal
  v_unfit   jsonb := '[]'::jsonb;
  v_fit     jsonb;
begin
  if p_player is null or v_purse is null then
$h$), array_append(v_old, $h$  v_next    jsonb;
begin
  if p_player is null or v_purse is null then
$h$), array_append(v_fn, 'public.hq_board_for(uuid)') into v_new, v_old, v_fn;
  -- hunk 2 of public.hq_board_for(uuid)
  select array_append(v_new, $h$  loop
    -- 0552 (owner row 402): NO TRIP IS OFFERED TO A FLEET THAT CANNOT SAIL NOW. The sail's own fitness (public.fleet_unfit, 0500: her crew, then
    -- her flagship's hull) is asked before she is priced: unfit, she is priced nothing (world.best_sales is not asked for her) and the board
    -- names her in `unfit` with the sail's own refusal, so the page says why
    v_fit := public.fleet_unfit(f.id);
    if v_fit is not null then
      v_unfit := v_unfit || jsonb_build_array(jsonb_build_object('fleet', f.id, 'fleet_name', f.name, 'at', f.at) || v_fit);
      continue;
    end if;
    if not v_caller or v_i >= v_fleets or (v_i > 0 and extract(epoch from clock_timestamp() - v_t0) * 1000 > v_budget) then
$h$), array_append(v_old, $h$  loop
    if not v_caller or v_i >= v_fleets or (v_i > 0 and extract(epoch from clock_timestamp() - v_t0) * 1000 > v_budget) then
$h$), array_append(v_fn, 'public.hq_board_for(uuid)') into v_new, v_old, v_fn;
  -- hunk 3 of public.hq_board_for(uuid)
  select array_append(v_new, $h$        -- 0498: the cards cut to what each sale's harbour takes now (public.cards_fit; dark: as they are). 0552: without the day's coin an
        -- hour (a standing job's figure, world.actions'): the board's is the trip's own, below
        from jsonb_array_elements(public.cards_fit(p_player, f.id, f.port_id, v_bs->'goods', v_runs, false)) g(e)
$h$), array_append(v_old, $h$        -- 0498: the cards cut to what each sale's harbour takes now, each with its day's coin an hour (public.cards_fit; dark: as they are)
        from jsonb_array_elements(public.cards_fit(p_player, f.id, f.port_id, v_bs->'goods', v_runs, true)) g(e)
$h$), array_append(v_fn, 'public.hq_board_for(uuid)') into v_new, v_old, v_fn;
  -- hunk 4 of public.hq_board_for(uuid)
  select array_append(v_new, $h$        -- 0552 (owner row 402): COIN A REAL HOUR IS THIS TRIP'S: its profit x 3600 over its whole real time, the two figures the card shows
        -- beside it (she buys where she lies: no empty leg). The ranking's figure, whatever the switches
        'score', round(round(s.profit) * 3600 / greatest(round(s.secs), 1)), 'profit', round(s.profit), 'seconds', round(s.secs),
$h$), array_append(v_old, $h$        -- 0498 (lit): coin an hour is the run's DAY (public.run_day through public.cards_fit), not one trip over its seconds; `profit` stays the trip's
        'score', case when public.jobs_wait_on() then (s.e->>'per_hour')::numeric else round(s.profit * 3600 / s.secs) end, 'profit', round(s.profit), 'seconds', round(s.secs),
$h$), array_append(v_fn, 'public.hq_board_for(uuid)') into v_new, v_old, v_fn;
  -- hunk 5 of public.hq_board_for(uuid)
  select array_append(v_new, $h$    'unpriced', v_unpriced,
    -- 0552: her idle fleets that cannot sail now: [{fleet, fleet_name, at, code, sentence, figures}], the sail's own refusal (public.fleet_unfit)
    'unfit', v_unfit,
$h$), array_append(v_old, $h$    'unpriced', v_unpriced,
$h$), array_append(v_fn, 'public.hq_board_for(uuid)') into v_new, v_old, v_fn;
  -- hunk 1 of public.courier_moves(uuid,bigint)
  select array_append(v_new, $h$         and not exists (select 1 from public.fleet_jobs j where j.fleet_id = f.id)
         and public.fleet_unfit(f.id) is null   -- 0552: a fleet that cannot sail now is offered no contract to take
    ), cc as materialized (
$h$), array_append(v_old, $h$         and not exists (select 1 from public.fleet_jobs j where j.fleet_id = f.id)
    ), cc as materialized (
$h$), array_append(v_fn, 'public.courier_moves(uuid,bigint)') into v_new, v_old, v_fn;
  for f in select distinct u from unnest(v_fn) u order by 1 loop
    v_def := replace(pg_get_functiondef(f::regprocedure), E'\r', '');
    for i in 1 .. array_length(v_fn, 1) loop
      continue when v_fn[i] <> f;
      if (length(v_def) - length(replace(v_def, v_new[i], ''))) / length(v_new[i]) <> 1 then
        raise exception 'rollback 0552 refuses: hunk % of % is not in the live body once', i, f;
      end if;
      v_def := replace(v_def, v_new[i], v_old[i]);
    end loop;
    execute v_def;
  end loop;
end $r$;
