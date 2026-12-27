-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 298 - A SQUARE FOR SALE IS WORTH OPENING  (migration 0604; docs/dev-log/2026-12-27-worth-opening.md)
--
--   The squares lit, a new company of EVERY great power (each founded here; rolled back with proof.mjs's transaction). The rule before
--   0604 is kept beside the new one as a pg_temp copy of public.squares_use with the hunk reversed, so the two ladders are played in
--   one world.
--
-- @pass SQ_TRAP     for a new company of every country: the empty square beside the Canaries is not offered (the door refuses it before her purse, the map does not mark it), and every square that IS for sale holds ports a ship of hers could sail to
-- @pass SQ_LADDER   NO LADDER IS CUT: for every country, buying every square for sale until none is left opens the same harbours and the same squares of ports under the old rule and the new; only empty squares differ
-- @pass SQ_STEP     a needed step is still a step: with Madeira's square shut for the world (and no course cutting the corner) the same empty square is for sale, and once hers the Canaries' square is; the ladder there is not cut either
-- @pass SQ_KEPT     a square already bought stays hers: a company that holds the empty square keeps it open, and her next price is the second figure as before
-- @pass SQ_GOAL     the top bar's goal never stands on an empty square while a square of ports is for sale: by the client's own order (ports first, most harbours first), the first square for sale has ports, for every country
-- @pass SQ_NAMES    the three squares have three names, and the sea keeps its own
-- @pass SQ_COST     public.squares_use for a new company, timed
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

-- the squares for sale to a company by a rule (a squares_use): what the door would open but for her purse
create function pg_temp.sale_298(p_player uuid, p_old boolean) returns table (id text, use text, harbours int, reach int) language plpgsql as $f$
begin
  if p_old then
    return query select u.id, u.use, u.harbours, u.reach from pg_temp.squares_use_old(p_player, null) u
                  where public.square_shut_for(p_player, u.id) and public.square_touches_open(p_player, u.id) and (u.use = 'step' or (u.use = 'ports' and u.reach > 0));
  else
    return query select u.id, u.use, u.harbours, u.reach from public.squares_use(p_player, null) u
                  where public.square_shut_for(p_player, u.id) and public.square_touches_open(p_player, u.id) and (u.use = 'step' or (u.use = 'ports' and u.reach > 0));
  end if;
end $f$;

-- buy every square for sale until none is left (in a savepoint, undone): the squares bought, and the harbours then open to her
create function pg_temp.ladder_298(p_player uuid, p_old boolean) returns jsonb language plpgsql as $f$
declare
  v_all text[] := '{}';
  v_new text[];
  v_out jsonb;
begin
  begin
    for i in 1 .. 80 loop
      v_new := array(select s.id from pg_temp.sale_298(p_player, p_old) s order by s.id);
      exit when cardinality(v_new) = 0;
      insert into public.company_squares (player_id, square_id, price) select p_player, x, 1 from unnest(v_new) x;
      v_all := v_all || v_new;
    end loop;
    v_out := jsonb_build_object(
      'squares', to_jsonb(array(select x from unnest(v_all) x order by x)),
      'ports', to_jsonb(array(select x from unnest(v_all) x where exists (select 1 from public.ports p where p.kind = 'HARBOUR' and public.harbour_square(p.id) = x) order by x)),
      'harbours', (select count(*) from public.ports p where p.kind = 'HARBOUR' and not public.square_shut_for(p_player, public.harbour_square(p.id))));
    raise exception sqlstate 'PL298';
  exception when sqlstate 'PL298' then null;
  end;
  return v_out;
end $f$;

do $p$
declare
  c_empty constant text := 'N15W015';
  c_ports constant text := 'N15W030';
  c_way   constant text := 'N30W030';
  v_def   text;
  n       record;
  v_i     int := 0;
  v_pl    uuid;
  v_first uuid;
  v_old   jsonb;
  v_new   jsonb;
  v_sale  text;
  v_goal  record;
  v_tested int := 0;
  v_harb  int;
  v_sq    jsonb;
  v_r     jsonb;
  v_t     timestamptz;
  v_ms    numeric;
  v_p1    bigint;
  v_p2    bigint;
begin
  -- THE SCENE: the squares lit, the purses full (a founding is paid out of one), the rule before 0604 beside the new one
  update public.world_config set value = 'true'::jsonb where key = 'map_squares_on';
  update public.world_config set value = 'false'::jsonb where key = 'economy_closed';
  v_def := replace(pg_get_functiondef('public.squares_use(uuid,numeric)'::regprocedure), E'\r', '');
  v_def := regexp_replace(v_def, 'when coalesce\(n\.n, 0\) = 0 and s\.name <> ''Land'' and exists \(\s+select 1\s+from way w\s+cross join lateral.*?then ''step''',
                          'when coalesce(n.n, 0) = 0 and s.name <> ''Land'' and exists (select 1 from way w where w.step[1] = s.id) then ''step''');
  if position('from way w0' in v_def) > 0 or position('where w.step[1] = s.id) then ''step''' in v_def) = 0 then
    raise exception 'PROOF 298 FAIL: the rule before 0604 could not be rebuilt from the live body';
  end if;
  execute replace(v_def, 'FUNCTION public.squares_use(', 'FUNCTION pg_temp.squares_use_old(');

  for n in select nn.code from public.great_powers gp join public.nations nn on nn.id = gp.nation_id order by nn.code loop
    v_i := v_i + 1;
    v_pl := public.new_house(('00000000-0604-4000-8000-0000000002' || lpad(v_i::text, 2, '0'))::uuid, 'Casa Quadrada ' || n.code, n.code);
    v_first := coalesce(v_first, v_pl);
    update public.players p set ducats = 100000000 where p.id = v_pl;

    -- ── SQ_TRAP ──
    v_r := public.square_open_refusal(v_pl, c_empty);
    if (select u.use from public.squares_use(v_pl) u where u.id = c_empty) is distinct from 'none' or v_r ->> 'code' is distinct from 'E_SQUARE_NO_PORT'
       or exists (select 1 from pg_temp.sale_298(v_pl, false) s where s.id = c_empty)
       or not exists (select 1 from pg_temp.sale_298(v_pl, true) s where s.id = c_empty) then
      raise exception 'PROOF 298 FAIL: % : the empty square is still offered (or the old rule did not offer it: this proves nothing): %', n.code, v_r;
    end if;
    if exists (select 1 from pg_temp.sale_298(v_pl, false) s where s.use <> 'ports' or s.harbours < 1 or s.reach < 1)
       or not exists (select 1 from pg_temp.sale_298(v_pl, false) s where s.id = c_ports) then
      raise exception 'PROOF 298 FAIL: % : a square for sale holds no port she could sail to, or the Canaries'' square is not for sale: %', n.code,
        (select jsonb_agg(to_jsonb(s)) from pg_temp.sale_298(v_pl, false) s);
    end if;
    v_sale := (select string_agg(s.id || ' (' || s.harbours || ' ports)', ', ' order by s.id) from pg_temp.sale_298(v_pl, false) s);

    -- ── SQ_GOAL: the client's order (src/domain/squares `squareGoalOrder`): ports before steps, most harbours first, then by id ──
    select s.id, s.use, s.harbours into v_goal from pg_temp.sale_298(v_pl, false) s
     order by (case when s.use = 'ports' then 0 else 1 end), s.harbours desc, s.id limit 1;
    if v_goal.use is distinct from 'ports' or v_goal.harbours < 1 then
      raise exception 'PROOF 298 FAIL: % : the goal would stand on %', n.code, to_jsonb(v_goal);
    end if;

    -- ── SQ_LADDER ──
    v_old := pg_temp.ladder_298(v_pl, true);
    v_new := pg_temp.ladder_298(v_pl, false);
    if v_old -> 'harbours' is distinct from v_new -> 'harbours' or v_old -> 'ports' is distinct from v_new -> 'ports'
       or exists (select 1 from jsonb_array_elements_text(v_new -> 'squares') x where not (v_old -> 'squares') ? x.value)
       or exists (select 1 from jsonb_array_elements_text(v_old -> 'squares') x
                   where not (v_new -> 'squares') ? x.value
                     and exists (select 1 from public.ports p where p.kind = 'HARBOUR' and public.harbour_square(p.id) = x.value)) then
      raise exception 'PROOF 298 FAIL: % : the ladder is cut: before %, now %', n.code, v_old, v_new;
    end if;
    v_tested := v_tested + 1;
    v_harb := (v_new ->> 'harbours')::int;
  end loop;
  if v_tested < 5 then
    raise exception 'PROOF 298 FAIL: only % countries were played', v_tested;
  end if;
  raise notice 'PASS: SQ_TRAP — a new company of each of % countries: % is not offered (the door: E_SQUARE_NO_PORT, before her purse); for sale: %', v_tested, c_empty, v_sale;
  raise notice 'PASS: SQ_LADDER — % countries, every square for sale bought until none is left: % harbours open and % squares of ports, the same under the old rule and the new (the old bought % squares, the new %: only empty ones differ)',
    v_tested, v_harb, jsonb_array_length(v_new -> 'ports'), jsonb_array_length(v_old -> 'squares'), jsonb_array_length(v_new -> 'squares');
  raise notice 'PASS: SQ_GOAL — for every country the first square the goal asks is % (% ports)', v_goal.id, v_goal.harbours;

  -- ── SQ_KEPT: a company that bought the empty square before 0604 (the row cmd.open_square wrote) ──
  v_pl := v_first;
  v_p1 := public.square_price_for(v_pl);
  insert into public.company_squares (player_id, square_id, price) values (v_pl, c_empty, v_p1);
  v_p2 := public.square_price_for(v_pl);
  perform cmd.assume_identity((select p.auth_uid from public.players p where p.id = v_pl));
  v_sq := (select e from jsonb_array_elements(world.my_squares() -> 'squares') e where e ->> 'id' = c_empty);
  if public.square_shut_for(v_pl, c_empty) or (v_sq ->> 'open')::boolean is distinct from true or v_p2 <= v_p1
     or public.square_open_refusal(v_pl, c_empty) ->> 'code' is distinct from 'E_SQUARE_OPEN'
     or not exists (select 1 from pg_temp.sale_298(v_pl, false) s where s.id = c_ports) then
    raise exception 'PROOF 298 FAIL: a square already bought is not kept: shut %, the map %, prices % -> %', public.square_shut_for(v_pl, c_empty), v_sq, v_p1, v_p2;
  end if;
  raise notice 'PASS: SQ_KEPT — a company that holds % keeps it open on her map; her next square costs % (it was % before she bought it); the Canaries'' square is still for sale to her', c_empty, v_p2, v_p1;
  delete from public.company_squares where player_id = v_pl;

  -- ── SQ_STEP: Madeira's square shut for the world, and no course into the Canaries' square that cuts the corner past both (five
  --    of the stored courses do: Setubal to Tenerife is one): every way in then crosses the empty square or Madeira's ──
  update public.map_squares s set open = false where s.id = c_way;
  delete from public.sea_leg_squares l
   where public.harbour_square(l.to_port) = c_ports and not (c_empty = any (l.squares)) and not (c_way = any (l.squares));
  if (select u.reach from public.squares_use(v_pl) u where u.id = c_ports) <> 0 then
    raise exception 'PROOF 298 FAIL: with % shut the Canaries'' square is still in reach: the scene makes no needed step', c_way;
  end if;
  if (select u.use from public.squares_use(v_pl) u where u.id = c_empty) is distinct from 'step' or public.square_open_refusal(v_pl, c_empty) is not null
     or coalesce(public.square_open_refusal(v_pl, c_ports) ->> 'code', '') not in ('E_SQUARE_FAR', 'E_SQUARE_NO_PORT') then   -- not hers to open yet: it does not touch her map, and no way in
    raise exception 'PROOF 298 FAIL: a needed step is not offered: use %, the door %; the square behind it: %', (select u.use from public.squares_use(v_pl) u where u.id = c_empty), public.square_open_refusal(v_pl, c_empty), public.square_open_refusal(v_pl, c_ports);
  end if;
  v_old := pg_temp.ladder_298(v_pl, true);
  v_new := pg_temp.ladder_298(v_pl, false);
  if v_old -> 'harbours' is distinct from v_new -> 'harbours' or v_old -> 'ports' is distinct from v_new -> 'ports' or not (v_new -> 'squares') ? c_empty or not (v_new -> 'ports') ? c_ports then
    raise exception 'PROOF 298 FAIL: with % shut the ladder is cut: before %, now %', c_way, v_old, v_new;
  end if;
  insert into public.company_squares (player_id, square_id, price) values (v_pl, c_empty, 1);
  if public.square_open_refusal(v_pl, c_ports) is not null then
    raise exception 'PROOF 298 FAIL: with the step hers the square behind it is not for sale: %', public.square_open_refusal(v_pl, c_ports);
  end if;
  raise notice 'PASS: SQ_STEP — with % shut for the world: % is a step and for sale, the Canaries'' square is not until it is hers and is then; the ladder opens % harbours under both rules',
    c_way, c_empty, v_new ->> 'harbours';
  delete from public.company_squares where player_id = v_pl;
  update public.map_squares s set open = true where s.id = c_way;

  -- ── SQ_NAMES ──
  if (select count(distinct s.name) from public.map_squares s where s.id in (c_empty, c_ports, c_way)) <> 3
     or exists (select 1 from public.map_squares s where s.id in (c_empty, c_ports, c_way) and s.name = 'Macaronesia and the Canary Current')
     or (select z.name from public.sea_zones z where z.code = 'NOR-MAC') is distinct from 'Macaronesia and the Canary Current' then
    raise exception 'PROOF 298 FAIL: the names';
  end if;
  raise notice 'PASS: SQ_NAMES — %; the sea NOR-MAC is still "%"',
    (select string_agg(s.id || ' "' || s.name || '"', ', ' order by s.id) from public.map_squares s where s.id in (c_empty, c_ports, c_way)),
    (select z.name from public.sea_zones z where z.code = 'NOR-MAC');

  -- ── SQ_COST ──
  v_t := clock_timestamp();
  perform count(*) from public.squares_use(v_pl);
  v_ms := extract(epoch from clock_timestamp() - v_t) * 1000;
  v_t := clock_timestamp();
  perform count(*) from pg_temp.squares_use_old(v_pl, null);
  raise notice 'PASS: SQ_COST — public.squares_use for a new company: % ms (the rule before 0604: % ms)', round(v_ms, 1), round(extract(epoch from clock_timestamp() - v_t)::numeric * 1000, 1);
end
$p$;
