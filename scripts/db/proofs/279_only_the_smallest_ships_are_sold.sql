-- ═══════════════════════════════════════════════════════════════════════════════
-- PROOF 279 - ONLY THE SMALLEST SHIPS ARE SOLD  (migration 0585; the owner, 2026-12-21: at launch only the lowest tier ships)
--
--   A new company of people at Lisbon with a full purse and the yard taking orders (as on production), one company that already keeps
--   a bigger hull and has one on order, and one merchant. Its own companies; rolled back by proof.mjs.
--
-- @pass HULL_ONE_RULE     every function that reaches the one ship insert is one this proof knows, and each door a person can press
--                         (cmd.do_build, public.hull_order_for, public.starter_fleet_card) and the yard's list ask public.hull_shut
-- @pass HULL_DOOR_SHUT    every hull of tier 2 to 5 a yard can build is refused to her E_HULL_NOT_YET by the order's door, with her
--                         purse to the coin and nothing on order; a Barca is not refused by the rule
-- @pass HULL_LIST         the yard's list at Lisbon, Seville and Amsterdam holds every tier 1 hull and no other
-- @pass HULL_KEPT         a company that keeps a tier 3 hull still keeps her and reads her, and her tier 2 order paid before launches
-- @pass HULL_MERCHANT     a merchant is never shut: the rule is null for her at every tier and the one ship insert takes a tier 5 hull
-- @pass HULL_KNOB         the knob at 2 sells tier 2 and still shuts tier 3; at 5 every hull is listed; back at 1 tier 2 is shut again
-- @pass HULL_GRANTS       the rule is for no client role and not service_role (production's default grant planted first)
-- ═══════════════════════════════════════════════════════════════════════════════
do $p$
declare
  c_a constant uuid := '00000000-0585-4000-8000-000000027901';
  c_b constant uuid := '00000000-0585-4000-8000-000000027902';
  v_a uuid; v_b uuid; v_m uuid; v_fb uuid; v_fm uuid; v_lis uuid; v_port uuid;
  v_purse bigint; v_r jsonb; v_low int; v_all int; v_n int := 0; v_code text; x record;
  v_known constant text[] := array['cmd.do_build', 'public.cargo_hull', 'public.cargo_ships_commission', 'public.hull_launch_for', 'public.navy_commission',
                                   'public.new_house', 'public.npc_found', 'public.npc_ladder_refit', 'public.pirate_commission',
                                   'public.pirate_commission_fleet', 'public.pirate_purse_step', 'public.starter_fleet_for'];
begin
  if to_regprocedure('public.hull_shut(uuid,text)') is null or public.wc('player_hull_tier_max') is distinct from '1'::jsonb then
    raise exception 'PROOF 279: 0585 is not in this world, or its knob is not 1';
  end if;
  select p.id into v_lis from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR';
  select count(*) filter (where c.tier = 1), count(*) into v_low, v_all from public.hull_recipes h join public.ship_classes c on c.code = h.class_code;

  -- ── HULL_ONE_RULE ──
  select string_agg(q.fn, ', ' order by q.fn) into v_code
    from (select n.nspname || '.' || p.proname as fn from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prosrc ~ 'commission_ship\s*\(' and p.proname <> 'commission_ship') q
   where q.fn <> all (v_known);
  if v_code is not null then
    raise exception 'PROOF 279 FAIL: a function this proof does not know reaches the one ship insert: %. If a person can press it, it asks public.hull_shut; then name it here.', v_code;
  end if;
  if exists (select 1 from unnest(array['cmd.do_build(uuid,jsonb)', 'public.hull_order_for(uuid,uuid,text,timestamp with time zone)',
                                        'public.starter_fleet_card(uuid,uuid)', 'world.building_yard(uuid)']) f
              where (select p.prosrc from pg_proc p where p.oid = f::regprocedure) !~ 'public\.hull_shut\(') then
    raise exception 'PROOF 279 FAIL: a door or the yard''s list no longer asks public.hull_shut';
  end if;
  raise notice 'PASS: HULL_ONE_RULE - % known callers of the one ship insert and no other; the three doors and the yard''s list ask the rule', cardinality(v_known);

  -- the companies: a new one, one that keeps a bigger hull and has one on order, and a merchant
  v_a := public.new_house(c_a, 'Casa Prova 279 A', 'PRT');
  v_b := public.new_house(c_b, 'Casa Prova 279 B', 'PRT');
  select f.id into v_fb from public.fleets f where f.player_id = v_b;
  v_m := public.new_house(null, 'Mercador Prova 279', 'PRT', 'LIS', 'Mercante 279', 'barca', 'Mercante 279', 1000, true);
  select f.id into v_fm from public.fleets f where f.player_id = v_m;
  update public.players set ducats = 90000000 where id in (v_a, v_b);
  update public.world_config set value = 'true'::jsonb where key = 'yard_order_enabled';   -- as on production

  -- ── HULL_DOOR_SHUT ──
  perform cmd.assume_identity(c_a);
  select p.ducats into v_purse from public.players p where p.id = v_a;
  for x in select c.code, c.tier from public.hull_recipes h join public.ship_classes c on c.code = h.class_code where c.tier > 1 order by c.code loop
    v_r := cmd.order_hull(v_lis, x.code);
    if v_r ->> 'error_code' is distinct from 'E_HULL_NOT_YET' then
      raise exception 'PROOF 279 FAIL: an order of % (tier %) is not refused E_HULL_NOT_YET: %', x.code, x.tier, v_r;
    end if;
    v_n := v_n + 1;
  end loop;
  if v_n <> v_all - v_low or v_n < 100 or (select p.ducats from public.players p where p.id = v_a) <> v_purse
     or exists (select 1 from public.hull_orders o where o.player_id = v_a) or (select count(*) from public.ships s where s.player_id = v_a) <> 1 then
    raise exception 'PROOF 279 FAIL: % refusals of % bigger hulls, or a refused order took coin or left an order', v_n, v_all - v_low;
  end if;
  v_r := cmd.order_hull(v_lis, 'barca');
  if v_r ->> 'error_code' is not distinct from 'E_HULL_NOT_YET' then
    raise exception 'PROOF 279 FAIL: a Barca is refused by the rule: %', v_r;
  end if;
  raise notice 'PASS: HULL_DOOR_SHUT - % hulls of tier 2 to 5 refused E_HULL_NOT_YET, purse % to the coin, nothing on order; the Barca answered %',
    v_n, v_purse, coalesce(v_r ->> 'error_code', 'ok');

  -- ── HULL_LIST ──
  for v_port in select p.id from public.ports p where p.code in ('LIS', 'SEV', 'AMS') and p.kind = 'HARBOUR' loop
    v_r := world.building_yard(v_port);
    if jsonb_array_length(v_r -> 'hulls') <> v_low or exists (select 1 from jsonb_array_elements(v_r -> 'hulls') e where (e ->> 'tier')::int <> 1) then
      raise exception 'PROOF 279 FAIL: a yard lists % hull(s), not the % of tier 1 alone', jsonb_array_length(v_r -> 'hulls'), v_low;
    end if;
  end loop;
  raise notice 'PASS: HULL_LIST - the yard lists the % tier 1 hull(s) of % and no other', v_low, v_all;

  -- ── HULL_KEPT ──
  update public.ships set class_id = (select c.id from public.ship_classes c where c.code = 'nau') where player_id = v_b;   -- she kept a Nau before the rule
  insert into public.hull_orders (player_id, port_id, class_code, labour, materials, fee, price, ordered_at, ready_at)
  values (v_b, v_lis, 'carabela', 1, 1, 1, 3, now() - interval '2 hours', now() - interval '1 hour');   -- and paid this one before it
  perform cmd.assume_identity(c_b);
  v_r := cmd.launch_hull(v_fb, 'Paga 279');
  if (v_r ->> 'ok')::boolean is not true
     or (select string_agg(c.code, ',' order by c.code) from public.ships s join public.ship_classes c on c.id = s.class_id where s.player_id = v_b) <> 'carabela,nau'
     or (select count(*) from jsonb_array_elements(world.fleets()) f, jsonb_array_elements(f -> 'ships') s where s ->> 'class_code' in ('nau', 'carabela')) <> 2 then
    raise exception 'PROOF 279 FAIL: a company does not keep and read her bigger hull, or her paid order did not launch: %', v_r;
  end if;
  raise notice 'PASS: HULL_KEPT - she keeps her Nau (tier 3) and reads her; her Carabela (tier 2) paid before launched';

  -- ── HULL_MERCHANT ──
  if exists (select 1 from public.ship_classes c where public.hull_shut(v_m, c.code) is not null) then
    raise exception 'PROOF 279 FAIL: the rule shuts a hull to a merchant';
  end if;
  select c.code into v_code from public.ship_classes c where c.tier = 5 order by c.code limit 1;
  perform public.commission_ship(v_m, v_fm, v_code, 'Capitania 279', false, false);
  raise notice 'PASS: HULL_MERCHANT - the rule is null for a merchant at every tier; she was commissioned a % (tier 5)', v_code;

  -- ── HULL_KNOB ──
  perform cmd.assume_identity(c_a);
  update public.world_config set value = '2'::jsonb where key = 'player_hull_tier_max';
  if exists (select 1 from public.ship_classes c where (public.hull_shut(v_a, c.code) is null) <> (c.tier <= 2))
     or cmd.order_hull(v_lis, 'nau') ->> 'error_code' is distinct from 'E_HULL_NOT_YET'
     or exists (select 1 from jsonb_array_elements(world.building_yard(v_lis) -> 'hulls') e where (e ->> 'tier')::int > 2)
     or not exists (select 1 from jsonb_array_elements(world.building_yard(v_lis) -> 'hulls') e where (e ->> 'tier')::int = 2) then
    raise exception 'PROOF 279 FAIL: the knob at 2 does not sell tier 2 and shut tier 3';
  end if;
  update public.world_config set value = '5'::jsonb where key = 'player_hull_tier_max';
  if jsonb_array_length(world.building_yard(v_lis) -> 'hulls') <> v_all or exists (select 1 from public.ship_classes c where public.hull_shut(v_a, c.code) is not null) then
    raise exception 'PROOF 279 FAIL: the knob at 5 does not list and sell every hull';
  end if;
  update public.world_config set value = '1'::jsonb where key = 'player_hull_tier_max';
  if cmd.order_hull(v_lis, 'carabela') ->> 'error_code' is distinct from 'E_HULL_NOT_YET' then
    raise exception 'PROOF 279 FAIL: back at 1, a tier 2 hull is not shut again';
  end if;
  raise notice 'PASS: HULL_KNOB - at 2 tier 2 is sold and tier 3 shut; at 5 all % hulls are listed; back at 1 tier 2 is shut', v_all;

  -- ── HULL_GRANTS ──
  grant execute on function public.hull_shut(uuid, text) to service_role;   -- production's default grant on a new public function
  revoke all on function public.hull_shut(uuid, text) from public, anon, authenticated, service_role;   -- the migration's own line
  if exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) r where has_function_privilege(r, 'public.hull_shut(uuid,text)', 'execute'))
     or (select count(*) from public.client_executable_writers()) <> 0 then
    raise exception 'PROOF 279 FAIL: the rule is executable by a client role or service_role, or the writers law is not zero';
  end if;
  raise notice 'PASS: HULL_GRANTS - the rule is for no client role and not service_role; the writers law reads zero';
end $p$;
