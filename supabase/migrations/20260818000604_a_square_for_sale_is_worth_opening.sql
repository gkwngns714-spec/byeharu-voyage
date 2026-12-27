-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (a square that gave nothing is no longer for sale; three squares get their own names)
-- 0604 - A SQUARE FOR SALE IS WORTH OPENING  (one rule re-cut by ONE hunk, public.squares_use; one small function new; three squares
--        renamed; no table, no knob, no switch, no cron job; no company's squares are touched and nothing is refunded)
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE PLAY-TEST, 2026-12-27 (finding 6; docs/dev-log/2026-12-27-no-dead-ends.md): two squares beside a newcomer's map were for sale
--   under one name, "Macaronesia and the Canary Current". One holds Tenerife, Las Palmas and Saint-Louis. The other, N15W015, said
--   "No ports here" and cost the same 50,000. READ ON A LOCAL WORLD for a new company: bought, N15W015 brings her nothing (the only
--   change is that the Gulf of Guinea's refusal turns from "does not touch your map" to "no ship of yours can sail to a port there"),
--   and it takes the first, cheapest figure of world_config square_prices: her next square then costs 200,000. A trap.
-- WHY IT WAS FOR SALE (0591, public.squares_use): an empty square is a 'step' when it is "the one other shut square on a way in" to a
--   square of ports. A course from Agadir to Las Palmas clips the corner of N15W015 on its way into the Canaries' square, so N15W015
--   was a step. But the Canaries' square needs no step: Funchal's courses run into it across no shut square (its `reach` is 3) and it
--   touches her map already. The rule never asked whether the step was NEEDED.
-- THE RULE NOW (one hunk in public.squares_use, read as before by the door, the offer and the map's mark):
--   an empty square S (no harbour, not all land) is a 'step' FOR HER only when some square of ports B behind it
--     (a) cannot be opened by her today for a reason that is not her purse: no ship of hers could sail to a port of B at once (B's
--         `reach` is 0: every way in crosses another shut square), or B does not touch her map; and
--     (b) could be once S is hers: a way into B crosses S and no other shut square, or none at all; and B touches her map or shares
--         a side with S (public.squares_beside, new: the side rule of public.square_touches_open, for two squares).
--   So a step is a square whose opening puts a square of ports on sale to her that was not, and nothing else is. A square that gives
--   her nothing is 'none': public.square_open_refusal refuses it (E_SQUARE_NO_PORT, before her purse: "... has no ports and leads to
--   none yet"), world.my_squares does not mark it for sale, and the client's goal line (which reads those marks alone) cannot stand on
--   it. ONE RULE, THREE READERS, as 0591 built it: nothing new reads it.
-- NO LADDER IS CUT (docs/dev-log/2026-12-27-worth-opening.md; proof 298 plays it): a new company of every country, buying every square
--   for sale until none is left, opens the same 107 harbours under the old rule and the new: the same seven squares of ports, less the
--   one empty square. No empty square is a needed step for a new company in today's world; the rule keeps them for the day one is
--   (proof 298 makes one: with Madeira's square shut and no course cutting the corner, the same N15W015 IS the way into the Canaries,
--   is for sale, and opens them).
-- WHAT THE EMPTY SQUARE WOULD STILL GIVE, AND IS NOT SOLD FOR (decided by default; the owner may reverse it by reversing the hunk): once
--   the Canaries' square is hers, 336 stored courses between harbours open to her cross N15W015 and no other shut square, so the door
--   refuses them direct and her boards go by a harbour between: Lisbon to Las Palmas is 741 miles by Tenerife against 692 direct,
--   about a minute. A minute off a trip is not worth the next figure of the price ladder (200,000 and up), and the square says "No
--   ports here": she could not know what she bought. It is not offered for that.
-- A SQUARE ALREADY BOUGHT STAYS HERS AND OPEN. public.company_squares is not written; public.square_shut_for reads it as before; a
--   company that paid for N15W015 keeps it and her price ladder stands where it stood. Who that is, on production: the count is read
--   before the deploy (scripts/ops/harness/worth-opening/before-0604.sql): on 2026-12-27 no company had opened any square for coin
--   (0 rows), so nobody holds the empty one. Nothing is refunded by this file.
-- THE NAMES (public.map_squares.name; 0570 named every square after its sea, and three squares of one sea lie beside a newcomer's map):
--   N30W030  "Macaronesia and the Canary Current" -> "Madeira and the Azores"      (Funchal, Angra, Ponta Delgada; open to the world)
--   N15W030  "Macaronesia and the Canary Current" -> "The Canaries and Senegal"    (Santa Cruz de Tenerife, Las Palmas, Saint-Louis)
--   N15W015  "Macaronesia and the Canary Current" -> "The Sahara coast"            (no harbour)
--   The SEA keeps its name (public.sea_zones NOR-MAC: a refusal of the sea still says "Macaronesia and the Canary Current asks title
--   2 ..."); only the three squares are told apart. An event already written keeps the name it was written with. The Korean names
--   are the client's (src/lib/i18n/names/realms.ts), in the same PR.
-- NOT CHANGED: a square of ports (its use, its reach, its sale), the price ladder, the door's other refusals and their order,
--   world.square_offer, world.my_squares, cmd.open_square, public.square_touches_open, any company's rows, the world's open squares.
-- ROWS: three public.map_squares rows updated, once. No row a minute. COST: public.squares_use reads its own `way` twice more for an
--   empty square on a way in (a few rows); measured in proof 298.
--   -- budget: none (no table, no job, no index, no cron schedule, no knob; one function of four lines new, one hunk, three names).
-- LOCKS: CREATE FUNCTION x1, CREATE OR REPLACE x1 by a hunk, UPDATE of three rows. TIME: under a second.
--   BUDGET: statement_timeout 45 s, lock_timeout 5 s; fails above 30 s.
-- ROLLBACK (forward, owner only): a new migration reversing the hunk (its OLD text is below verbatim: N15W015 is for sale again),
--   dropping public.squares_beside and putting the three names back. No data to restore.
-- SELF-ASSERT: the hunk once and reversing; no other function moved; the hunked body's grants, volatility, definer, search path and
--   owner unmoved; the new function server only; the three names. THE PROBE (rolled back; the squares lit, a probe company at Lisbon
--   with a full purse, founded out of a purse this file fills): the empty square beside the Canaries is 'none' to her, the door
--   refuses it before her purse and the map does not mark it; the Canaries' square is for sale as before and the door opens it.
--   Where the world has no such squares (a world older than this chart) the probe says so and judges nothing. Proof 298 plays the
--   rest: every country, the whole ladder under both rules, a square already bought, and a step that IS needed.
-- VERSION: 0604 (0603 is another builder's, a route's buys: this file touches none of its bodies and reads none of its rows).
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['public.squares_use(uuid,numeric)'];
  c_uid    constant uuid := '00000000-0604-4000-8000-000000000001';
  c_empty  constant text := 'N15W015';
  c_ports  constant text := 'N15W030';
  v_t0        timestamptz := clock_timestamp();
  v_h         record;
  x           record;
  v_def       text;
  v_pre       text;
  v_n         int;
  v_fn_before text;
  v_meta      text;
  v_note      text := '';
  v_me        uuid;
  v_u         record;
  v_r         jsonb;
  v_sq        jsonb;
begin
  perform set_config('statement_timeout', '45s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if to_regprocedure('public.squares_beside(text,text)') is not null then
    raise exception '0604 refuses: it has been applied once';
  end if;
  if to_regprocedure('public.squares_use(uuid,numeric)') is null or to_regprocedure('public.square_open_refusal(uuid,text)') is null
     or to_regprocedure('world.my_squares()') is null or to_regprocedure('public.square_touches_open(uuid,text)') is null
     or to_regclass('public.company_squares') is null then
    raise exception '0604 refuses: 0591 (a company opens the next square) or 0592 is not in this world';
  end if;

  -- ── 1. THE PRE-IMAGE ──
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));

  -- ── 2. THE SIDE RULE FOR TWO SQUARES ──
  execute $f$
create function public.squares_beside(p_a text, p_b text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0604: DO TWO SQUARES SHARE A SIDE (north, south, east or west; the longitude wraps; a corner is not a side): the side rule of
  -- public.square_touches_open (0591), asked of two squares. False for a square and itself, and for a square that is not on the chart.
  select exists (
    select 1
      from public.map_squares s
      join public.map_squares n
        on (n.lon_min = s.lon_min and n.lat_min in (s.lat_min - 15, s.lat_min + 15))
        or (n.lat_min = s.lat_min and n.lon_min in (case when s.lon_min = -180 then 165 else s.lon_min - 15 end,
                                                    case when s.lon_min = 165 then -180 else s.lon_min + 15 end))
     where s.id = p_a and n.id = p_b)
$body$
  $f$;
  revoke all on function public.squares_beside(text, text) from public, anon, authenticated;
  comment on function public.squares_beside(text, text) is
    '0604: do two map squares share a side (the side rule of public.square_touches_open, for two squares). Read by public.squares_use. Server only.';

  -- ── 3. THE HUNK (once in the live body, and reversing) ──
  create temp table hunks_0604 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0604 values
  ('public.squares_use(uuid,numeric)', 1,
$h$              when coalesce(n.n, 0) = 0 and s.name <> 'Land' and exists (select 1 from way w where w.step[1] = s.id) then 'step'$h$,
$h$              -- 0604: A STEP IS A SQUARE WHOSE OPENING PUTS A SQUARE OF PORTS ON SALE TO HER THAT WAS NOT. It was "the one other shut square on
              -- a way in", whether or not that way was needed: the corner of N15W015 lies on a course into the Canaries' square, which
              -- Funchal's courses reach across no shut square, so an empty square that gave nothing was sold for her cheapest price.
              -- Now, of the square of ports B that a way through this square S runs into:
              --   (a) B cannot be opened by her today for a reason that is not her purse: no way into it crosses no other shut square
              --       (its `reach` is 0), or it does not touch her map;
              --   (b) and could be once S is hers: this way crosses S alone (it is a row of `way` with S its one step), and B touches her
              --       map or shares a side with S (public.squares_beside).
              when coalesce(n.n, 0) = 0 and s.name <> 'Land' and exists (
                     select 1
                       from way w
                      cross join lateral (select exists (select 1 from way w0 where w0.sq = w.sq and cardinality(w0.step) = 0) as reached,
                                                 public.square_touches_open(p_player, w.sq) as touches offset 0) b
                      where w.step[1] = s.id
                        and not (b.reached and b.touches)
                        and (b.touches or public.squares_beside(w.sq, s.id))) then 'step'$h$);

  for v_h in select h.fn from hunks_0604 h group by h.fn order by h.fn loop
    v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
    v_pre := v_def;
    for x in select * from hunks_0604 h where h.fn = v_h.fn order by h.ord loop
      v_n := (length(v_def) - length(replace(v_def, x.old, ''))) / length(x.old);
      if v_n <> 1 then
        raise exception '0604 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', x.ord, x.fn, v_n;
      end if;
      v_def := replace(v_def, x.old, x.new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
    for x in select * from hunks_0604 h where h.fn = v_h.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, x.new, ''))) / length(x.new) <> 1 then
        raise exception '0604 self-assert FAIL: hunk % of % is not in the new body once', x.ord, x.fn;
      end if;
      v_def := replace(v_def, x.new, x.old);
    end loop;
    if v_def <> v_pre then
      raise exception '0604 self-assert FAIL: % does not reverse to its pre-image', v_h.fn;
    end if;
  end loop;

  -- ── 4. THE NAMES: the three squares of one sea that lie beside a newcomer's map (a world without them: nothing is written) ──
  update public.map_squares s
     set name = v.name
    from (values ('N30W030', 'Madeira and the Azores'), ('N15W030', 'The Canaries and Senegal'), ('N15W015', 'The Sahara coast')) v(id, name)
   where s.id = v.id and s.name = 'Macaronesia and the Canary Current';
  get diagnostics v_n = row_count;

  -- ── 5. SELF-ASSERT: the catalog, the names ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))
         and p.oid <> 'public.squares_beside(text,text)'::regprocedure) <> v_fn_before then
    raise exception '0604 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0604 self-assert FAIL: the grants, volatility, definer, search path or owner of the hunked body moved';
  end if;
  if has_function_privilege('authenticated', 'public.squares_beside(text,text)', 'execute') or has_function_privilege('anon', 'public.squares_beside(text,text)', 'execute')
     or not public.squares_beside('N15W015', 'N15W030') or not public.squares_beside('N15W030', 'N15W015') or public.squares_beside('N15W015', 'N15W015')
     or public.squares_beside('N15W015', 'N30W030') or public.squares_beside('N15W015', 'NOWHERE') is distinct from false then
    raise exception '0604 self-assert FAIL: public.squares_beside is reachable by a client, or does not tell a side from a corner';
  end if;
  if (select count(*) from public.map_squares s where s.name = 'Macaronesia and the Canary Current' and s.id in ('N30W030', 'N15W030', 'N15W015')) <> 0
     or (select count(distinct s.name) from public.map_squares s where s.id in ('N30W030', 'N15W030', 'N15W015')) <> 3 then
    raise exception '0604 self-assert FAIL: the three squares do not have three names';
  end if;
  v_note := format('%s squares renamed', v_n);

  -- ── 6. THE PROBE (rolled back): the squares lit, a probe company at Lisbon, founded out of a purse this file fills ──
  begin
    if (select count(*) from public.map_squares s where s.id in (c_empty, c_ports)) <> 2
       or exists (select 1 from public.ports p where p.kind = 'HARBOUR' and public.harbour_square(p.id) = c_empty)
       or (select s.open from public.map_squares s where s.id = c_ports) then
      v_note := v_note || '; the probe judged nothing: this world''s chart is not the one the file was written for';
      raise exception sqlstate 'BV604';
    end if;
    update public.world_config set value = 'true'::jsonb where key = 'map_squares_on';
    insert into public.port_treasury (port_id) select p.id from public.ports p where p.kind = 'HARBOUR' on conflict (port_id) do nothing;
    update public.port_treasury set ducats = greatest(ducats, 50000000);
    v_me := public.new_house(c_uid, 'Casa Prova 0604', 'PRT');
    update public.players p set ducats = 100000000 where p.id = v_me;
    perform cmd.assume_identity(c_uid);

    -- THE TRAP IS NOT SOLD: the empty square gives her nothing, the door refuses it before her purse, the map does not mark it
    select u.use, u.harbours, u.reach into v_u from public.squares_use(v_me) u where u.id = c_empty;
    v_r := public.square_open_refusal(v_me, c_empty);
    v_sq := (select e from jsonb_array_elements(world.my_squares() -> 'squares') e where e ->> 'id' = c_empty);
    if v_u.use is distinct from 'none' or v_r ->> 'code' is distinct from 'E_SQUARE_NO_PORT' or v_sq ? 'for_sale'
       or (world.square_offer(c_empty) -> 'refusal' ->> 'code') is distinct from 'E_SQUARE_NO_PORT' then
      raise exception '0604 self-assert FAIL: the empty square is still offered: use %, the door %, the map %', v_u.use, v_r, v_sq;
    end if;
    -- THE SQUARE OF PORTS IS AS IT WAS: for sale, and the door has nothing against it
    select u.use, u.harbours, u.reach into v_u from public.squares_use(v_me) u where u.id = c_ports;
    v_sq := (select e from jsonb_array_elements(world.my_squares() -> 'squares') e where e ->> 'id' = c_ports);
    if v_u.use is distinct from 'ports' or v_u.reach < 1 or (v_sq ->> 'for_sale')::boolean is distinct from true
       or public.square_open_refusal(v_me, c_ports) is not null then
      raise exception '0604 self-assert FAIL: the square of ports is not for sale as before: use %, reach %, the map %, the door %',
        v_u.use, v_u.reach, v_sq, public.square_open_refusal(v_me, c_ports);
    end if;
    v_note := v_note || format('; a new company: %s is not offered (the door: %s), %s is for sale (%s ports, %s in reach)',
                               c_empty, v_r ->> 'code', c_ports, v_u.harbours, v_u.reach);

    raise exception sqlstate 'BV604';
  exception when sqlstate 'BV604' then null;
  end;

  if clock_timestamp() - v_t0 > interval '30 seconds' then
    raise exception '0604 self-assert FAIL: the file took % (budget 30 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0604 self-assert ok: A SQUARE FOR SALE IS WORTH OPENING. 1 hunk once and reversing; grants and volatility unmoved; no other function moved; public.squares_beside new, server only. %; % ms.',
    v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
  drop table hunks_0604;
end $m$;
