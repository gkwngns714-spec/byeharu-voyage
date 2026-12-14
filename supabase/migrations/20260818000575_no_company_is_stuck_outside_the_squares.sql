-- ══════════════════════════════════════════════════════════════════════════════════
-- news: none (no company is left outside the open squares; a company cannot change to a country whose capital lies in a shut square)
-- 0575 - NO COMPANY IS STUCK OUTSIDE THE OPEN SQUARES  (live: the squares are lit, map_squares_on true since 2026-12-14 02:37 UTC)
-- ══════════════════════════════════════════════════════════════════════════════════
-- THE OWNER, 2026-12-14 (launch Tue 22 Dec): "no human company is stuck outside the open squares; founding can't pick a capital in a shut
--   square". PROD BEFORE (read only, head 0574): of six live human companies exactly one lies outside: "123123" (country Japan, capital Sakai,
--   HQ slot 1 at Sakai, its one fleet Gaivota DOCKED at Sakai, square N30E135 shut). Signed up 2026-10-21 by an account that signed in once that day;
--   no act of the company since 2026-11-30 (system events only); purse 40,115. The other five (four of the owner's at Lisbon, one at Marseille)
--   are inside.
-- ONE MOVER (no second): public.company_bring_home (0541, patched 0573) moves every fleet, with its cargo, stores, crew and purse, to the capital's
--   harbour. It reads the company's COUNTRY (public.sea_home), so a company whose country's capital is shut cannot be brought anywhere: it answers
--   outside. THE HOLE THAT MADE IT POSSIBLE: cmd.change_country (0143) lets a company sail for ANY joinable country, among them Japan, Joseon, Ming,
--   Mughal and the pirates, whose capitals are all in shut squares (founding and Restart ask Europe, public.nation_in_europe, and cannot).
-- WHAT THIS FILE DOES:
--   public.company_unstick(player)   NEW, server only, THE ONE REPAIR: a human company whose capital, first HQ or fleet lies in a shut square is given
--        the country of the NEAREST (great circle from her old capital) country a company may be founded under (public.nation_joinable and
--        public.nation_in_europe) whose capital lies in an open square; her HQ slot 1 moves to that capital; then public.company_bring_home moves
--        her fleets. Idempotent; a merchant, a closed company or one that is inside: nothing. The country change writes no NATION_CHANGED (no cooldown
--        for what the game did); each fleet moved writes its BROUGHT_HOME. For Japan the nearest is the Ottoman Empire (Istanbul), decided by default.
--   cmd.change_country (1 hunk)      a country whose capital lies in a shut square is refused (public.port_square_refusal, E_SEA_CLOSED). Dark: not read.
--   THE RUN: public.company_unstick of every human company, once, here, on real rows.
-- NOT CHANGED: the switch, any knob, any NPC, any other function. Founding (cmd.found_house) and Restart already refuse every country outside Europe,
--   and every country of Europe's list has its capital in an open square: asserted below, lit, over every country.
-- ROWS: prod 1 players row, 1 company_hqs row, 1 fleets row, 1 events row (BROUGHT_HOME). budget: no table, no cron job, no autovacuum or fillfactor change.
-- LOCKS: CREATE FUNCTION x1; CREATE OR REPLACE x1 by hunk. TIME: well under a second. BUDGET: statement_timeout 60 s, lock_timeout 5 s.
-- ROLLBACK (forward): the hunk reversed (OLD text below) and the function dropped. The moved company is not moved back (nothing outside is playable).
-- SELF-ASSERT: the hunk once and reversing; no other function or knob moved; the new function reachable by no client; THE PROBE (rolled back, lit): a
--   company of Japan at Sakai with cargo is moved with her cargo, purse and fleet to Istanbul, HQ with her, idempotent; change_country refuses Japan lit
--   and not dark; founding and Restart's countries all lie in open squares; and AFTER THE RUN no human company has her capital, first HQ or a fleet in a
--   shut square.
-- ══════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_new    constant text[] := array['public.company_unstick(uuid)']::text[];
  c_hunked constant text[] := array['cmd.change_country(text)']::text[];
  c_uid    constant uuid := '00000000-0575-4000-8000-0000000000a1';
  v_t0        timestamptz := clock_timestamp();
  v_h         record;
  v_def       text;
  v_pre       text;
  v_fn_before text;
  v_meta      text;
  v_cfg_before text;
  v_lived     boolean := false;
  r           record;
  v_a         uuid;
  v_fa        uuid;
  v_sak       uuid := (select p.id from public.ports p where p.code = 'SAK' and p.kind = 'HARBOUR');
  v_ist       uuid := (select p.id from public.ports p where p.code = 'IST' and p.kind = 'HARBOUR');
  v_ott       uuid := (select n.id from public.nations n where n.code = 'OTT');
  v_jpn       uuid := (select n.id from public.nations n where n.code = 'JPN');
  v_good      text := (select g.code from public.goods g order by g.code limit 1);
  v_cargo     text;
  v_ducats    bigint;
  v_r         jsonb;
  v_n         int := 0;
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if exists (select 1 from unnest(c_new) u(q) where to_regprocedure(u.q) is not null) then
    raise exception '0575 refuses: it has been applied once';
  end if;
  if exists (select 1 from unnest(c_hunked) u(q) where to_regprocedure(u.q) is null) or to_regclass('public.map_squares') is null
     or to_regprocedure('public.port_square_refusal(uuid,uuid)') is null or to_regprocedure('public.company_bring_home(uuid)') is null
     or to_regprocedure('public.nation_in_europe(uuid)') is null or to_regprocedure('voyage.gc_distance_nm(double precision,double precision,double precision,double precision)') is null
     or v_sak is null or v_ist is null or v_ott is null or v_jpn is null or v_good is null then
    raise exception '0575 refuses: 0573, a function it asks, a good, Sakai, Istanbul, Japan or the Ottomans is not in this world';
  end if;

  -- ── 1. THE PRE-IMAGES: every other function and the knobs ──
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) into v_cfg_before from public.world_config c;

  -- ── 2. THE FUNCTION ──
  execute $f$
create function public.company_unstick(p_player uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $body$
-- 0575 (owner 2026-12-14): THE ONE REPAIR OF A COMPANY THAT LIES OUTSIDE THE OPEN SQUARES. A human company (not a merchant, not closed) is OUTSIDE when
-- her country's capital, her first HQ or any fleet's harbour (or, at sea, the square of her point) lies in a shut square (public.square_shut; dark: never).
-- Outside, she is given the country of the nearest (great circle from her old capital) one a company may be founded under (public.nation_joinable and
-- public.nation_in_europe) whose capital lies in an open square, her HQ slot 1 moves to that capital's harbour, and public.company_bring_home, the one mover,
-- brings every fleet to it. No NATION_CHANGED is written (no cooldown for what the game did). Idempotent: inside, nothing is read twice or written. Server only.
declare
  v_pl   public.players%rowtype;
  v_code text;
  v_cap  public.ports%rowtype;
  v_old  public.ports%rowtype;
  v_cut  boolean;
  v_out  boolean;
  v_new  uuid;
  v_mov  jsonb;
begin
  select x.* into v_pl from public.players x where x.id = p_player and not x.is_npc and x.retired_at is null for update;
  if v_pl.id is null then
    return jsonb_build_object('company', false, 'outside', false);
  end if;
  v_code := public.sea_home(p_player);
  select p.* into v_old from public.ports p where p.code = v_code and p.kind = 'HARBOUR';
  v_cut := public.square_shut(public.harbour_square(v_old.id));
  v_out := v_cut
        or exists (select 1 from public.company_hqs h where h.player_id = p_player and h.slot = 1 and public.square_shut(public.harbour_square(h.port_id)))
        or exists (select 1 from public.fleets f
                    where f.player_id = p_player
                      and public.square_shut(case when f.port_id is not null then public.harbour_square(f.port_id)
                                                  when f.lat is not null and f.lon is not null then public.square_of(f.lat::float8, f.lon::float8) end));
  if not v_out then
    return jsonb_build_object('company', true, 'outside', false, 'home', v_code);
  end if;
  if v_cut then
    select n.id into v_new
      from public.nations n
      join public.ports c on c.code = n.capital_port_code and c.kind = 'HARBOUR'
     where public.nation_joinable(n.id) and public.nation_in_europe(n.id) and not public.square_shut(public.harbour_square(c.id))
     order by voyage.gc_distance_nm(v_old.lat::float8, v_old.lon::float8, c.lat::float8, c.lon::float8), n.code
     limit 1;
    select c.* into v_cap from public.nations n join public.ports c on c.code = n.capital_port_code and c.kind = 'HARBOUR' where n.id = v_new;
    if v_new is null then
      raise exception '0575: no open country takes company %', p_player;
    end if;
    update public.players set nation_id = v_new where id = p_player;
  else
    select p.* into v_cap from public.ports p where p.code = v_code and p.kind = 'HARBOUR';
  end if;
  update public.company_hqs set port_id = v_cap.id where player_id = p_player and slot = 1 and port_id is distinct from v_cap.id;
  v_mov := public.company_bring_home(p_player);
  return jsonb_build_object('company', true, 'outside', true, 'from', v_old.code, 'home', v_cap.code, 'moved', v_mov);
end
$body$
  $f$;
  revoke all on function public.company_unstick(uuid) from public, anon, authenticated, service_role;
  comment on function public.company_unstick(uuid) is
    '0575: a company outside the open squares gets the nearest open country, her first HQ and every fleet (company_bring_home) there; idempotent. Server only.';

  -- ── 3. THE HUNK (once in its live body, reversing) ──
  for v_h in
    select * from (values
      (1, 'cmd.change_country(text)',
       $o$    perform 1 from public.players where id = v_player for update;$o$,
       $o$    -- 0575 (owner 2026-12-14): THE SQUARES. A company does not sail for a country whose capital lies in a shut square: her way home would lie outside
    -- (public.company_bring_home). public.port_square_refusal is the one refusal. Dark: not read.
    if public.squares_on() then
      perform cmd.refuse(x.r) from (select public.port_square_refusal(v_player, (select p.id from public.ports p where p.code = v_to.capital_port_code and p.kind = 'HARBOUR')) as r) x where x.r is not null;
    end if;
    perform 1 from public.players where id = v_player for update;$o$)
    ) t(o, fn, old, new)
    order by t.o
  loop
    v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
    v_pre := v_def;
    if (length(v_def) - length(replace(v_def, v_h.old, ''))) / length(v_h.old) <> 1 then
      raise exception '0575 refuses: hunk % of % is not in its live body once', v_h.o, v_h.fn;
    end if;
    execute replace(v_def, v_h.old, v_h.new);
    v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
    if (length(v_def) - length(replace(v_def, v_h.new, ''))) / length(v_h.new) <> 1 or replace(v_def, v_h.new, v_h.old) <> v_pre then
      raise exception '0575 self-assert FAIL: hunk % of % is not in the new body once, or does not reverse', v_h.o, v_h.fn;
    end if;
  end loop;

  -- ── 4. SELF-ASSERT: the catalog, the grants, the knobs ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked || c_new) u(q)))) <> v_fn_before then
    raise exception '0575 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0575 self-assert FAIL: the grants, volatility, definer, search path or owner of cmd.change_country moved';
  end if;
  if exists (select 1 from unnest(c_new) u(q)
              where has_function_privilege('authenticated', u.q::regprocedure, 'execute') or has_function_privilege('anon', u.q::regprocedure, 'execute'))
     or (select count(*) from public.client_write_grants()) <> 0 then
    raise exception '0575 self-assert FAIL: the new function is reachable by a client';
  end if;

  -- ── 5. THE PROBE, LIT (rolled back): a company of Japan at Sakai, with cargo ──
  begin
    update public.world_config set value = 'true'::jsonb where key = 'map_squares_on';
    -- founding's countries (Europe's list) all lie in open squares; and the countries a company may change to are asked by their squares
    if exists (select 1 from public.nations n join public.ports c on c.code = n.capital_port_code and c.kind = 'HARBOUR'
                where public.nation_joinable(n.id) and public.nation_in_europe(n.id) and public.square_shut(public.harbour_square(c.id))) then
      raise exception '0575 self-assert FAIL: a country a company may be founded under has its capital in a shut square';
    end if;
    v_a := public.new_house(c_uid, 'Casa Regra 0575', 'PRT');
    select f.id into v_fa from public.fleets f where f.player_id = v_a;
    perform cmd.assume_identity(c_uid);
    v_r := cmd.change_country('JPN');
    if v_r ->> 'error_code' is distinct from 'E_SEA_CLOSED' or (select n.code from public.players pl join public.nations n on n.id = pl.nation_id where pl.id = v_a) <> 'PRT' then
      raise exception '0575 self-assert FAIL: lit, a change to Japan is not refused by its square: %', v_r;
    end if;
    -- she is placed outside by hand: Japan, an HQ and a fleet at Sakai, a cargo aboard
    update public.players set nation_id = v_jpn where id = v_a;
    update public.company_hqs set port_id = v_sak where player_id = v_a and slot = 1;
    update public.fleets set port_id = v_sak, lat = null, lon = null, status = 'DOCKED' where id = v_fa;
    update public.ships s set cargo = jsonb_build_object(v_good, 3) where s.id = (select s2.id from public.ships s2 where s2.fleet_id = v_fa order by s2.id limit 1);
    select md5(string_agg(s.id::text || s.cargo::text, ',' order by s.id)) into v_cargo from public.ships s where s.fleet_id = v_fa;
    select ducats into v_ducats from public.players where id = v_a;
    v_r := public.company_unstick(v_a);
    if (v_r ->> 'outside')::boolean is not true or v_r ->> 'from' <> 'SAK' or v_r ->> 'home' <> 'IST'
       or (select pl.nation_id from public.players pl where pl.id = v_a) <> v_ott
       or (select h.port_id from public.company_hqs h where h.player_id = v_a and h.slot = 1) <> v_ist
       or (select f.port_id from public.fleets f where f.id = v_fa) <> v_ist
       or (select f.status from public.fleets f where f.id = v_fa) <> 'DOCKED'
       or (select md5(string_agg(s.id::text || s.cargo::text, ',' order by s.id)) from public.ships s where s.fleet_id = v_fa) <> v_cargo
       or (select pl.ducats from public.players pl where pl.id = v_a) <> v_ducats
       or (select count(*) from public.events e where e.player_id = v_a and e.kind = 'BROUGHT_HOME') <> 1
       or exists (select 1 from public.events e where e.player_id = v_a and e.kind = 'NATION_CHANGED') then
      raise exception '0575 self-assert FAIL: a company at Sakai was not moved whole to Istanbul: %', v_r;
    end if;
    if (public.company_unstick(v_a) ->> 'outside')::boolean is not false
       or (select count(*) from public.events e where e.player_id = v_a and e.kind = 'BROUGHT_HOME') <> 1 then
      raise exception '0575 self-assert FAIL: the repair is not idempotent';
    end if;
    -- a company already inside is left as she is
    if (public.company_unstick((select p.id from public.players p where p.is_npc limit 1)) ->> 'company')::boolean is not false then
      raise exception '0575 self-assert FAIL: a merchant was read as a company';
    end if;
    -- dark: the same change to Japan is not refused by a square
    update public.world_config set value = 'false'::jsonb where key = 'map_squares_on';
    if cmd.change_country('JPN') ->> 'error_code' = 'E_SEA_CLOSED' then
      raise exception '0575 self-assert FAIL: dark, a square refuses a country';
    end if;
    raise exception using errcode = 'ZX575', message = 'PROBE_ROLLBACK_0575';
  exception when sqlstate 'ZX575' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.players p where p.company_name = 'Casa Regra 0575')
     or (select count(*) from public.world_config c where c.key = 'map_squares_on') <> 1 then
    raise exception '0575 self-assert FAIL: the probe did not run to its end, or left something behind';
  end if;

  -- ── 6. THE RUN, on real rows: every human company outside is brought inside ──
  for r in select p.id from public.players p where not p.is_npc and p.retired_at is null order by p.created_at, p.id loop
    if (public.company_unstick(r.id) ->> 'outside')::boolean then
      v_n := v_n + 1;
    end if;
  end loop;
  if exists (select 1 from public.players p
              where not p.is_npc and p.retired_at is null
                and (public.square_shut(public.harbour_square((select c.id from public.ports c where c.code = public.sea_home(p.id) and c.kind = 'HARBOUR')))
                     or exists (select 1 from public.company_hqs h where h.player_id = p.id and h.slot = 1 and public.square_shut(public.harbour_square(h.port_id)))
                     or exists (select 1 from public.fleets f where f.player_id = p.id and f.port_id is not null and public.square_shut(public.harbour_square(f.port_id))))) then
    raise exception '0575 self-assert FAIL: a human company still lies outside the open squares';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) <> v_cfg_before then
    raise exception '0575 self-assert FAIL: a knob moved';
  end if;
  if clock_timestamp() - v_t0 > interval '45 seconds' then
    raise exception '0575 self-assert FAIL: the file took % (budget 45 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0575 self-assert ok: NO COMPANY IS STUCK OUTSIDE THE SQUARES. % compan(ies) brought inside on this world; change_country asks the squares; probe (Sakai to Istanbul with cargo, idempotent, dark unread) rolled back; % ms',
    v_n, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
end $m$;
