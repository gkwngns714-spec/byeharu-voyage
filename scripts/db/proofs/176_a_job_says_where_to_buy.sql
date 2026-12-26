-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 176 - A JOB SAYS WHERE TO BUY, AND YOUR WEEK IS COUNTED LIVE  (migration 0473; docs/design/playable-2026-11-22.md section 5, S4 and S6;
--   docs/dev-log/2026-11-22-requests-source.md)
--
--   Lit, through public.hold_request_post, world.contracts and world.houses_week, rolled back with proof.mjs's transaction. The scene: thirty
--   harbours given room for two more hold jobs each, posted at the first second of today's game day and again a minute before its end; a
--   probe company with a week far above any real house's, its sales after the history job's mark, and a settled rival.
--   0594 (THE WEEK IS A RACE) moved the board to the one profit of a week: your live figure, your place and its cost (this proof's
--   WL_LIVE and WL_COST, on the cash measure of 0473) are PROOF 288's now.
--
--
-- @pass RS_REACH   lit: every job posted is sold at its source, not at the poster, and a Barca sails to the source and back in half the time it stands
-- @pass RS_TIGHT   lit, a minute before the game day ends: a job posted is still within reach of its shorter time (or none is posted)
-- @pass RS_READ    the read serves a hold job's `from` (code, name, nm, a Barca's sail_seconds) and none on a city's request
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $p$
declare
  v_ports  uuid[];
  v_p      uuid;
  v_ids    uuid[];
  v_ids0   uuid[];   -- the jobs that stood before this proof posted any
  v_now    timestamptz;
  v_n      int := 0;
  v_tight  int := 0;
  v_mins   numeric[] := '{}';
  c        public.trade_contracts%rowtype;
  v_nm     numeric;
  v_left   numeric;
  v_a      jsonb;
  v_rd     int := 0;
  v_ex     jsonb;
begin
  update public.world_config set value = 'false'::jsonb where key = 'city_treasury_enabled';
  update public.world_config set value = 'true'::jsonb where key = 'hold_requests_enabled';
  update public.world_config set value = to_jsonb(1000) where key = 'hold_request_open_max';   -- room at every harbour
  v_ports := array(select p.id from public.ports p where p.kind = 'HARBOUR' order by md5(p.code) limit 30);
  v_ids := array(select t.id from public.trade_contracts t);
  v_ids0 := v_ids;

  -- ── RS_REACH: at the first second of today's game day ──
  v_now := public.clock_start('game_day', world.game_day()) + interval '1 second';
  foreach v_p in array v_ports loop
    perform public.hold_request_post(v_p, v_now);
    perform public.hold_request_post(v_p, v_now);
  end loop;
  for c in select * from public.trade_contracts t where t.size = 'hold' and t.id <> all (v_ids) loop
    v_nm := (select (r.reaches ->> sp.code)::numeric from public.sea_reaches r, public.ports sp where r.port_id = c.port_id and sp.id = c.source_port_id);
    v_left := extract(epoch from public.clock_start('game_day', c.expires_day) - v_now);
    if c.source_port_id is null or c.source_port_id = c.port_id or v_nm is null
       or not exists (select 1 from public.port_specialties s where s.port_id = c.source_port_id and s.good_id = c.good_id)
       or exists (select 1 from public.port_specialties s where s.port_id = c.port_id and s.good_id = c.good_id)
       or 2 * v_nm / public.wc_num('hold_request_speed_kn') * 3600 / public.wc_num('time_compression') > 0.5 * v_left + 0.5 then
      raise exception 'PROOF 176 FAIL: a job not sold at its source, or its source out of reach: % (% nm, % s left)', to_jsonb(c), v_nm, v_left;
    end if;
    v_n := v_n + 1;
    v_mins := v_mins || round(v_nm / public.wc_num('hold_request_speed_kn') * 60 / public.wc_num('time_compression'), 1);
  end loop;
  if v_n < 30 then
    raise exception 'PROOF 176 FAIL: thirty harbours with room posted only % jobs within reach', v_n;
  end if;
  raise notice 'PASS: RS_REACH — % jobs at 30 harbours, each sold at its source; one way for a Barca: min % min, median % min, max % min',
    v_n, (select min(m) from unnest(v_mins) m), (select percentile_cont(0.5) within group (order by m) from unnest(v_mins) m), (select max(m) from unnest(v_mins) m);

  -- ── RS_TIGHT: a minute before the game day ends (the next game day's seqs are fresh, so the posts are new rows) ──
  v_ids := array(select t.id from public.trade_contracts t);
  v_now := public.clock_start('game_day', world.game_day() + 1) - interval '60 seconds';
  foreach v_p in array v_ports[1:10] loop
    v_tight := v_tight + public.hold_request_post(v_p, v_now);
  end loop;
  for c in select * from public.trade_contracts t where t.size = 'hold' and t.id <> all (v_ids) loop
    v_nm := (select (r.reaches ->> sp.code)::numeric from public.sea_reaches r, public.ports sp where r.port_id = c.port_id and sp.id = c.source_port_id);
    v_left := extract(epoch from public.clock_start('game_day', c.expires_day) - v_now);
    if c.source_port_id is null or 2 * v_nm / public.wc_num('hold_request_speed_kn') * 3600 / public.wc_num('time_compression') > 0.5 * v_left + 0.5 then
      raise exception 'PROOF 176 FAIL: a job posted late is out of reach of its time: % (% nm, % s left)', to_jsonb(c), v_nm, v_left;
    end if;
  end loop;
  raise notice 'PASS: RS_TIGHT — a minute before the day ends, % of 10 harbours posted, each within reach of the time it stands', v_tight;

  -- ── RS_READ ──
  -- EVERY hold job this proof made is read: the ones posted at the day's first second (RS_REACH: they stand all day), the late ones,
  -- and any the read posts itself at the wall clock. It was the last two alone, and RS_TIGHT rightly posts none a minute before the
  -- day ends, so the marker hung on what the read could post NOW: nothing within reach in the last minutes of the four-hour game day
  -- (the red of 2026-11-25; reproduced with the clock stood 120 s before the day's end, green 900 s before it).
  foreach v_p in array v_ports[1:5] loop
    for v_a in select e from jsonb_array_elements(world.contracts(v_p) -> 'contracts') e loop
      if v_a ->> 'size' = 'hold' and (v_a ->> 'id')::uuid <> all (v_ids0) then
        select * into c from public.trade_contracts t where t.id = (v_a ->> 'id')::uuid;
        if c.source_port_id is not null and (v_a -> 'from' ->> 'code' is distinct from (select p.code from public.ports p where p.id = c.source_port_id)
           or v_a -> 'from' ->> 'name' is distinct from (select p.name from public.ports p where p.id = c.source_port_id)
           or (v_a -> 'from' ->> 'sail_seconds')::int is null or (v_a -> 'from' ->> 'nm')::numeric is null) then
          raise exception 'PROOF 176 FAIL: the read serves a hold job''s source wrong: %', v_a;
        end if;
        v_rd := v_rd + 1;
        v_ex := v_a -> 'from';
      elsif v_a ->> 'size' = 'city' and v_a -> 'from' <> 'null'::jsonb then
        raise exception 'PROOF 176 FAIL: a city''s request serves a source: %', v_a;
      end if;
    end loop;
  end loop;
  if v_rd = 0 then
    raise exception 'PROOF 176 FAIL: the read served no hold job at five harbours that posted';
  end if;
  raise notice 'PASS: RS_READ — % hold rows read with their source (e.g. %), none on a city''s request', v_rd, v_ex;
end $p$;
