-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 271 - A SHIP IS WORTH WHAT SHE WOULD SELL FOR, AND A STORAGE COMES HOME AT ONE PRESS  (migration 0568; owner row 408:
--             "Ship worth = what she would sell for (half build price less wear)"; "Bring home from any city (one-press job fetching
--             Storage goods to HQ)")
--
--   Before 0568 world.cargo counted each hull at her class's build price, new or worn, and goods in a Storage away from home came home
--   only by hand. This proof plays the one sale price (public.ship_sale_value) against world.cargo's Worth, and the bring-home press
--   (cmd.bring_home, a standing job of kind `fetch`) dark, through every refusal, the choice of fleet, the loaded run and its end.
--
-- @pass WH_WORTH    a hull sells for half her class's build price times her hull (sound half, at half her hull a quarter, a wreck 0, never over half); world.cargo's ships, each fleet's ships_worth and Worth follow to the coin
-- @pass WH_DARK     dark, the door and the job door answer E_NOT_IN_USE and set nothing; a fetch job row stops E_NOT_IN_USE at its turn and sends no line
-- @pass WH_REFUSE   lit, each wrong press is refused by its own code and sets nothing: E_SAME_DEST, E_NONE_STORED, E_NO_SUCH_PORT, E_NO_SUCH_FLEET, E_SHED_FULL, E_NO_FLEET, E_FLEET_BUSY; a stranger cannot fetch her Storage
-- @pass WH_CHOOSE   with no fleet named the nearest free fleet goes (one lying at the Storage's city before one at home); a fleet with orders or a job is not free
-- @pass WH_TRIP     the press takes the dearest good whole and what fits of the next, no more than her hold beside the way's stores, sails home with a STORE each; `left` 1 -> 0; what did not fit stays in the Storage
-- @pass WH_DONE     home, her STOREs land the goods in her home Storage and the next turn clears the job; her other fleet was never touched
-- @pass WH_DOORS    anon cannot call the door, nobody the five server-only bodies; the door is a client entry point; the sale price and world.cargo are STABLE
-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $p$
declare
  c_a     constant uuid := '00000000-0568-4000-8000-0000000271a1';
  c_b     constant uuid := '00000000-0568-4000-8000-0000000271b1';
  v_a     uuid;
  v_b     uuid;
  v_fa    uuid;
  v_fb    uuid;
  v_fs    uuid;
  v_ship  uuid;
  v_home  uuid;
  v_hc    text;
  v_x     uuid;
  v_xc    text;
  v_y     uuid;
  v_g1    public.goods%rowtype;
  v_g2    public.goods%rowtype;
  v_build numeric;
  v_full  numeric;
  v_c     jsonb;
  v_r     jsonb;
  v_sum   bigint;
  v_free  numeric;
  v_n2    numeric;
  v_n     numeric;
  v_texts text;
  v_fa_v  bigint;
  v_home0 numeric;
begin
  v_a := public.new_house(c_a, 'Casa Lar 271', 'PRT');
  v_b := public.new_house(c_b, 'Casa Alheia 271', 'PRT');
  select f.id into v_fa from public.fleets f where f.player_id = v_a;
  select f.id into v_fs from public.fleets f where f.player_id = v_b;
  select s.id into v_ship from public.ships s where s.fleet_id = v_fa;
  update public.players p set ducats = 2000000 where p.id = v_a;
  v_home := public.home_port_of(v_a);
  v_hc := (select p.code from public.ports p where p.id = v_home and p.kind = 'HARBOUR');
  select k.to_port, k.code into v_x, v_xc from public.npc_known_legs(v_home) k join public.ports p on p.id = k.to_port
   where p.kind = 'HARBOUR' and public.storage_cap(k.to_port) > 0
     and public.fleet_job_course(v_fa, k.to_port, v_home) is not null and public.fleet_job_course(v_fa, v_home, k.to_port) is not null
   order by k.nm, k.code limit 1;
  select p.id into v_y from public.ports p where p.kind = 'HARBOUR' and p.id not in (v_home, v_x) order by p.code limit 1;
  select g.* into v_g1 from public.goods g where g.bulk > 0 order by g.bulk, g.code limit 1;
  select g.* into v_g2 from public.goods g where g.bulk > 0 and g.id <> v_g1.id order by g.bulk desc, g.code limit 1;
  if v_hc is null or v_x is null or v_y is null or v_g1.id is null or v_g2.id is null or public.storage_cap(v_home) <= 0 then
    raise exception 'WH_WORTH: the world holds no home with a warehouse, no near harbour with one, or no two goods for the proof';
  end if;

  -- ── WH_WORTH ──
  perform cmd.assume_identity(c_a);
  select k.build_cost, (select sb.durability from public.ship_base(v_ship) sb) into v_build, v_full
    from public.ships s join public.ship_classes k on k.id = s.class_id where s.id = v_ship;
  update public.ships set durability = v_full where id = v_ship;
  v_c := world.cargo();
  select sum(public.ship_sale_value(s.id)) into v_sum from public.ships s join public.fleets f on f.id = s.fleet_id where f.player_id = v_a;
  if public.ship_sale_value(v_ship) <> round(v_build * 0.5) or (v_c #>> '{worth,ships}')::bigint <> v_sum
     or (select sum((e->>'ships_worth')::bigint) from jsonb_array_elements(v_c->'fleets') e) <> v_sum
     or (v_c #>> '{worth,total}')::bigint <> (v_c #>> '{worth,coin}')::bigint + (v_c #>> '{worth,cargo}')::bigint
                                             + (v_c #>> '{worth,storage}')::bigint + (v_c #>> '{worth,ships}')::bigint then
    raise exception 'WH_WORTH: a sound hull of build % reads % ; cargo %', v_build, public.ship_sale_value(v_ship), v_c->'worth';
  end if;
  update public.ships set durability = v_full * 0.5 where id = v_ship;
  if public.ship_sale_value(v_ship) <> round(v_build * 0.25) or (world.cargo() #>> '{worth,ships}')::bigint <> round(v_build * 0.25) then
    raise exception 'WH_WORTH: at half her hull she reads %', public.ship_sale_value(v_ship);
  end if;
  update public.ships set durability = v_full * 0.8 where id = v_ship;
  if public.ship_sale_value(v_ship) <> round(v_build * 0.4) then
    raise exception 'WH_WORTH: at 80%% of her hull she reads % (expected %)', public.ship_sale_value(v_ship), round(v_build * 0.4);
  end if;
  update public.ships set durability = 0 where id = v_ship;
  if public.ship_sale_value(v_ship) <> 0 or (world.cargo() #>> '{worth,ships}')::bigint <> 0 then
    raise exception 'WH_WORTH: a wreck reads %', public.ship_sale_value(v_ship);
  end if;
  update public.ships set durability = v_full * 3 where id = v_ship;
  if public.ship_sale_value(v_ship) <> round(v_build * 0.5) or public.ship_sale_value(gen_random_uuid()) is not null then
    raise exception 'WH_WORTH: over her full hull she reads %, or no ship has a price', public.ship_sale_value(v_ship);
  end if;
  update public.ships set durability = v_full where id = v_ship;
  raise notice 'PASS: WH_WORTH — build %, sound %, half hull %, 80%% %, wreck 0', round(v_build), round(v_build * 0.5), round(v_build * 0.25), round(v_build * 0.4);

  -- her Storage at the near harbour: 5 of a dear good, and more of a cheap one than her hold takes
  v_free := public.fleet_free_hold(v_fa);
  v_n2 := least(floor(v_free / v_g2.bulk) + 3, floor((public.storage_cap(v_x) - 5 * v_g1.bulk) / v_g2.bulk));
  if v_free < 5 * v_g1.bulk + v_g2.bulk or v_n2 < 1 then
    raise exception 'WH_TRIP: her hold (% t) or the warehouse at % is too small for the proof', v_free, v_xc;
  end if;
  perform public.storage_put(v_a, v_x, v_g1.id, 5, 1000 * v_g1.bulk);
  perform public.storage_put(v_a, v_x, v_g2.id, v_n2, 1);
  update public.world_config set value = 'true'::jsonb where key = 'fleet_jobs_enabled';
  update public.world_config set value = 'false'::jsonb where key = 'bring_home_enabled';

  -- ── WH_DARK ──
  v_r := cmd.bring_home(v_x);
  if v_r->>'error_code' is distinct from 'E_NOT_IN_USE' or (v_r->>'ok')::boolean
     or cmd.set_fleet_job(v_fa, 'fetch', jsonb_build_object('from', v_xc))->>'error_code' is distinct from 'E_NOT_IN_USE'
     or exists (select 1 from public.fleet_jobs j where j.fleet_id = v_fa) then
    raise exception 'WH_DARK: dark, a press was taken: %', v_r;
  end if;
  insert into public.fleet_jobs (fleet_id, player_id, kind, params, since, seen_at)
  values (v_fa, v_a, 'fetch', jsonb_build_object('from', v_xc, 'to', v_hc, 'end', 'store', 'times', 1, 'left', 1), now(), now());
  call public.tick_fleet_jobs(false);
  if (select j.paused_reason from public.fleet_jobs j where j.fleet_id = v_fa) is distinct from 'E_NOT_IN_USE'
     or exists (select 1 from public.orders o where o.fleet_id = v_fa) then
    raise exception 'WH_DARK: dark, a fetch job did not stop E_NOT_IN_USE or sent lines';
  end if;
  delete from public.fleet_jobs where fleet_id = v_fa;
  raise notice 'PASS: WH_DARK — door, job door and job row all E_NOT_IN_USE';

  -- ── WH_REFUSE ──
  update public.world_config set value = 'true'::jsonb where key = 'bring_home_enabled';
  if cmd.bring_home(v_home)->>'error_code' is distinct from 'E_SAME_DEST'
     or cmd.bring_home(v_y)->>'error_code' is distinct from 'E_NONE_STORED'
     or cmd.bring_home(gen_random_uuid())->>'error_code' is distinct from 'E_NO_SUCH_PORT'
     or cmd.bring_home(v_x, v_fs)->>'error_code' is distinct from 'E_NO_SUCH_FLEET'
     or coalesce(cmd.bring_home(v_y)->>'error_message', '') = '' then
    raise exception 'WH_REFUSE: % / % / % / %', cmd.bring_home(v_home), cmd.bring_home(v_y), cmd.bring_home(gen_random_uuid()), cmd.bring_home(v_x, v_fs);
  end if;
  -- her home full: E_SHED_FULL
  v_home0 := floor((public.storage_cap(v_home) - public.storage_used(v_a, v_home)) / v_g1.bulk);
  perform public.storage_put(v_a, v_home, v_g1.id, v_home0, 1);
  v_r := cmd.bring_home(v_x);
  if v_r->>'error_code' is distinct from 'E_SHED_FULL' then
    raise exception 'WH_REFUSE: a full home was not refused E_SHED_FULL: %', v_r;
  end if;
  perform public.storage_take(v_a, v_home, v_g1.id, v_home0);
  -- her only fleet has orders waiting: none free; with a job, named: busy
  insert into public.fleet_jobs (fleet_id, player_id, kind, params, since, seen_at, paused_reason)
  values (v_fa, v_a, 'best', '{}'::jsonb, now(), now(), 'E_PROBE');
  if cmd.bring_home(v_x)->>'error_code' is distinct from 'E_NO_FLEET' or cmd.bring_home(v_x, v_fa)->>'error_code' is distinct from 'E_FLEET_BUSY'
     or (select j.kind from public.fleet_jobs j where j.fleet_id = v_fa) <> 'best' then
    raise exception 'WH_REFUSE: a fleet with a job was sent: % / %', cmd.bring_home(v_x), cmd.bring_home(v_x, v_fa);
  end if;
  delete from public.fleet_jobs where fleet_id = v_fa;
  perform cmd.assume_identity(c_b);
  v_r := cmd.bring_home(v_x);
  if v_r->>'error_code' is distinct from 'E_NONE_STORED' then
    raise exception 'WH_REFUSE: a stranger was not refused: %', v_r;
  end if;
  perform cmd.assume_identity(c_a);
  if exists (select 1 from public.fleet_jobs j where j.player_id in (v_a, v_b)) or exists (select 1 from public.orders o where o.fleet_id in (v_fa, v_fs)) then
    raise exception 'WH_REFUSE: a refusal set a job or an order';
  end if;
  raise notice 'PASS: WH_REFUSE — E_SAME_DEST, E_NONE_STORED, E_NO_SUCH_PORT, E_NO_SUCH_FLEET, E_SHED_FULL, E_NO_FLEET, E_FLEET_BUSY; a stranger E_NONE_STORED; nothing set';

  -- ── WH_CHOOSE: a second fleet of hers lying at the Storage's city; the one at home stays ──
  insert into public.fleets
  select (jsonb_populate_record(null::public.fleets, to_jsonb(f) || jsonb_build_object('id', gen_random_uuid(), 'name', 'Segunda 271', 'version', 1, 'port_id', v_x))).*
    from public.fleets f where f.id = v_fa;
  select f.id into v_fb from public.fleets f where f.player_id = v_a and f.name = 'Segunda 271';
  insert into public.ships
  select (jsonb_populate_record(null::public.ships, to_jsonb(s) || jsonb_build_object('id', gen_random_uuid(), 'name', 'Nau 271', 'fleet_id', v_fb,
            'cargo', '{}'::jsonb, 'cargo_basis', '{}'::jsonb))).*
    from public.ships s where s.fleet_id = v_fa limit 1;
  if public.bring_home_fleet(v_a, v_x, v_home) is distinct from v_fb then
    raise exception 'WH_CHOOSE: the fleet lying at % was not chosen: %', v_xc, public.bring_home_fleet(v_a, v_x, v_home);
  end if;
  insert into public.fleet_jobs (fleet_id, player_id, kind, params, since, seen_at, paused_reason)
  values (v_fb, v_a, 'best', '{}'::jsonb, now(), now(), 'E_PROBE');
  if public.bring_home_fleet(v_a, v_x, v_home) is distinct from v_fa then
    raise exception 'WH_CHOOSE: with the near fleet busy, her fleet at home was not chosen: %', public.bring_home_fleet(v_a, v_x, v_home);
  end if;
  delete from public.fleet_jobs where fleet_id = v_fb;
  raise notice 'PASS: WH_CHOOSE — the fleet at % before the one at %; a busy fleet is passed over', v_xc, v_hc;

  -- ── WH_TRIP: the press, no fleet named ──
  v_fa_v := (select f.version from public.fleets f where f.id = v_fa);
  v_free := public.fleet_free_hold(v_fb);
  v_r := cmd.bring_home(v_x);
  select string_agg(o.raw_text, ' / ' order by o.seq) into v_texts
    from public.orders o where o.fleet_id = v_fb and o.plan_id = (select j.last_plan from public.fleet_jobs j where j.fleet_id = v_fb);
  v_n := public.fleet_cargo_qty(v_fb, v_g2.code);
  if (v_r->>'ok')::boolean is not true or (v_r->>'fleet')::uuid <> v_fb or v_r->>'from' <> v_xc or v_r->>'to' <> v_hc or (v_r->>'started')::int <> 1
     or (select j.kind from public.fleet_jobs j where j.fleet_id = v_fb) is distinct from 'fetch'
     or (select j.params->>'left' from public.fleet_jobs j where j.fleet_id = v_fb) is distinct from '0'
     or v_texts is null or v_texts not like format('%%TAKE %s 5 / TAKE %s %s / SAIL %%', v_g1.code, v_g2.code, v_n)
     or v_texts not like format('%% / STORE %s ALL / STORE %s ALL', v_g1.code, v_g2.code)
     or public.fleet_cargo_qty(v_fb, v_g1.code) <> 5 or v_n < 1 or v_n >= v_n2
     or (select ps.qty from public.player_storage ps where ps.player_id = v_a and ps.port_id = v_x and ps.good_id = v_g2.id) <> v_n2 - v_n
     or exists (select 1 from public.ships s where s.fleet_id = v_fb and public.ship_cargo_tuns(s.id) + public.stores_in_hold(s.water_t + s.food_t) > public.ship_hold_capacity(s.id))
     or not exists (select 1 from public.voyages v where v.fleet_id = v_fb and v.status = 'SAILING') then
    raise exception 'WH_TRIP: the press did not load what fits and sail home: % (%; orders %)', v_r, v_texts,
      (select jsonb_agg(jsonb_build_object('t', o.raw_text, 's', o.status, 'e', o.error_code) order by o.seq) from public.orders o where o.fleet_id = v_fb);
  end if;
  raise notice 'PASS: WH_TRIP — %', v_texts;

  -- ── WH_DONE: she is put home, her STOREs played, and the next turn clears the job ──
  update public.orders set status = 'cancelled' where fleet_id = v_fb and status in ('pending', 'active');
  update public.voyages set status = 'ARRIVED' where fleet_id = v_fb and status = 'SAILING';
  update public.fleets set status = 'DOCKED', port_id = v_home, lat = null, lon = null where id = v_fb;
  update public.fleet_jobs set last_plan = null where fleet_id = v_fb;
  perform public.storage_put(v_a, v_home, v_g1.id, 5, 1000 * v_g1.bulk);
  perform public.storage_put(v_a, v_home, v_g2.id, v_n, 1);
  call public.tick_fleet_jobs(false);
  if exists (select 1 from public.fleet_jobs j where j.fleet_id = v_fb)
     or (select f.version from public.fleets f where f.id = v_fa) <> v_fa_v
     or exists (select 1 from public.orders o where o.fleet_id = v_fa)
     or (select ps.qty from public.player_storage ps where ps.player_id = v_a and ps.port_id = v_home and ps.good_id = v_g1.id) < 5 then
    raise exception 'WH_DONE: the job did not clear, or her other fleet was touched: %', (select to_jsonb(j) from public.fleet_jobs j where j.fleet_id = v_fb);
  end if;
  raise notice 'PASS: WH_DONE — the job cleared itself at home; her fleet at % untouched', v_hc;

  -- ── WH_DOORS ──
  if has_function_privilege('anon', 'cmd.bring_home(uuid,uuid)', 'execute') or not has_function_privilege('authenticated', 'cmd.bring_home(uuid,uuid)', 'execute')
     or exists (select 1 from unnest(array['public.ship_sale_value(uuid)', 'public.bring_home_on()', 'public.bring_home_param(uuid,uuid,jsonb)',
                                           'public.bring_home_plan(uuid)', 'public.bring_home_fleet(uuid,uuid,uuid)']) u(q)
                 where has_function_privilege('authenticated', u.q::regprocedure, 'execute') or has_function_privilege('anon', u.q::regprocedure, 'execute')
                    or has_function_privilege('service_role', u.q::regprocedure, 'execute'))
     or not exists (select 1 from public.client_rpc_entry_points() e where (e.schema_name, e.function_name) = ('cmd', 'bring_home') and e.fn is not null)
     or (select count(*) from pg_proc p where p.oid in ('world.cargo()'::regprocedure, 'public.ship_sale_value(uuid)'::regprocedure) and p.provolatile = 's') <> 2 then
    raise exception 'WH_DOORS: a grant, an entry point or a volatility is wrong';
  end if;
  raise notice 'PASS: WH_DOORS — door authenticated only, five bodies server only, entry point listed, reads STABLE';
end
$p$;
