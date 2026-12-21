-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none
-- 0585 - ONLY THE SMALLEST SHIPS ARE SOLD  (one rule, one knob, four hunks; no table, no door, no cron job)
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER, 2026-12-21 (the day before launch): at launch only the LOWEST TIER ships are available to players.
-- WHY: the client's launch list hides the yard, but the launch list hides the client's doors only (src/app/launchList.ts: "a part
--   whose verb is a server action can still be called directly"). On production yard_order_enabled is true, so a signed-in caller
--   could order any hull of the 157 for coin (cmd.order_hull), or build one (the build verb), whatever the client draws.
-- WHAT:
--   world_config.player_hull_tier_max   THE KNOB (the owner's), 1: the highest ship tier (ship_classes.tier, 1 to 5) sold to a company
--                                 of people. 1 = the 28 smallest hulls (the Barca's tier). To lift it later: raise the figure
--                                 (5 = every hull). Nothing else is needed; no client change.
--   public.hull_shut(player, class)     THE ONE RULE, a reading: null while this company may buy or build this hull, else the sentence
--                                 the doors say. A merchant, navy or pirate company (players.is_npc) is never shut. Server only.
--   cmd.do_build                  ASKS IT (one hunk): a hull above the tier is refused E_HULL_NOT_YET before anything is spent.
--   public.hull_order_for         ASKS IT (one hunk): the order is refused E_HULL_NOT_YET before the price is read or paid.
--   public.starter_fleet_card     ASKS IT (one hunk): a starter hull above the tier is not offered (`open` false, `why`
--                                 E_HULL_NOT_YET), so cmd.buy_starter_fleet refuses it. The Barca is tier 1: nothing changes today.
--   world.building_yard           LISTS BY IT (one hunk): `hulls` holds only the hulls the caller may buy, so the yard's screen lists
--                                 what the rule allows and keeps no list of its own.
-- NOT CHANGED: public.commission_ship (the one ship insert) and every function that founds or refits a merchant, a navy or a pirate:
--   their hulls are as they were. No ship row is touched: a hull a company keeps stays hers, whatever its tier. An order already paid
--   still launches (public.hull_launch_for). No other function, grant, table, knob or cron job.
-- LOAD: the rule is two primary-key reads and one knob read. The yard read asks it once a hull (157 rows) and, with the knob at 1,
--   skips the other gates for the 129 hulls it leaves out. No reader on any tick.
-- budget: no table, no cron job, no autovacuum or fillfactor setting; one world_config row.
-- LOCKS: CREATE FUNCTION x1, CREATE OR REPLACE x4 (by hunks), one INSERT into world_config; lock_timeout 5 s. TIME: under a second.
--   BUDGET: statement_timeout 60 s; fails above 45 s.
-- NO CLIENT WAITS ON THIS: the client asks no new function. The client's part is one word for the new code (E_HULL_NOT_YET).
-- ROLLBACK (forward): set player_hull_tier_max to 5 (every hull is sold again); or reverse the four hunks and drop the rule and the knob.
-- SELF-ASSERT: each hunk once and reversing; no other function moved (the one ship insert and every merchant, navy and pirate founder
--   among them); the grants, volatility, definer and owner of the four cut bodies unmoved; the rule STABLE and for no client and not
--   service_role; the writers law zero; no other knob moved; no ship row moved. THE PROBE (rolled back), a new house at Lisbon and one
--   merchant: the rule is null for a tier 1 hull, a sentence for every higher tier, null for a merchant at the top tier; the yard read
--   lists every tier 1 hull and no other; an order and a build of a tier 2 hull are refused E_HULL_NOT_YET and take nothing; a Barca
--   is not refused by it; a starter hull above the tier is not offered and its door refuses; the one ship insert still takes a top
--   tier hull for a merchant; with the knob at 5 the yard lists every hull and the rule is null.
-- VERSION: 0585 (0584 is the head; this file leans on 0072, 0096, 0465 and 0556).
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['cmd.do_build(uuid,jsonb)', 'public.hull_order_for(uuid,uuid,text,timestamp with time zone)',
                                    'public.starter_fleet_card(uuid,uuid)', 'world.building_yard(uuid)'];
  c_rule   constant text := 'public.hull_shut(uuid,text)';
  c_knob   constant text := 'player_hull_tier_max';
  c_a      constant uuid := '00000000-0585-4000-8000-0000000000a1';
  v_t0         timestamptz := clock_timestamp();
  x            record;
  v_def        text;
  v_pre        text;
  v_old        text;
  v_new        text;
  v_n          int;
  v_fn_before  text;
  v_meta       text;
  v_cfg_before text;
  v_ships      text;
  v_lived      boolean := false;
  v_a          uuid;
  v_fa         uuid;
  v_npc        uuid;
  v_nf         uuid;
  v_lis        uuid;
  v_two        text;
  v_top        text;
  v_purse      bigint;
  v_r          jsonb;
  v_err        text;
  v_low        int;
  v_all        int;
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if exists (select 1 from unnest(c_hunked || array['public.commission_ship(uuid,uuid,text,text,boolean,boolean,uuid)',
                                                    'public.hull_launch_for(uuid,uuid,text,timestamp with time zone)',
                                                    'cmd.order_hull(uuid,text)', 'cmd.buy_starter_fleet(uuid)', 'cmd.refuse(text,text,jsonb)',
                                                    'public.client_executable_writers()', 'public.wc_int(text)', 'cmd.assume_identity(uuid)',
                                                    'public.current_player_id()']) f
              where to_regprocedure(f) is null) then
    raise exception '0585 refuses: the yard (0072, 0465), the starter fleet (0556), the one ship insert (0096) or the writers law is not in this world';
  end if;
  if to_regprocedure(c_rule) is not null or exists (select 1 from public.world_config c where c.key = c_knob) then
    raise exception '0585 refuses: its rule or its knob is already here';
  end if;
  if (select min(c.tier) from public.ship_classes c) is distinct from 1 or (select max(c.tier) from public.ship_classes c) is distinct from 5
     or exists (select 1 from public.ship_classes c where c.tier is null) then
    raise exception '0585 refuses: the hulls are not in tiers 1 to 5 in this world (% to %)',
      (select min(c.tier) from public.ship_classes c), (select max(c.tier) from public.ship_classes c);
  end if;
  if (select c.tier from public.ship_classes c where c.code = 'barca') is distinct from 1
     or (select c.tier from public.ship_classes c where c.code = public.wc('starter_fleet_class') #>> '{}') is distinct from 1 then
    raise exception '0585 refuses: the founding Barca or the starter fleet''s hull is not of tier 1: a new company could not be founded or grow';
  end if;

  -- ── 1. THE PRE-IMAGES ──
  create temp table pre_0585 (fn text primary key, def text) on commit drop;
  insert into pre_0585 select f, replace(pg_get_functiondef(f::regprocedure), E'\r', '') from unnest(c_hunked) f;
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
    into v_cfg_before from public.world_config c;
  select md5(coalesce(string_agg(s.id::text || ':' || s.player_id::text || ':' || s.class_id::text, ',' order by s.id), ''))
    into v_ships from public.ships s;

  -- ── 2. THE KNOB ──
  insert into public.world_config (key, value, description) values
    (c_knob, '1'::jsonb,
     '0585: THE KNOB (the owner''s). The highest ship tier (ship_classes.tier, 1 to 5) sold to a company of people: a hull above it is not ordered (cmd.order_hull), not built (the build verb), not offered as the starter fleet, and not listed by world.building_yard. public.hull_shut is the one reading. 1 (launch, 2026-12-22): only the 28 smallest hulls. To lift it, raise the figure; 5 = every hull. Merchant, navy and pirate companies are not bound by it, and a ship a company already keeps is never touched.');

  -- ── 3. THE RULE ──
  execute $f$
create function public.hull_shut(p_player uuid, p_class text)
returns text
language plpgsql stable security definer
set search_path = public, pg_temp
as $body$
-- 0585: THE ONE RULE OF WHICH HULLS A COMPANY IS SOLD. Null: this company may buy or build this hull. Else the sentence the doors say
-- (code E_HULL_NOT_YET). A hull of a tier above world_config.player_hull_tier_max is shut to a company of people; a merchant, navy
-- or pirate company (players.is_npc) is never shut; a class no one knows is not this rule's to refuse (the doors say E_NO_SUCH_CLASS
-- or E_NOT_BUILDABLE). A caller with no company is held to the rule. cmd.do_build, public.hull_order_for and
-- public.starter_fleet_card refuse by it and world.building_yard lists by it. Writes nothing. Server only.
declare
  v_max  int := public.wc_int('player_hull_tier_max');
  v_tier int;
  v_name text;
begin
  if v_max is null then
    raise exception 'hull_shut: player_hull_tier_max is not set';
  end if;
  select c.tier, c.name into v_tier, v_name from public.ship_classes c where c.code = p_class;
  if v_tier is null or v_tier <= v_max then
    return null;
  end if;
  if (select p.is_npc from public.players p where p.id = p_player) then
    return null;
  end if;
  return format('The %s is not sold yet.', v_name);
end
$body$
  $f$;
  execute format('revoke all on function %s from public, anon, authenticated, service_role', c_rule::regprocedure);
  comment on function public.hull_shut(uuid, text) is
    '0585: the one rule of which hulls a company is sold: null, or the sentence of E_HULL_NOT_YET (a tier above world_config.player_hull_tier_max, for a company of people). A reading. Server only.';

  -- ── 4. THE HUNKS ──
  create temp table hunks_0585 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0585 values
  ('cmd.do_build(uuid,jsonb)', 1,
$h$  if public.hull_unmade(c.code) is not null then
    perform cmd.refuse('E_NOT_BUILDABLE', public.hull_unmade(c.code));
  end if;$h$,
$h$  -- 0585: a hull above the tier sold to a company of people is not laid down (public.hull_shut, the one rule)
  if public.hull_shut(f.player_id, c.code) is not null then
    perform cmd.refuse('E_HULL_NOT_YET', public.hull_shut(f.player_id, c.code));
  end if;
  if public.hull_unmade(c.code) is not null then
    perform cmd.refuse('E_NOT_BUILDABLE', public.hull_unmade(c.code));
  end if;$h$),
  ('public.hull_order_for(uuid,uuid,text,timestamp with time zone)', 1,
$h$  if public.hull_unmade(c.code) is not null then
    perform cmd.refuse('E_NOT_BUILDABLE', public.hull_unmade(c.code), null);
  end if;$h$,
$h$  -- 0585: a hull above the tier sold to a company of people is not ordered (public.hull_shut, the one rule)
  if public.hull_shut(p_player, c.code) is not null then
    perform cmd.refuse('E_HULL_NOT_YET', public.hull_shut(p_player, c.code), null);
  end if;
  if public.hull_unmade(c.code) is not null then
    perform cmd.refuse('E_NOT_BUILDABLE', public.hull_unmade(c.code), null);
  end if;$h$),
  ('public.starter_fleet_card(uuid,uuid)', 1,
$h$    when v_npc is null or v_npc then 'E_NO_HOUSE'
$h$,
$h$    when v_npc is null or v_npc then 'E_NO_HOUSE'
    when public.hull_shut(p_player, c.code) is not null then 'E_HULL_NOT_YET'   -- 0585: a starter hull above the tier sold is not offered
$h$),
  ('world.building_yard(uuid)', 1,
$h$public.hull_unmade(c.code) as unmade) yw)) || public.hull_order_card(v_player, p_port);$h$,
$h$public.hull_unmade(c.code) as unmade) yw
     where public.hull_shut(v_player, c.code) is null)) || public.hull_order_card(v_player, p_port);   -- 0585: only the hulls she is sold$h$);

  for x in select distinct h.fn from hunks_0585 h loop
    v_pre := (select p.def from pre_0585 p where p.fn = x.fn);
    v_def := v_pre;
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0585 h where h.fn = x.fn order by h.ord loop
      if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
        raise exception '0585 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', v_n, x.fn,
          (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
      end if;
      v_def := replace(v_def, v_old, v_new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(x.fn::regprocedure), E'\r', '');
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0585 h where h.fn = x.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, v_new, ''))) / length(v_new) <> 1 then
        raise exception '0585 self-assert FAIL: hunk % of % is not in the new body once', v_n, x.fn;
      end if;
      v_def := replace(v_def, v_new, v_old);
    end loop;
    if v_def <> v_pre then
      raise exception '0585 self-assert FAIL: % does not reverse to its pre-image', x.fn;
    end if;
  end loop;

  -- ── 5. THE PROBE (rolled back): a new house at Lisbon and one merchant ──
  begin
    select p.id into v_lis from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR';
    select c.code into v_two from public.ship_classes c join public.hull_recipes h on h.class_code = c.code where c.tier = 2 order by c.code limit 1;
    select c.code into v_top from public.ship_classes c where c.tier = 5 order by c.code limit 1;
    select count(*) filter (where c.tier = 1), count(*) into v_low, v_all
      from public.hull_recipes h join public.ship_classes c on c.code = h.class_code;
    v_a := public.new_house(c_a, 'Casa Pequena 0585', 'PRT');
    select f.id into v_fa from public.fleets f where f.player_id = v_a;
    v_npc := public.new_house(null, 'Mercador 0585', 'PRT', 'LIS', 'Mercante 0585', 'barca', 'Mercante 0585', 1000, true);
    select f.id into v_nf from public.fleets f where f.player_id = v_npc;
    perform cmd.assume_identity(c_a);
    if public.current_player_id() is distinct from v_a or v_fa is null or v_lis is null or v_two is null or v_top is null or v_low < 1 or v_all <= v_low then
      raise exception '0585 self-assert FAIL: the probe company was not founded at Lisbon, or the world keeps no tier 1, tier 2 and tier 5 hull to judge by';
    end if;
    update public.players set ducats = 50000000 where id = v_a;
    update public.world_config set value = 'true'::jsonb where key in ('yard_order_enabled', 'starter_fleet_enabled');

    -- THE RULE: null for every tier 1 hull, a sentence for every higher one; a merchant is never shut; no company is held to it
    if exists (select 1 from public.ship_classes c where (public.hull_shut(v_a, c.code) is null) <> (c.tier = 1))
       or exists (select 1 from public.ship_classes c where (public.hull_shut(null, c.code) is null) <> (c.tier = 1))
       or exists (select 1 from public.ship_classes c where public.hull_shut(v_npc, c.code) is not null)
       or public.hull_shut(v_a, 'no-such-hull-0585') is not null
       or public.hull_shut(v_a, v_two) is distinct from format('The %s is not sold yet.', (select c.name from public.ship_classes c where c.code = v_two)) then
      raise exception '0585 self-assert FAIL: the rule does not read tier 1 open and the rest shut for a company of people, or shuts a merchant';
    end if;

    -- THE YARD'S LIST: every tier 1 hull and no other
    v_r := world.building_yard(v_lis);
    if jsonb_array_length(v_r -> 'hulls') <> v_low
       or exists (select 1 from jsonb_array_elements(v_r -> 'hulls') e where (e ->> 'tier')::int <> 1)
       or not exists (select 1 from jsonb_array_elements(v_r -> 'hulls') e where e ->> 'class' = 'barca') then
      raise exception '0585 self-assert FAIL: the yard lists % hull(s), not the % of tier 1 alone', jsonb_array_length(v_r -> 'hulls'), v_low;
    end if;

    -- AN ORDER of a tier 2 hull: refused by the rule, nothing taken, nothing on order
    select p.ducats into v_purse from public.players p where p.id = v_a;
    v_r := cmd.order_hull(v_lis, v_two);
    if v_r ->> 'error_code' is distinct from 'E_HULL_NOT_YET' or (select p.ducats from public.players p where p.id = v_a) <> v_purse
       or exists (select 1 from public.hull_orders o where o.player_id = v_a) then
      raise exception '0585 self-assert FAIL: an order of a tier 2 hull (%) is not refused E_HULL_NOT_YET, or it took something: %', v_two, v_r;
    end if;
    -- A BUILD of a tier 2 hull: refused by the rule, nothing taken, no ship
    v_err := null;
    begin
      perform cmd.do_build(v_fa, jsonb_build_object('class', v_two, 'name', 'Grande 0585'));
    exception when others then
      v_err := sqlerrm;
    end;
    if v_err is null or v_err not like 'E_HULL_NOT_YET%' or (select p.ducats from public.players p where p.id = v_a) <> v_purse
       or (select count(*) from public.ships s where s.player_id = v_a) <> 1 then
      raise exception '0585 self-assert FAIL: a build of a tier 2 hull (%) is not refused E_HULL_NOT_YET: %', v_two, v_err;
    end if;
    -- A BARCA is not refused by the rule (the yard's other gates are theirs to say)
    v_err := null;
    begin
      perform cmd.do_build(v_fa, jsonb_build_object('class', 'barca', 'name', 'Pequena 0585'));
    exception when others then
      v_err := sqlerrm;
    end;
    v_r := cmd.order_hull(v_lis, 'barca');
    if coalesce(v_err, '') like 'E_HULL_NOT_YET%' or v_r ->> 'error_code' is not distinct from 'E_HULL_NOT_YET' then
      raise exception '0585 self-assert FAIL: a Barca is refused by the rule: % / %', v_err, v_r;
    end if;

    -- THE STARTER FLEET: the Barca is offered; a starter hull above the tier is not, and its door refuses and forms no fleet
    v_r := public.starter_fleet_card(v_a, v_lis);
    if (v_r ->> 'open')::boolean is not true or v_r ->> 'class' <> 'barca' then
      raise exception '0585 self-assert FAIL: the Barca starter fleet is not offered to a new company at Lisbon: %', v_r;
    end if;
    update public.world_config set value = to_jsonb(v_two) where key = 'starter_fleet_class';
    v_r := public.starter_fleet_card(v_a, v_lis);
    if (v_r ->> 'open')::boolean is not false or v_r ->> 'why' is distinct from 'E_HULL_NOT_YET' then
      raise exception '0585 self-assert FAIL: a starter hull of tier 2 is still offered: %', v_r;
    end if;
    v_r := cmd.buy_starter_fleet(v_lis);
    if v_r ->> 'error_code' is distinct from 'E_HULL_NOT_YET' or (select count(*) from public.fleets f where f.player_id = v_a) <> 1 then
      raise exception '0585 self-assert FAIL: the starter fleet''s door sold a tier 2 hull, or did not refuse by the rule: %', v_r;
    end if;

    -- A MERCHANT is as she was: the one ship insert takes a top tier hull for her
    perform public.commission_ship(v_npc, v_nf, v_top, 'Capitania 0585', false, false);
    if not exists (select 1 from public.ships s join public.ship_classes c on c.id = s.class_id where s.player_id = v_npc and c.code = v_top) then
      raise exception '0585 self-assert FAIL: a merchant was not commissioned a tier 5 hull';
    end if;

    -- THE KNOB LIFTED (5): the rule is null for every hull, the yard lists every hull, the order is not refused by the rule
    update public.world_config set value = '5'::jsonb where key = c_knob;
    v_r := cmd.order_hull(v_lis, v_two);
    if exists (select 1 from public.ship_classes c where public.hull_shut(v_a, c.code) is not null)
       or jsonb_array_length(world.building_yard(v_lis) -> 'hulls') <> v_all
       or v_r ->> 'error_code' is not distinct from 'E_HULL_NOT_YET' then
      raise exception '0585 self-assert FAIL: with the knob at 5 a hull is still shut, or the yard does not list all % hulls: %', v_all, v_r;
    end if;
    raise exception using errcode = 'ZX585', message = 'PROBE_ROLLBACK_0585';
  exception when sqlstate 'ZX585' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.players p where p.company_name in ('Casa Pequena 0585', 'Mercador 0585'))
     or public.current_player_id() is not null or public.wc(c_knob) is distinct from '1'::jsonb then
    raise exception '0585 self-assert FAIL: the probe did not run to its end, or left something behind';
  end if;

  -- ── 6. THE SELF-ASSERT: the catalog, the grants, the law, the knobs, the ships ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))
         and p.oid <> c_rule::regprocedure) <> v_fn_before then
    raise exception '0585 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0585 self-assert FAIL: the grants, volatility, definer, search path or owner of a cut body moved';
  end if;
  if exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) r where has_function_privilege(r, c_rule, 'execute'))
     or (select p.provolatile from pg_proc p where p.oid = c_rule::regprocedure) <> 's'
     or not (select p.prosecdef from pg_proc p where p.oid = c_rule::regprocedure) then
    raise exception '0585 self-assert FAIL: the rule is executable by a client role or service_role, or is not a STABLE definer';
  end if;
  if (select count(*) from public.client_executable_writers()) <> 0 then
    raise exception '0585 self-assert FAIL: a client role can execute a writer that is not a declared entry point';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c where c.key <> c_knob) <> v_cfg_before
     or public.wc_int(c_knob) is distinct from 1 then
    raise exception '0585 self-assert FAIL: another knob moved, or the new knob is not 1';
  end if;
  if (select md5(coalesce(string_agg(s.id::text || ':' || s.player_id::text || ':' || s.class_id::text, ',' order by s.id), '')) from public.ships s) <> v_ships then
    raise exception '0585 self-assert FAIL: a ship row moved';
  end if;

  if clock_timestamp() - v_t0 > interval '45 seconds' then
    raise exception '0585 self-assert FAIL: the file took % (budget 45 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0585 self-assert ok: ONLY THE SMALLEST SHIPS ARE SOLD. One knob (player_hull_tier_max = 1) and one rule (public.hull_shut, server only); four hunks once and reversing (cmd.do_build, public.hull_order_for, public.starter_fleet_card, world.building_yard); the yard lists the % tier 1 hull(s) of % and no other; an order and a build of a tier 2 hull refused E_HULL_NOT_YET with nothing taken; a Barca not refused by it; a starter hull above the tier not offered; a merchant commissioned a tier 5 hull as before; with the knob at 5 every hull is sold; no ship row and no other function or knob moved. % ms.',
    v_low, v_all, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
  drop table hunks_0585;
  drop table pre_0585;
end $m$;
