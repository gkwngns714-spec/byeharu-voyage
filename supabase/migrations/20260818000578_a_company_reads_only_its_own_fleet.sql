-- ══════════════════════════════════════════════════════════════════════════════════
-- news: none (security: a company can no longer read another company's fleet through three doors)
-- 0578 - A COMPANY READS ONLY ITS OWN FLEET  (live; closes three leaks found by the launch security test, local copy, 2026-12-14)
-- ══════════════════════════════════════════════════════════════════════════════════
-- THE TEST (owner, 2026-12-14: "player A cannot read or change player B's company, fleets, cargo, orders, reports through any client door"): 20 players on a
--   local PGlite world, 1,472 calls of 218 client-executable functions as A with B's ids. Tables and views: no leak (33 client SELECT relations, all RLS by
--   current_player_id()). No call changed B's state. THREE READS leaked B's data, each with no owner check on an id the caller passes:
--   cmd.preview(fleet, text, path)     dry-runs the order as the fleet's OWNER: A read B's cargo quantity and cost basis, hold room, crew, provisions, and
--                                      whether the fleet exists and is at sea. FIX: a fleet that is not hers answers as a fleet that does not exist.
--   world.warehouse(port, fleet)       'aboard' listed the fleet's cargo whoever's it was. FIX: only her own fleet's cargo is listed.
--   voyage.position(voyage, at)        B's live latitude, longitude and miles done, to any caller who has the voyage id (a random uuid). It is not a client
--                                      door (the client reads positions through world.fleets); world.fights and world.npc_fleet_card (security definer) call it for
--                                      others' ships by design. FIX: EXECUTE revoked from authenticated and anon; the definer doors are unaffected.
--   Server callers (no JWT: auth.uid() null: the beat, merchants, proofs) are not asked: nothing changes for them.
-- ROWS: none. budget: no table, no cron job, no autovacuum or fillfactor change. LOCKS: CREATE OR REPLACE x2 by hunks; one REVOKE. TIME: well under a second.
-- ROLLBACK (forward): the two hunks reversed (OLD texts below) and grant execute on voyage."position"(uuid, timestamptz) to authenticated.
-- SELF-ASSERT: each hunk once and reversing; no other function moved; position's body and grants otherwise as before; THE PROBE (rolled back): A previews, and
--   reads the warehouse of, B's fleet exactly as of a fleet that does not exist, B does both of his own; A and anon cannot execute voyage.position.
-- ══════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['cmd.preview(uuid,text,jsonb)', 'world.warehouse(uuid,uuid)']::text[];
  c_pos    constant text   := 'voyage."position"(uuid,timestamp with time zone)';
  c_ua     constant uuid := '00000000-0578-4000-8000-0000000000a1';
  c_ub     constant uuid := '00000000-0578-4000-8000-0000000000b2';
  v_t0        timestamptz := clock_timestamp();
  v_h         record;
  v_def       text;
  v_pre       text;
  v_fn_before text;
  v_meta      text;
  v_pos_def   text;
  v_cfg_before text;
  v_lived     boolean := false;
  v_a         uuid;
  v_b         uuid;
  v_fb        uuid;
  v_good      text := (select g.code from public.goods g order by g.code limit 1);
  v_lis       uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_r1        jsonb;
  v_r2        jsonb;
  v_w         jsonb;
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if exists (select 1 from unnest(c_hunked) u(q) where to_regprocedure(u.q) is null) or to_regprocedure(c_pos) is null or v_lis is null or v_good is null then
    raise exception '0578 refuses: a function it cuts, a good or Lisbon is not in this world';
  end if;
  if pg_get_functiondef('cmd.preview(uuid,text,jsonb)'::regprocedure) like '%0578%' then
    raise exception '0578 refuses: it has been applied once';
  end if;

  -- ── 1. THE PRE-IMAGES ──
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked || array[c_pos]) u(q)));
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  v_pos_def := replace(pg_get_functiondef(c_pos::regprocedure), E'\r', '');
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) into v_cfg_before from public.world_config c;

  -- ── 2. THE HUNKS (each once in its live body, each reversing) ──
  for v_h in
    select * from (values
      (1, 'cmd.preview(uuid,text,jsonb)',
       $o$  select player_id into v_player from public.fleets where id = p_fleet;
  begin
    v_parsed := cmd.parse(v_player, p_fleet, p_text);$o$,
       $o$  select player_id into v_player from public.fleets where id = p_fleet;
  -- 0578: a fleet that is not hers answers as a fleet that does not exist (no read of another company's cargo, hold, crew, provisions or whereabouts).
  -- Server callers (no JWT) are not asked.
  if auth.uid() is not null and v_player is distinct from public.current_player_id() then
    v_player := null;
    p_fleet  := gen_random_uuid();
  end if;
  begin
    v_parsed := cmd.parse(v_player, p_fleet, p_text);$o$),
      (2, 'world.warehouse(uuid,uuid)',
       $o$    'aboard', case when p_fleet is null then '[]'::jsonb else ($o$,
       $o$    'aboard', case when p_fleet is null
                        or not exists (select 1 from public.fleets fl where fl.id = p_fleet and (auth.uid() is null or fl.player_id = v_player))   -- 0578: her own fleet's cargo only
                   then '[]'::jsonb else ($o$)
    ) t(o, fn, old, new)
    order by t.o
  loop
    v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
    v_pre := v_def;
    if (length(v_def) - length(replace(v_def, v_h.old, ''))) / length(v_h.old) <> 1 then
      raise exception '0578 refuses: hunk % of % is not in its live body once', v_h.o, v_h.fn;
    end if;
    execute replace(v_def, v_h.old, v_h.new);
    v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
    if (length(v_def) - length(replace(v_def, v_h.new, ''))) / length(v_h.new) <> 1 or replace(v_def, v_h.new, v_h.old) <> v_pre then
      raise exception '0578 self-assert FAIL: hunk % of % is not in the new body once, or does not reverse', v_h.o, v_h.fn;
    end if;
  end loop;
  revoke all on function voyage."position"(uuid, timestamp with time zone) from public, anon, authenticated;

  -- ── 3. SELF-ASSERT: the catalog, the grants, the knobs ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked || array[c_pos]) u(q)))) <> v_fn_before then
    raise exception '0578 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0578 self-assert FAIL: the grants, volatility, definer, search path or owner of a cut function moved';
  end if;
  if replace(pg_get_functiondef(c_pos::regprocedure), E'\r', '') <> v_pos_def
     or has_function_privilege('authenticated', c_pos::regprocedure, 'execute') or has_function_privilege('anon', c_pos::regprocedure, 'execute') then
    raise exception '0578 self-assert FAIL: voyage.position changed its body, or a client can still execute it';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) <> v_cfg_before then
    raise exception '0578 self-assert FAIL: a knob moved';
  end if;

  -- ── 4. THE PROBE (rolled back): B's fleet with cargo; A asks about it ──
  begin
    v_a := public.new_house(c_ua, 'Casa Regra 0578 A', 'PRT');
    v_b := public.new_house(c_ub, 'Casa Regra 0578 B', 'PRT');
    select f.id into v_fb from public.fleets f where f.player_id = v_b;
    update public.ships s set cargo = jsonb_build_object(v_good, 3) where s.id = (select s2.id from public.ships s2 where s2.fleet_id = v_fb order by s2.id limit 1);
    -- A asks about B's fleet, and about a fleet that does not exist: the same answer
    perform cmd.assume_identity(c_ua);
    v_r1 := cmd.preview(v_fb, 'SELL ' || v_good || ' ALL', null);
    v_r2 := cmd.preview(gen_random_uuid(), 'SELL ' || v_good || ' ALL', null);
    if v_r1 #>> '{parsed,fleet_id}' = v_fb::text or v_r1 ->> 'queued' is not null
       or (v_r1 - 'fixes' - 'parsed') is distinct from (v_r2 - 'fixes' - 'parsed')
       or ((v_r1 #- '{parsed,fleet_id}') - 'fixes') is distinct from ((v_r2 #- '{parsed,fleet_id}') - 'fixes') then
      raise exception '0578 self-assert FAIL: A reads a difference between B''s fleet and none: % / %', v_r1, v_r2;
    end if;
    v_w := world.warehouse(v_lis, v_fb);
    if jsonb_array_length(v_w -> 'aboard') <> 0 then
      raise exception '0578 self-assert FAIL: A reads B''s cargo in the warehouse: %', v_w;
    end if;
    -- B asks about his own
    perform cmd.assume_identity(c_ub);
    v_r1 := cmd.preview(v_fb, 'SELL ' || v_good || ' ALL', null);
    if v_r1 ->> 'error_code' = 'E_NO_SUCH_FLEET' then
      raise exception '0578 self-assert FAIL: B cannot preview his own fleet: %', v_r1;
    end if;
    v_w := world.warehouse(v_lis, v_fb);
    if jsonb_array_length(v_w -> 'aboard') <> 1 or v_w #>> '{aboard,0,qty}' <> '3' then
      raise exception '0578 self-assert FAIL: B''s own warehouse does not list his cargo: %', v_w;
    end if;
    raise exception using errcode = 'ZX578', message = 'PROBE_ROLLBACK_0578';
  exception when sqlstate 'ZX578' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.players p where p.company_name like 'Casa Regra 0578%') then
    raise exception '0578 self-assert FAIL: the probe did not run to its end, or left something behind';
  end if;
  if clock_timestamp() - v_t0 > interval '45 seconds' then
    raise exception '0578 self-assert FAIL: the file took % (budget 45 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0578 self-assert ok: A READS ONLY HER OWN FLEET. preview and warehouse answer a stranger''s fleet as none; voyage.position closed to clients; probe rolled back; % ms',
    round(extract(epoch from clock_timestamp() - v_t0) * 1000);
end $m$;
