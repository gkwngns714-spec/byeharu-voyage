-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 270 - WHAT NEEDS HER IS READ ONCE  (migration 0567; owner row 406, the convenience plan, Leg 5 "Needs you": badges on the
--             tabs and the While away card stand on ONE server read)
--
--   Before 0567 what waits for her was spread over four reads, each one screen's (world.workers, world.away_report, world.land,
--   world.sea_choices). This proof plays world.needs_me through each thing that can need her, holds it to the reads it stands
--   beside, and shows what it leaves out: anything she cannot act on now.
--
-- @pass NM_FLEET    an empty docked fleet with no job is idle; cargo she is loading is no item; cargo landed by a voyage is cargo with its goods counted; a fleet with an order queued or at sea is no item
-- @pass NM_JOB      a stopped job is stopped with fleet_jobs' own code and sentence, and world.workers says the same stop; a job waiting on a fault of her fleet is waiting with its code; a job waiting on prices a moment is no item
-- @pass NM_STALE  a fixed job waiting on prices longer than needs_stale_wait_minutes is stale, its code, sentence and since (the latest of its job set, her last order, her last arrival); the Best run waiting is none; under the knob none; one item a fleet
-- @pass NM_ONE      a fleet has one item at most: a stopped job on a fleet that also lies idle in port is the stopped item alone
-- @pass NM_CHOICE   a choice shown, open and unanswered on a voyage under way is a choice, and world.sea_choices lists the same one; not shown yet, answered, or her voyage ended, it is none
-- @pass NM_STORAGE  a Storage at its cap is storage with the city's cap and her use; under the cap it is none
-- @pass NM_LAND     the land lit: a party past the away cap is collect (cap), as world.workers stops it; a haul waiting for room is shed (E_SHED_FULL); the land dark, neither is read
-- @pass NM_DOORS    another company reads none of hers; a merchant reads {company false}; anon cannot call the read; it is STABLE and reads no ledger row
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $p$
declare
  c_a     constant uuid := '00000000-0567-4000-8000-0000000002a1';
  c_b     constant uuid := '00000000-0567-4000-8000-0000000002b1';
  v_lis   uuid;
  v_cul   text;
  v_else  uuid;
  v_gx    public.goods%rowtype;
  v_a     uuid;
  v_b     uuid;
  v_fa    uuid;
  v_voy   uuid;
  v_r     jsonb;
  v_it    jsonb;
  v_w     jsonb;
  v_l     jsonb;
  v_cap   numeric;
  v_npc   uuid;
begin
  v_a := public.new_house(c_a, 'Casa do Aviso 270', 'PRT');
  v_b := public.new_house(c_b, 'Casa Alheia 270', 'PRT');
  select f.id, f.port_id into v_fa, v_lis from public.fleets f where f.player_id = v_a;
  select p.culture into v_cul from public.ports p where p.id = v_lis;
  select p.id into v_else from public.ports p where p.kind = 'HARBOUR' and p.id <> v_lis order by p.code limit 1;
  select g.* into v_gx from public.goods g join public.port_goods pg on pg.good_id = g.id and pg.port_id = v_lis
   where not public.culture_refuses(v_cul, g.culture_mask) order by g.code limit 1;
  update public.players p set ducats = 5000000 where p.id = v_a;
  update public.world_config set value = 'true'::jsonb where key in ('fleet_jobs_enabled', 'sea_choices_enabled');
  delete from public.orders o where o.fleet_id = v_fa;
  perform cmd.assume_identity(c_a);

  -- ── NM_FLEET ──
  v_r := world.needs_me();
  v_it := v_r #> '{items,0}';
  if jsonb_array_length(v_r->'items') <> 1 or v_it->>'kind' <> 'idle' or (v_it->>'fleet')::uuid <> v_fa
     or v_it->>'port' <> (select p.code from public.ports p where p.id = v_lis) or public.fleet_state(v_fa) <> 'port' then
    raise exception 'NM_FLEET: an empty docked fleet is not her one idle item: %', v_r;
  end if;
  perform public.fleet_load(v_fa, v_gx.code, 5, 7);
  if jsonb_array_length(world.needs_me()->'items') <> 0 then
    raise exception 'NM_FLEET: cargo she is loading is an item: %', world.needs_me();
  end if;
  insert into public.orders (fleet_id, player_id, seq, raw_text, verb, args, status, executed_at)
  values (v_fa, v_a, 1, 'SAIL', 'SAIL', '{}'::jsonb, 'done', now());
  v_r := world.needs_me();
  if jsonb_array_length(v_r->'items') <> 1 or v_r #>> '{items,0,kind}' <> 'cargo' or (v_r #>> '{items,0,n}')::int <> 1 then
    raise exception 'NM_FLEET: cargo landed by a voyage is not her cargo item: %', v_r;
  end if;
  insert into public.orders (fleet_id, player_id, seq, raw_text, verb, args, status)
  values (v_fa, v_a, 2, 'SELL ALL', 'SELL', '{}'::jsonb, 'pending');
  if jsonb_array_length(world.needs_me()->'items') <> 0 then
    raise exception 'NM_FLEET: a fleet with an order queued is an item: %', world.needs_me();
  end if;
  delete from public.orders o where o.fleet_id = v_fa;
  perform public.fleet_unload(v_fa, v_gx.code, 5);
  raise notice 'PASS: NM_FLEET — idle at %; loading: none; landed: cargo of 1 good; queued: none', v_it->>'port';

  -- ── NM_JOB and NM_ONE ──
  insert into public.fleet_jobs (fleet_id, player_id, kind, params, since, seen_at, paused_reason, last)
  values (v_fa, v_a, 'best', '{}'::jsonb, now(), now(), 'E_CREW_SHORT',
          jsonb_build_object('at', now(), 'ok', false, 'code', 'E_CREW_SHORT', 'sentence', 'Crew 7 / 8'));
  v_r := world.needs_me();
  v_it := v_r #> '{items,0}';
  select e into v_w from jsonb_array_elements(world.workers()->'workers') e where e->>'fleet' = v_fa::text;
  if v_it->>'kind' <> 'stopped' or v_it->>'code' <> 'E_CREW_SHORT' or v_it->>'sentence' <> 'Crew 7 / 8'
     or v_w->>'state' <> 'stopped' or v_w #>> '{stop,code}' <> v_it->>'code' or v_w #>> '{stop,sentence}' <> v_it->>'sentence' then
    raise exception 'NM_JOB: a stopped job is not her stopped item, or world.workers says another stop: % / %', v_r, v_w;
  end if;
  -- the same fleet lies docked, empty, with nothing queued: still one item, the stop
  if jsonb_array_length(v_r->'items') <> 1 then
    raise exception 'NM_ONE: a fleet has more than one item: %', v_r;
  end if;
  raise notice 'PASS: NM_ONE — a stopped job on a fleet lying empty in port: one item, the stop';
  update public.fleet_jobs set paused_reason = null, next_at = now() + interval '10 minutes',
         last = jsonb_build_object('at', now(), 'wait', 'E_CREW_SHORT', 'sentence', 'Crew 7 / 8') where fleet_id = v_fa;
  v_r := world.needs_me();
  select e into v_w from jsonb_array_elements(world.workers()->'workers') e where e->>'fleet' = v_fa::text;
  if jsonb_array_length(v_r->'items') <> 1 or v_r #>> '{items,0,kind}' <> 'waiting' or v_r #>> '{items,0,code}' <> 'E_CREW_SHORT'
     or v_w #>> '{wait,code}' <> 'E_CREW_SHORT' then
    raise exception 'NM_JOB: a job waiting on her crew is not her waiting item, or world.workers says another wait: % / %', v_r, v_w;
  end if;
  update public.fleet_jobs set last = jsonb_build_object('at', now(), 'wait', 'low', 'sentence', 'prices low', 'net', -969) where fleet_id = v_fa;
  if jsonb_array_length(world.needs_me()->'items') <> 0 then
    raise exception 'NM_JOB: a job waiting on prices a moment is an item: %', world.needs_me();
  end if;
  raise notice 'PASS: NM_JOB — stopped E_CREW_SHORT "Crew 7 / 8" as world.workers stops her; waiting E_CREW_SHORT; prices low a moment: none';

  -- ── NM_STALE ── (the owner's case, prod 2026-12-07: a fixed job set by Repeat waited "prices low" seven hours and nothing said so)
  update public.fleet_jobs set since = now() - interval '7 hours' where fleet_id = v_fa;
  if jsonb_array_length(world.needs_me()->'items') <> 0 then
    raise exception 'NM_STALE: the Best run waiting on prices is an item: %', world.needs_me();
  end if;
  update public.fleet_jobs set kind = 'fixed', last = jsonb_build_object('at', now(), 'wait', 'range', 'sentence', 'prices low') where fleet_id = v_fa;
  v_r := world.needs_me();
  v_it := v_r #> '{items,0}';
  if jsonb_array_length(v_r->'items') <> 1 or v_it->>'kind' <> 'stale' or v_it->>'code' <> 'range' or v_it->>'sentence' <> 'prices low'
     or (v_it->>'since')::timestamptz <> now() - interval '7 hours' or (v_it->>'fleet')::uuid <> v_fa then
    raise exception 'NM_STALE: a fixed job waiting on prices 7 hours is not her one stale item since its job was set: %', v_r;
  end if;
  insert into public.orders (fleet_id, player_id, seq, raw_text, verb, args, status, issued_at, executed_at)
  values (v_fa, v_a, 1, 'SAIL', 'SAIL', '{}'::jsonb, 'done', now() - interval '90 minutes', now() - interval '90 minutes');
  if (world.needs_me() #>> '{items,0,since}')::timestamptz <> now() - interval '90 minutes' then
    raise exception 'NM_STALE: a stale wait is not counted from her last order: %', world.needs_me();
  end if;
  insert into public.voyages (fleet_id, player_id, path, total_nm, speed_profile, departed_at, eta, status, origin_port_id, dest_port_id)
  values (v_fa, v_a, '[]'::jsonb, 100, '{}'::jsonb, now() - interval '90 minutes', now() - interval '30 minutes', 'ARRIVED', v_else, v_lis);
  if jsonb_array_length(world.needs_me()->'items') <> 0 then
    raise exception 'NM_STALE: a wait of 30 minutes since her arrival (the knob 60) is an item: %', world.needs_me();
  end if;
  update public.world_config set value = '20'::jsonb where key = 'needs_stale_wait_minutes';
  if (world.needs_me() #>> '{items,0,since}')::timestamptz <> now() - interval '30 minutes' then
    raise exception 'NM_STALE: the knob lowered to 20, a wait since her arrival 30 minutes ago is not stale: %', world.needs_me();
  end if;
  update public.world_config set value = '60'::jsonb where key = 'needs_stale_wait_minutes';
  delete from public.orders o where o.fleet_id = v_fa;
  delete from public.fleet_jobs where fleet_id = v_fa;
  raise notice 'PASS: NM_STALE — a fixed job on prices 7 h: stale since its job was set, then since her last order, then her arrival; the Best run, and 30 min under the knob 60: none';

  -- ── NM_CHOICE ──
  update public.fleets f set status = 'SAILING', port_id = null where f.id = v_fa;
  insert into public.voyages (fleet_id, player_id, path, total_nm, speed_profile, departed_at, eta, status, origin_port_id, dest_port_id)
  values (v_fa, v_a, '[]'::jsonb, 100, '{}'::jsonb, now() - interval '10 minutes', now() + interval '1 hour', 'SAILING', v_lis, v_else)
  returning id into v_voy;
  if jsonb_array_length(world.needs_me()->'items') <> 0 then
    raise exception 'NM_FLEET: a fleet at sea is an item: %', world.needs_me();
  end if;
  insert into public.sea_choices (voyage_id, player_id, fleet_id, kind, stake, danger, guns, options, appears_at, created_at, state)
  values (v_voy, v_a, v_fa, 'wreck', 200, 1, 0, public.sea_choice_options('wreck', 200, 1, 0), now() + interval '5 minutes', now() - interval '10 minutes', 'open');
  if jsonb_array_length(world.needs_me()->'items') <> 0 then
    raise exception 'NM_CHOICE: a choice not shown yet is an item: %', world.needs_me();
  end if;
  update public.sea_choices set appears_at = now() - interval '1 minute' where voyage_id = v_voy;
  v_r := world.needs_me();
  v_it := v_r #> '{items,0}';
  if jsonb_array_length(v_r->'items') <> 1 or v_it->>'kind' <> 'choice' or v_it->>'what' <> 'wreck' or (v_it->>'choice')::uuid <> v_voy
     or jsonb_array_length(world.sea_choices()->'open') <> 1 then
    raise exception 'NM_CHOICE: an open choice is not her choice item, or world.sea_choices lists another: % / %', v_r, world.sea_choices()->'open';
  end if;
  update public.sea_choices set chosen = 'sail_on', chosen_at = now(), decided_by = 'you' where voyage_id = v_voy;
  if jsonb_array_length(world.needs_me()->'items') <> 0 then
    raise exception 'NM_CHOICE: an answered choice is an item: %', world.needs_me();
  end if;
  update public.sea_choices set chosen = null, chosen_at = null, decided_by = null where voyage_id = v_voy;
  update public.voyages v set status = 'ARRIVED' where v.id = v_voy;
  update public.fleets f set status = 'DOCKED', port_id = v_else where f.id = v_fa;
  if exists (select 1 from jsonb_array_elements(world.needs_me()->'items') e where e->>'kind' = 'choice') then
    raise exception 'NM_CHOICE: a choice of a voyage that ended is an item: %', world.needs_me();
  end if;
  update public.fleets f set status = 'DOCKED', port_id = v_lis where f.id = v_fa;
  raise notice 'PASS: NM_CHOICE — a wreck shown and open: choice; not shown, answered, voyage ended: none';

  -- ── NM_STORAGE ── (a job set aside her idle item, so the Storage's is read alone)
  insert into public.fleet_jobs (fleet_id, player_id, kind, params, since, seen_at, next_at, last)
  values (v_fa, v_a, 'best', '{}'::jsonb, now(), now(), now() + interval '10 minutes', jsonb_build_object('at', now(), 'wait', 'nothing'));
  v_cap := public.storage_cap(v_lis);
  if v_cap <= 0 then
    raise exception 'NM_STORAGE: the probe''s city keeps no Storage';
  end if;
  perform public.storage_put(v_a, v_lis, v_gx.id, 1, 1);
  if jsonb_array_length(world.needs_me()->'items') <> 0 then
    raise exception 'NM_STORAGE: a Storage under its cap is an item: %', world.needs_me();
  end if;
  update public.player_storage ps set qty = ps.qty * (v_cap / public.storage_used(v_a, v_lis)) * 1.01 where ps.player_id = v_a and ps.port_id = v_lis;
  v_r := world.needs_me();
  v_it := v_r #> '{items,0}';
  if jsonb_array_length(v_r->'items') <> 1 or v_it->>'kind' <> 'storage' or (v_it->>'cap')::numeric <> v_cap
     or (v_it->>'n')::numeric <> public.storage_used(v_a, v_lis) or (v_it->>'n')::numeric < v_cap then
    raise exception 'NM_STORAGE: a full Storage is not her storage item: %', v_r;
  end if;
  delete from public.player_storage ps where ps.player_id = v_a;
  raise notice 'PASS: NM_STORAGE — % of % at %: storage; one unit: none', v_it->>'n', v_cap, v_it->>'port';

  -- ── NM_LAND ──
  update public.world_config set value = 'true'::jsonb where key = 'land_enabled';
  v_l := world.actions('party:1');
  v_r := cmd.land_send(v_l #>> '{options,0,action}');
  if (v_r->>'ok')::boolean is not true then
    raise exception 'NM_LAND: the land door refused the first job it served: % / %', v_r, left(v_l::text, 600);
  end if;
  if jsonb_array_length(world.needs_me()->'items') <> 0 then
    raise exception 'NM_LAND: a party at work is an item: %', world.needs_me();
  end if;
  update public.land_parties set started_at = started_at - interval '13 hours', touched_at = touched_at - interval '13 hours' where player_id = v_a;
  v_r := world.needs_me();
  v_it := v_r #> '{items,0}';
  select e into v_w from jsonb_array_elements(world.workers()->'workers') e where e->>'id' = 'party:1';
  if jsonb_array_length(v_r->'items') <> 1 or v_it->>'kind' <> 'collect' or v_it->>'code' <> 'cap' or v_it->>'party' <> 'party:1'
     or v_w->>'state' <> 'stopped' or v_w #>> '{stop,code}' <> 'cap' then
    raise exception 'NM_LAND: a party past the away cap is not her collect item, or world.workers does not stop it: % / %', v_r, v_w;
  end if;
  update public.land_parties set action = null, terms = null, started_at = null, region_id = null, waiting = 3, waiting_good = v_gx.id where player_id = v_a;
  v_r := world.needs_me();
  if jsonb_array_length(v_r->'items') <> 1 or v_r #>> '{items,0,kind}' <> 'shed' or v_r #>> '{items,0,code}' <> 'E_SHED_FULL' or (v_r #>> '{items,0,n}')::int <> 3 then
    raise exception 'NM_LAND: a haul waiting for room is not her shed item: %', v_r;
  end if;
  update public.world_config set value = 'false'::jsonb where key = 'land_enabled';
  if jsonb_array_length(world.needs_me()->'items') <> 0 then
    raise exception 'NM_LAND: the land dark, the party is still read: %', world.needs_me();
  end if;
  raise notice 'PASS: NM_LAND — past the cap: collect (cap), as world.workers stops it; a haul of 3 waiting: shed; dark: none';

  -- ── NM_DOORS ──
  delete from public.fleet_jobs where fleet_id = v_fa;
  perform cmd.assume_identity(c_b);
  v_r := world.needs_me();
  if exists (select 1 from jsonb_array_elements(v_r->'items') e where (e->>'fleet')::uuid = v_fa)
     or jsonb_array_length(v_r->'items') <> 1 or v_r #>> '{items,0,kind}' <> 'idle' then
    raise exception 'NM_DOORS: another company reads hers, or not her own idle fleet: %', v_r;
  end if;
  select p.id into v_npc from public.players p where p.is_npc and p.auth_uid is not null limit 1;
  if v_npc is not null then
    perform cmd.assume_identity((select p.auth_uid from public.players p where p.id = v_npc));
    if world.needs_me() <> '{"company": false, "items": []}'::jsonb then
      raise exception 'NM_DOORS: a merchant is read as a company: %', world.needs_me();
    end if;
  end if;
  if has_function_privilege('anon', 'world.needs_me()', 'execute') or not has_function_privilege('authenticated', 'world.needs_me()', 'execute')
     or (select p.provolatile from pg_proc p where p.oid = 'world.needs_me()'::regprocedure) <> 's'
     or (select p.prosrc from pg_proc p where p.oid = 'world.needs_me()'::regprocedure) ~* 'public\.ledger|world\.best_sales|world\.workers|away_report' then
    raise exception 'NM_DOORS: the read is not authenticated alone, not STABLE, or reads the ledger, a quote or another screen''s read';
  end if;
  raise notice 'PASS: NM_DOORS — another company reads her own idle fleet alone; a merchant {company false}; authenticated alone, STABLE, no ledger row and no quote in its body';
end
$p$;
