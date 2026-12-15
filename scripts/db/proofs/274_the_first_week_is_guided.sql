-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 274 - THE FIRST WEEK IS GUIDED  (migrations 0571 and 0581; owner rows 412 slice 5 and 413 R1: the quest chain, read from what she did)
--
--   world.quests() serves public.quest_chain() with each step's done read from facts she already wrote. This proof founds a company
--   at the real door with the first cargo lit (the game buys for her there), then buys through the real door and puts her to sea, and shows the
--   chain ticks only for what SHE did; hiding it reads nothing; the doors are a signed-in client's alone.
--
-- @pass QC_START   a company founded at the door with the first cargo lit reads the chain in order with only found done (the game's buy at her founding is not hers)
-- @pass QC_CITY    the sail step, and no other, names the city her first cargo sells at (0581)
-- @pass QC_BUY     her own Buy press (cmd.do_buy) ticks buy and the look step before it (Read the prices), and nothing else
-- @pass QC_SAIL    at sea, sail is done and its city is no longer served
-- @pass QC_HIDE    cmd.hide_quests(true) hides the chain (no step read); false brings it back with the same steps done
-- @pass QC_DOORS   anon cannot call the read or the door; nobody but the server the chain; both are client entry points; a stranger reads only her own
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $p$
declare
  c_a    constant uuid := '00000000-0571-4000-8000-0000000002a1';
  c_b    constant uuid := '00000000-0571-4000-8000-0000000002b1';
  v_r    jsonb;
  v_q    jsonb;
  v_pl   uuid;
  v_f    uuid;
  v_good uuid;
  v_done text[];
begin
  if to_regprocedure('world.quests()') is null then
    raise exception 'PROOF 274: 0571 is not in this world';
  end if;

  -- ── START: founded at the door, the first cargo lit ──
  update public.world_config set value = 'true'::jsonb where key = 'first_cargo_enabled';
  perform cmd.assume_identity(c_a);
  v_r := cmd.found_house('Casa Guia Proof', 'PRT');
  v_pl := (v_r ->> 'player_id')::uuid;
  select f.id into v_f from public.fleets f where f.player_id = v_pl;
  v_q := world.quests();
  select array_agg(s->>'id' order by (s->>'ord')::int) filter (where (s->>'done')::boolean) into v_done from jsonb_array_elements(v_q->'steps') s;
  if (v_r ->> 'ok')::boolean is not true or (v_q->>'company')::boolean is not true or v_done <> array['found']
     or (select array_agg(s->>'id' order by (s->>'ord')::int) from jsonb_array_elements(v_q->'steps') s)
        <> array['found', 'sail', 'prices', 'buy', 'plan_route', 'cargo', 'repeat_route', 'week_end', 'fleet2'] then
    raise exception 'QC_START: % / %', v_r, v_q;
  end if;
  raise notice 'PASS: QC_START — founded with the first cargo (% bought for her): only found done', coalesce((select p.first_cargo ->> 'good' from public.players p where p.id = v_pl), 'none');

  -- ── CITY: the one free answer ──
  if (select array_agg(s->>'id' || ':' || (s->>'city')) from jsonb_array_elements(v_q->'steps') s where s ? 'city')
       is distinct from array['sail:' || (select p.first_cargo ->> 'sell_at' from public.players p where p.id = v_pl)] then
    raise exception 'QC_CITY: % / %', (select p.first_cargo from public.players p where p.id = v_pl), v_q;
  end if;
  raise notice 'PASS: QC_CITY — the sail step names %', (select p.first_cargo ->> 'sell_at' from public.players p where p.id = v_pl);

  -- ── BUY: her own press ──
  -- a good Lisbon sells: the one the game bought for her there (her first cargo)
  select g.id into v_good from public.goods g where g.code = (select p.first_cargo ->> 'good' from public.players p where p.id = v_pl);
  v_r := cmd.do_buy(v_f, jsonb_build_object('good', v_good, 'qty', 2));
  v_q := world.quests();
  select array_agg(s->>'id' order by (s->>'ord')::int) filter (where (s->>'done')::boolean) into v_done from jsonb_array_elements(v_q->'steps') s;
  if v_done <> array['found', 'prices', 'buy'] then
    raise exception 'QC_BUY: % / %', v_r, v_q;
  end if;
  raise notice 'PASS: QC_BUY — her Buy ticks buy and prices; she has not sailed, so sail waits';

  -- ── SAIL: she is at sea ──
  update public.fleets set status = 'SAILING', port_id = null where id = v_f;
  v_q := world.quests();
  if not (select (s->>'done')::boolean from jsonb_array_elements(v_q->'steps') s where s->>'id' = 'sail')
     or exists (select 1 from jsonb_array_elements(v_q->'steps') s where s ? 'city') then
    raise exception 'QC_SAIL: %', v_q;
  end if;
  raise notice 'PASS: QC_SAIL — at sea sail is done and no city is served';

  -- ── HIDE ──
  v_r := cmd.hide_quests(true);
  v_q := world.quests();
  if (v_r->>'ok')::boolean is not true or (v_q->>'hidden')::boolean is not true or jsonb_array_length(v_q->'steps') <> 0 then
    raise exception 'QC_HIDE: hidden % / %', v_r, v_q;
  end if;
  perform cmd.hide_quests(false);
  v_q := world.quests();
  select array_agg(s->>'id' order by (s->>'ord')::int) filter (where (s->>'done')::boolean) into v_done from jsonb_array_elements(v_q->'steps') s;
  if (v_q->>'hidden')::boolean is not false or not ('sail' = any (v_done)) or not ('buy' = any (v_done)) then
    raise exception 'QC_HIDE: shown again %', v_q;
  end if;
  raise notice 'PASS: QC_HIDE — hidden reads no step; shown again, the same steps done';

  -- ── DOORS ──
  perform cmd.assume_identity(c_b);
  v_r := cmd.found_house('Casa Outra Proof', 'PRT');
  v_q := world.quests();
  if has_function_privilege('anon', 'world.quests()', 'execute') or has_function_privilege('anon', 'cmd.hide_quests(boolean)', 'execute')
     or has_function_privilege('authenticated', 'public.quest_chain()', 'execute')
     or (select count(*) from public.client_rpc_entry_points() e where (e.schema_name, e.function_name) in (('world', 'quests'), ('cmd', 'hide_quests'))) <> 2
     or (select (s->>'done')::boolean from jsonb_array_elements(v_q->'steps') s where s->>'id' = 'buy') then
    raise exception 'QC_DOORS: %', v_q;
  end if;
  raise notice 'PASS: QC_DOORS — anon refused, the chain server only, both registered, a stranger reads her own';
end
$p$;
