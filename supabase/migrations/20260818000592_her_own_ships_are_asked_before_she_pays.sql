-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none
-- 0592 - HER OWN SHIPS ARE ASKED BEFORE SHE PAYS  (one read says one thing more; four functions, three cut by hunks; no table, no knob, no cron job, no door)
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE GAP (the review of 0591, live 2026-12-24): a square is sold by the best hull a company HOLDS OR IS SOLD (public.company_seas_shut,
--   0591: the tier 1 hulls reach wave 15). The Canaries' sea asks wave 10. A company whose every ship is wave 6 or 8 read "Ships can
--   sail there", paid 50,000 coins, and was refused at each of its harbours by her hull. Reproduced on the local world before this file
--   (docs/dev-log/2026-12-24-her-own-ships-are-asked-before-she-pays.md).
-- THE RULE CHOSEN (decided by default): THE SQUARE STAYS ON SALE, AND THE OFFER SAYS THE TRUTH BEFORE SHE PAYS. She may buy the square
--   first and the better ship after, so the sale is not refused (refusing it would take the Canaries' square, the first goal of the map,
--   off the chart of every company that has not yet built a bigger ship, and would hide its price). world.square_offer now also answers
--   `hull`: null when a ship she OWNS could use the square, else {wave, needs_wave}: the best wave resistance a fleet of hers has, and
--   the least that would do. The tray says it above Open and Pay. A company with a good enough ship reads `hull` null: no change.
-- ONE RULE, NO SECOND COPY: the judgement of a sale is public.squares_use (0591). It is not written again: it now takes the wave to ask
--   with. None given (every caller of 0591): the best she holds or is sold, 0591's answer to the letter. Given: that wave alone.
--   public.square_hull_short asks the same judgement with the best wave she holds, and, when that says no, with each sea's own ask above
--   hers, lowest first, until it says yes: that ask is what she needs. The hull's test itself is still public.sea_refusal (0215) alone.
--   public.company_wave(player)              NEW. The best wave a fleet of hers holds (public.fleet_wave, 0215). The one reading of it.
--   public.company_seas_shut(player, wave)   0591's body, MOVED here by three hunks (its name line, and two: the wave given is asked; none: held or sold).
--   public.squares_use(player, wave)         0591's body, MOVED here by two hunks (its name line, and one: it hands the wave on).
--   public.company_seas_shut(player), public.squares_use(player)   SUPERSEDED (0591's two functions, re-cut whole): each now asks the
--                                            two-argument body above with no wave given. Why: the one judgement had to be asked with
--                                            another wave, and a second copy of it would drift. The change is LOGICAL for no caller:
--                                            with no wave the answer is 0591's (asserted: read before and after). Their callers, owner,
--                                            grants and settings are not touched.
--   world.square_offer(square)               RE-CUT by one hunk (below).
--   public.square_hull_short(player, square) NEW. Null, or {wave, needs_wave}. A STEP TOO: a step is judged by the same rule (it is a
--                                            step only while it leads to a port a ship of that wave could enter), so a step that leads
--                                            only to ports her own ships cannot enter says the same.
--   world.square_offer(square)               one hunk: `hull`, asked only when the sale itself is open to her (refusal null) or waits
--                                            on her purse alone (E_INSUFFICIENT_FUNDS: she is saving up for it and should know now).
-- NOT CHANGED: cmd.open_square and public.square_open_refusal (what is sold, and for how much), world.my_squares (what is marked for
--   sale), the door public.sea_gate, every knob and switch. No client door is added: the tray reads the offer it already reads.
-- ROWS: none written, here or at rest. budget: no table, no index, no cron job, no autovacuum or fillfactor setting; nothing on any
--   tick. The offer is one press: one more pass of public.squares_use, and at most one more a sea ask above her wave when she is short.
-- LOCKS: CREATE FUNCTION x4; CREATE OR REPLACE x3; lock_timeout 5 s. TIME: 28 s in the in-browser database on a busy machine (the offer
--   of each square beside a new company's map is read twice, then the probe).
--   BUDGET: statement_timeout 300 s (0591's: the in-browser database on a loaded machine has run four times slower).
-- ROLLBACK (forward): QUICK: the hunk of world.square_offer the other way round (the offer says no `hull`; the client then shows
--   nothing more). FULL: also the two 0591 bodies written back under their one-argument names and the four new functions dropped.
-- SELF-ASSERT: each hunk once and reversing to 0591's body; no other function moved; the cut functions' owner, grants, volatility and
--   settings stand; the new bodies for no client role, nor service_role; the writers law zero; no knob moved. THE ANSWERS UNMOVED for a
--   probe company (read before and after, rolled back): the seas shut, every square's use, her chart, and the offer of every square
--   that touches her map, less `hull`. THE PROBE (rolled back; one company at Lisbon, the squares and the seas lit as 0591's probe lit them, the seas of the Canaries' square
--   made to ask what the probe needs): her ships good enough: `hull` null. The seas ask one more than her best wave: the square is still
--   for sale, the offer names her wave and the ask, the step beside it says the same, she pays, and the door refuses her hull at
--   Tenerife (what the offer told her). The seas ask three more: the ask named is three more. An open square, a far square, a merchant
--   and nobody: `hull` null.
-- VERSION: 0592 (0591 is the head; this file leans on 0591, 0585 and 0215).
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_moved constant text[] := array['public.company_seas_shut(uuid)', 'public.squares_use(uuid)'];   -- their bodies move to a second argument
  c_cut   constant text[] := c_moved || array['world.square_offer(text)'];
  c_new   constant text[] := array['public.company_wave(uuid)', 'public.company_seas_shut(uuid,numeric)', 'public.squares_use(uuid,numeric)',
                                   'public.square_hull_short(uuid,text)'];
  c_a     constant uuid := '00000000-0592-4000-8000-0000000000a1';
  c_sq    constant text := 'N15W030';   -- the Canaries' square
  c_step  constant text := 'N15W015';   -- the empty square east of it: a step to its ports
  x            record;
  v_def        text;
  v_pre        text;
  v_old        text;
  v_new        text;
  v_n          int;
  v_fn_before  text;
  v_meta       text;
  v_cfg        text;
  v_ans        text;
  v_acc        text;
  v_lived      boolean := false;
  v_a          uuid;
  v_fa         uuid;
  v_npc        uuid;
  v_own        numeric;
  v_best       numeric;
  v_r          jsonb;
  v_s          jsonb;
  v_lis  uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_ten  uuid := (select p.id from public.ports p where p.code = 'TEN' and p.kind = 'HARBOUR');
begin
  perform set_config('statement_timeout', '300s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if exists (select 1 from unnest(c_new) u(q) where to_regprocedure(u.q) is not null) then
    raise exception '0592 refuses: it has been applied once';
  end if;
  if exists (select 1 from unnest(c_cut || array['public.square_open_refusal(uuid,text)', 'public.square_shut_for(uuid,text)', 'public.square_touches_open(uuid,text)',
                                                 'world.my_squares()', 'cmd.open_square(text)', 'public.fleet_wave(uuid)', 'public.hull_shut(uuid,text)',
                                                 'public.sea_refusal(integer,numeric,text[],jsonb,integer)', 'public.sea_gate(uuid,uuid,uuid,jsonb)',
                                                 'public.sea_course(uuid,uuid)', 'public.harbour_square(uuid)', 'public.harbour_zone(uuid)',
                                                 'public.current_player_id()', 'cmd.assume_identity(uuid)', 'public.client_executable_writers()']) u(q)
              where to_regprocedure(u.q) is null)
     or to_regclass('public.company_squares') is null or v_lis is null or v_ten is null or public.harbour_square(v_ten) is distinct from c_sq then
    raise exception '0592 refuses: the squares a company opens (0591), the hull rule (0215, 0585), Lisbon or Tenerife is not in this world';
  end if;

  -- ── 1. THE PRE-IMAGES, AND THE ANSWERS OF A COMPANY BEFORE AND AFTER ──
  create temp table pre_0592 (fn text primary key, def text) on commit drop;
  insert into pre_0592 select f, replace(pg_get_functiondef(f::regprocedure), E'\r', '') from unnest(c_cut) f;
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_cut) u(q)));
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_cut) u(q)));
  select md5(string_agg(c.key || ':' || c.value::text, ',' order by c.key)) into v_cfg from public.world_config c;

  for v_n in 1 .. 2 loop
    v_acc := '';
    begin
      update public.world_config set value = 'true'::jsonb where key = 'map_squares_on';
      v_a := public.new_house(c_a, 'Casa do Casco 0592', 'PRT');
      perform cmd.assume_identity(c_a);
      v_acc := md5(public.company_seas_shut(v_a)::text) || ','
            || (select md5(string_agg(u.id || ':' || u.harbours || ':' || u.use || ':' || u.reach, ',' order by u.id)) from public.squares_use(v_a) u) || ','
            || md5(world.my_squares()::text) || ','
            || (select md5(string_agg((world.square_offer(s.id) - 'hull')::text, ',' order by s.id))
                  from public.map_squares s where public.square_shut_for(v_a, s.id) and public.square_touches_open(v_a, s.id));
      raise exception using errcode = 'ZX592', message = 'ANSWERS_ROLLBACK_0592';
    exception when sqlstate 'ZX592' then
      null;
    end;
    if v_n = 1 then
      v_ans := v_acc;
      if (length(v_ans) - length(replace(v_ans, ',', ''))) <> 3 then
        raise exception '0592 self-assert FAIL: the answers before were not read: %', v_ans;
      end if;

      -- ── 2. THE RULE ──
      execute $f$
create function public.company_wave(p_player uuid)
returns numeric
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0592: THE BEST WAVE RESISTANCE A FLEET OF HERS HOLDS (public.fleet_wave, 0215: a fleet's own figure). Null with no fleet, or none
  -- with a hull. The one reading of it: public.company_seas_shut and public.square_hull_short ask this. Writes nothing.
  select max(public.fleet_wave(f.id)) from public.fleets f where f.player_id = p_player
$body$
      $f$;

      create temp table hunks_0592 (fn text, ord int, old text, new text) on commit drop;
      insert into hunks_0592 values
      ('public.company_seas_shut(uuid)', 1,
$h$public.company_seas_shut(p_player uuid)$h$,
$h$public.company_seas_shut(p_player uuid, p_wave numeric)$h$),
      ('public.company_seas_shut(uuid)', 2,
$h$select greatest((select max(public.fleet_wave(f.id)) from public.fleets f where f.player_id = p_player),$h$,
$h$select coalesce(p_wave /* 0592: a wave given is the one asked (public.square_hull_short: the ships she owns); none given: 0591's, held or sold */, greatest(public.company_wave(p_player),$h$),
      ('public.company_seas_shut(uuid)', 3,
$h$where public.hull_shut(p_player, c.code) is null))::numeric as wave$h$,
$h$where public.hull_shut(p_player, c.code) is null)))::numeric as wave$h$),
      ('public.squares_use(uuid)', 1,
$h$public.squares_use(p_player uuid)$h$,
$h$public.squares_use(p_player uuid, p_wave numeric)$h$),
      ('public.squares_use(uuid)', 2,
$h$select public.company_seas_shut(p_player) as shut,$h$,
$h$select public.company_seas_shut(p_player, p_wave) /* 0592: the wave to ask with; none given: the best she holds or is sold */ as shut,$h$),
      ('world.square_offer(text)', 1,
$h$    'use', u.use,
    'refusal', public.square_open_refusal(v_id, s.id));$h$,
$h$    'use', u.use)
    -- 0592: `hull`: null when a ship she OWNS could use the square, else {wave, needs_wave} (public.square_hull_short). Asked only when
    -- the sale is open to her or waits on her purse alone: any other refusal already says why she cannot have it.
    || (select jsonb_build_object('refusal', r.bad,
                                  'hull', case when r.bad is null or r.bad ->> 'code' = 'E_INSUFFICIENT_FUNDS' then public.square_hull_short(v_id, s.id) end)
          from (select public.square_open_refusal(v_id, s.id) as bad offset 0) r);$h$);

      -- each hunk once in 0591's body; the body made; it reverses to the pre-image. A moved body is made under its two-argument name.
      for x in select u.fn from unnest(c_cut) with ordinality u(fn, o) order by u.o loop   -- in order: the seas, then the judgement that asks them, then the offer
        v_pre := (select p.def from pre_0592 p where p.fn = x.fn);
        v_def := v_pre;
        for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0592 h where h.fn = x.fn order by h.ord loop
          if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
            raise exception '0592 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', v_n, x.fn,
              (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
          end if;
          v_def := replace(v_def, v_old, v_new);
        end loop;
        execute v_def;
        v_def := replace(pg_get_functiondef((case when x.fn = any (c_moved) then replace(x.fn, '(uuid)', '(uuid,numeric)') else x.fn end)::regprocedure), E'\r', '');
        for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0592 h where h.fn = x.fn order by h.ord desc loop
          if (length(v_def) - length(replace(v_def, v_new, ''))) / length(v_new) <> 1 then
            raise exception '0592 self-assert FAIL: hunk % of % is not in the new body once', v_n, x.fn;
          end if;
          v_def := replace(v_def, v_new, v_old);
        end loop;
        if v_def <> v_pre then
          raise exception '0592 self-assert FAIL: % does not reverse to its pre-image', x.fn;
        end if;
      end loop;

      -- the one-argument names ask the one body with no wave (their grants, owner and settings stand: CREATE OR REPLACE)
      execute $f$
create or replace function public.company_seas_shut(p_player uuid)
returns text[]
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0591, 0592: THE SEAS NO HULL OF HERS COULD ENTER, by the best wave she holds or is sold. The body is
  -- public.company_seas_shut(uuid, numeric) (0592): this asks it with no wave given. Nothing is compared here.
  select public.company_seas_shut(p_player, null::numeric)
$body$
      $f$;
      execute $f$
create or replace function public.squares_use(p_player uuid)
returns table (id text, harbours integer, use text, reach integer)
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0591, 0592: WHAT EACH SQUARE WOULD BE TO HER, WERE IT HERS, by the best wave she holds or is sold: what is sold. The body is
  -- public.squares_use(uuid, numeric) (0592): this asks it with no wave given. Nothing is compared here.
  select u.id, u.harbours, u.use, u.reach from public.squares_use(p_player, null::numeric) u
$body$
      $f$;
      execute $f$
create function public.square_hull_short(p_player uuid, p_id text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0592: WOULD A SHIP SHE OWNS HAVE THE USE OF THIS SQUARE, WERE IT HERS? Null: yes (or there is no company to ask for). Else
-- {wave, needs_wave}: the best wave resistance a fleet of hers holds (public.company_wave; 0 with no hull) and the least that would do.
-- THE JUDGEMENT IS THE SALE'S OWN (public.squares_use), asked with her own wave in place of the best she holds or is sold: a square
-- of ports a ship could sail to at once (reach above 0), or a step that leads to one. When her own wave says no it is asked again with
-- each sea's own ask above hers (public.sea_zones.wave_min: the only figures at which the hull rule's answer can change), lowest
-- first; the first that says yes is what she needs. No wave says yes: null (it is not her hull that is short; the sale's own refusal
-- says why). Nothing is compared with a sea here: public.sea_refusal alone does that, inside the judgement. Writes nothing.
declare
  v_own numeric;
  v_w   numeric;
begin
  if p_player is null or not exists (select 1 from public.players p where p.id = p_player and not p.is_npc and p.retired_at is null) then
    return null;
  end if;
  v_own := coalesce(public.company_wave(p_player), 0);
  if exists (select 1 from public.squares_use(p_player, v_own) u where u.id = p_id and (u.use = 'step' or (u.use = 'ports' and u.reach > 0))) then
    return null;
  end if;
  for v_w in select distinct z.wave_min::numeric from public.sea_zones z where z.wave_min > v_own order by 1 loop
    if exists (select 1 from public.squares_use(p_player, v_w) u where u.id = p_id and (u.use = 'step' or (u.use = 'ports' and u.reach > 0))) then
      return jsonb_build_object('wave', v_own, 'needs_wave', v_w);
    end if;
  end loop;
  return null;
end
$body$
      $f$;
      for x in select u.q from unnest(c_new) u(q) loop
        execute format('revoke all on function %s from public, anon, authenticated, service_role', x.q::regprocedure);
      end loop;
      comment on function public.company_wave(uuid) is
        '0592: the best wave resistance a fleet of hers holds (public.fleet_wave). A reading. Server only.';
      comment on function public.company_seas_shut(uuid, numeric) is
        '0591, 0592: the seas a hull of the wave given could not enter (public.sea_refusal); no wave given: the best she holds or is sold. A reading. Server only.';
      comment on function public.squares_use(uuid, numeric) is
        '0591, 0592: what each square would be to her, were it hers ({id, harbours, use, reach}), judged with the wave given; none given: the best she holds or is sold. A reading. Server only.';
      comment on function public.square_hull_short(uuid, text) is
        '0592: null when a ship she owns could use the square, else {wave, needs_wave}: her best wave and the least that would do, by public.squares_use. A reading. Server only.';
      comment on function world.square_offer(text) is
        '0591, 0592: what opening one square asks and brings for the caller''s company ({on, square, name, open, price, harbours, reach, use, refusal, hull}). hull: null, or {wave, needs_wave} when no ship she owns could use it yet. A reading. Authenticated.';
      v_n := 1;
    end if;
  end loop;

  -- ── 3. THE SELF-ASSERT: the catalog, the grants, the law, the knobs, the answers ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_cut || c_new) u(q)))) <> v_fn_before then
    raise exception '0592 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_cut) u(q)))) <> v_meta then
    raise exception '0592 self-assert FAIL: the grants, volatility, definer, search path or owner of a cut function moved';
  end if;
  if exists (select 1 from unnest(c_new) u(q), unnest(array['anon', 'authenticated', 'service_role']) r where has_function_privilege(r, u.q::regprocedure, 'execute'))
     or exists (select 1 from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_new) u(q)))
                 and (p.provolatile <> 's' or not p.prosecdef or p.proconfig is distinct from (select q.proconfig from pg_proc q where q.oid = 'public.squares_use(uuid)'::regprocedure)))
     or not has_function_privilege('authenticated', 'world.square_offer(text)', 'execute')
     or (select count(*) from public.client_executable_writers()) <> 0 then
    raise exception '0592 self-assert FAIL: a new body is reachable by a client role or service_role, is not a STABLE definer reading with the pinned search path, the offer is shut to authenticated, or the writers law is broken';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text, ',' order by c.key)) from public.world_config c) <> v_cfg then
    raise exception '0592 self-assert FAIL: a knob moved';
  end if;
  if v_acc is distinct from v_ans then
    raise exception '0592 self-assert FAIL: an answer moved (the seas shut, the squares'' use, her chart, or an offer less `hull`): % / %', v_ans, v_acc;
  end if;

  -- ── 4. THE PROBE (rolled back): one company at Lisbon, the squares lit ──
  begin
    -- the switches 0591's own probe lit, so the door's answer here does not turn on how the owner's switches stand
    update public.world_config set value = 'true'::jsonb where key in ('sea_conditions_bite', 'sea_courses_enabled', 'fleet_jobs_enabled', 'quiet_seas_enabled', 'hq_cities_enabled', 'map_squares_on');
    v_a := public.new_house(c_a, 'Casa do Casco 0592', 'PRT');
    v_npc := public.new_house(null, 'Mercador 0592', 'PRT', 'LIS', 'Mercante 0592', 'barca', 'Mercante 0592', 1000, true);
    select f.id into v_fa from public.fleets f where f.player_id = v_a;
    update public.ships s set crew = c.crew_required from public.ship_classes c where c.id = s.class_id and s.fleet_id = v_fa;
    perform cmd.assume_identity(c_a);
    v_own := public.company_wave(v_a);
    v_best := (select max(c.wave) from public.ship_classes c where public.hull_shut(v_a, c.code) is null);
    if public.current_player_id() is distinct from v_a or v_own is null or v_own <> public.fleet_wave(v_fa) or v_best is null or v_own + 3 > v_best
       or public.company_wave(v_npc) is null or public.company_wave(null) is not null then
      raise exception '0592 self-assert FAIL: this probe''s premise is gone: a new company''s best wave (%) is not three under the best hull she is sold (%)', v_own, v_best;
    end if;

    -- HER SHIPS ARE GOOD ENOUGH: every sea of the Canaries' square asks her own wave. Nothing is said; the square is for sale.
    update public.sea_zones z set wave_min = v_own
     where z.code in (select public.harbour_zone(p.id) from public.ports p where p.kind = 'HARBOUR' and public.harbour_square(p.id) = c_sq);
    v_r := world.square_offer(c_sq);
    v_s := world.square_offer(c_step);
    if not (v_r ? 'hull') or v_r -> 'hull' <> 'null'::jsonb or (v_r ->> 'reach')::int < 1 or v_r #>> '{refusal,code}' is distinct from 'E_INSUFFICIENT_FUNDS'
       or v_s -> 'hull' <> 'null'::jsonb or v_s ->> 'use' <> 'step'
       or public.square_hull_short(v_a, c_sq) is not null then
      raise exception '0592 self-assert FAIL: a company whose own ship can enter the Canaries'' sea is told her hull is short: % / %', v_r, v_s;
    end if;

    -- HER SHIPS ARE ONE SHORT: the sale stands (a hull sold to her would do), and the offer says her wave and the ask, the step's too
    update public.sea_zones z set wave_min = v_own + 1
     where z.code in (select public.harbour_zone(p.id) from public.ports p where p.kind = 'HARBOUR' and public.harbour_square(p.id) = c_sq);
    v_r := world.square_offer(c_sq);
    v_s := world.square_offer(c_step);
    if v_r -> 'hull' is distinct from jsonb_build_object('wave', v_own, 'needs_wave', v_own + 1)
       or (v_r ->> 'reach')::int < 1 or v_r ->> 'use' <> 'ports' or v_r #>> '{refusal,code}' is distinct from 'E_INSUFFICIENT_FUNDS'
       or v_s -> 'hull' is distinct from jsonb_build_object('wave', v_own, 'needs_wave', v_own + 1) or v_s ->> 'use' <> 'step'
       or not exists (select 1 from jsonb_array_elements(world.my_squares() -> 'squares') e where e ->> 'id' = c_sq and (e ->> 'for_sale')::boolean)
       or public.square_hull_short(v_npc, c_sq) is not null or public.square_hull_short(null, c_sq) is not null
       or public.square_hull_short(v_a, 'N30W015') is not null          -- Lisbon's square, open to her: use 'none', and no wave makes it a sale
       or world.square_offer('N30W015') -> 'hull' <> 'null'::jsonb
       or world.square_offer('S45E090') -> 'hull' <> 'null'::jsonb then  -- a far square: refused E_SQUARE_FAR, the hull is not asked
      raise exception '0592 self-assert FAIL: her best wave % against an ask of %: the offer of the Canaries'' square or of the step beside it does not say so, the sale is gone, or a merchant, nobody, an open or a far square is told of a hull: % / %',
        v_own, v_own + 1, v_r, v_s;
    end if;
    -- she pays all the same (the sale is not refused), and the door then refuses her hull at Tenerife: what the offer told her
    update public.players set ducats = 60000 where id = v_a;
    v_r := world.square_offer(c_sq);
    if v_r -> 'refusal' <> 'null'::jsonb or v_r -> 'hull' is distinct from jsonb_build_object('wave', v_own, 'needs_wave', v_own + 1) then
      raise exception '0592 self-assert FAIL: with the coin in her purse the offer does not stand open with the hull told: %', v_r;
    end if;
    v_r := cmd.open_square(c_sq);
    if (v_r ->> 'ok')::boolean is not true or public.square_shut_for(v_a, c_sq)
       or public.sea_gate(v_a, v_fa, v_ten, public.sea_course(v_lis, v_ten)) #>> '{figures,short_wave}' is distinct from 'true' then
      raise exception '0592 self-assert FAIL: the square was not sold to a company whose hull is short, or the door at Tenerife does not refuse her hull: % / %',
        v_r - 'squares', public.sea_gate(v_a, v_fa, v_ten, public.sea_course(v_lis, v_ten));
    end if;
    raise exception using errcode = 'ZX592', message = 'PROBE_ROLLBACK_0592';
  exception when sqlstate 'ZX592' then
    v_lived := true;
  end;
  if not v_lived then
    raise exception '0592 self-assert FAIL: the probe did not run to its end';
  end if;

  -- THE ASK NAMED IS THE LEAST THAT WOULD DO (rolled back): the seas ask three more than her best wave
  v_lived := false;
  begin
    update public.world_config set value = 'true'::jsonb where key in ('sea_conditions_bite', 'sea_courses_enabled', 'fleet_jobs_enabled', 'quiet_seas_enabled', 'hq_cities_enabled', 'map_squares_on');
    v_a := public.new_house(c_a, 'Casa do Casco 0592', 'PRT');
    perform cmd.assume_identity(c_a);
    update public.sea_zones z set wave_min = v_own + 3
     where z.code in (select public.harbour_zone(p.id) from public.ports p where p.kind = 'HARBOUR' and public.harbour_square(p.id) = c_sq);
    if world.square_offer(c_sq) -> 'hull' is distinct from jsonb_build_object('wave', v_own, 'needs_wave', v_own + 3) then
      raise exception '0592 self-assert FAIL: her best wave % against an ask of %: the offer reads %', v_own, v_own + 3, world.square_offer(c_sq);
    end if;
    raise exception using errcode = 'ZX592', message = 'PROBE_ROLLBACK_0592';
  exception when sqlstate 'ZX592' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.players p where p.company_name in ('Casa do Casco 0592', 'Mercador 0592')) then
    raise exception '0592 self-assert FAIL: the second probe did not run to its end, or a probe row stayed';
  end if;
  raise notice '0592 self-assert ok: HER OWN SHIPS ARE ASKED BEFORE SHE PAYS. A new company''s best wave %, the best hull she is sold %.', v_own, v_best;
end $m$;
