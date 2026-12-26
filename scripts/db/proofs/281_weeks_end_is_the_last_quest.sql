-- ═══════════════════════════════════════════════════════════════════════════════
-- PROOF 281 - WEEK'S END IS THE LAST QUEST  (migration 0587; the owner, 2026-12-21, launch decision 3: move "Week's end" to the end of
--   the quest line; no company's progress goes back, no reward is skipped or paid twice)
--
--   One company of people at Lisbon, walked through every place of the chain TWICE on the same facts: once with the chain in the
--   order it had before 0587 (the two rows put back, in a rolled-back block) and once as it is served now. A company's progress is
--   not stored: world.quests() reads each step from what she did, so "what happens to a company on, before and past quest 8" is what
--   the read answers for those facts under the old order and the new. Its own companies; rolled back by proof.mjs.
--   SINCE 0595 (Second fleet moved up to place 6) the served order is no longer 0587's: BOTH orders are put back here, each in its own
--   rolled-back block (pass 1 the order before 0587, pass 2 the order 0587 wrote). What 0595 moved is proof 289's.
--
-- @pass Q8_ORDER          the chain is the same nine ids, places 1 to 9, Week's end last and Second fleet before it; no fact changed
-- @pass Q8_BEFORE         a company before quest 8 (at sail, prices, plan_route, cargo, repeat_route) stands at the same step, at the
--                         same place, with the same steps done
-- @pass Q8_ON             a company on quest 8 (the week not turned) keeps her 7 steps done and stands at Second fleet, place 8; with
--                         a second fleet already she keeps 8 done and stands at Week's end, place 9 (was place 8)
-- @pass Q8_PAST           a company past quest 8 (the week turned) keeps her 8 steps done and stands at Second fleet as before; with a
--                         second fleet the chain is over under both orders
-- @pass Q8_NOTHING_BACK   at every place of the walk the steps done are the same set under both orders, and the count never falls
--                         along the walk
-- @pass Q8_NO_REWARD      the chain pays and writes nothing: world.quests is STABLE, no other function reads the chain, and her purse,
--                         her ledger rows and her events are the same after every read as before it
-- ═══════════════════════════════════════════════════════════════════════════════
do $p$
declare
  c_was    constant text[] := array['found', 'sail', 'prices', 'buy', 'plan_route', 'cargo', 'repeat_route', 'week_end', 'fleet2'];
  c_ids    constant text[] := array['found', 'sail', 'prices', 'buy', 'plan_route', 'cargo', 'repeat_route', 'fleet2', 'week_end'];
  c_walk   constant text[] := array['new', 'sailed', 'bought', 'planned', 'stored', 'repeated', 'fleet2_early', 'turned', 'second'];
  c_a      constant uuid := '00000000-0587-4000-8000-000000028101';
  -- the chain's rows, between "(values" and ") as c(ord, id, kind)": each pass writes its own order there
  c_rows   constant text := '\(values.*\) as c\(ord, id, kind\)';
  v_now   text[];
  v_def   text; v_pass int; v_i int; v_at text; v_lived int := 0; v_reads int := 0;
  v_seen  jsonb := '{}'::jsonb;
  v_lis uuid; v_else uuid; v_third uuid; v_a uuid; v_fa uuid; v_f2 uuid;
  v_p1 uuid := gen_random_uuid(); v_p2 uuid := gen_random_uuid();
  v_before text; v_r jsonb; v_code text;
  -- one place, as read under the old order (w) and the new (n)
  w jsonb; n jsonb; w_done text[]; n_done text[]; w_at text; n_at text; w_place int; n_place int; v_last int := 0;
begin
  select array_agg(q.id order by q.ord) into v_now from public.quest_chain() q;
  if v_now[9] is distinct from 'week_end' or (select array_agg(u order by u) from unnest(v_now) u) is distinct from (select array_agg(u order by u) from unnest(c_ids) u) then
    raise exception 'PROOF 281: 0587 is not in this world (the chain is not the nine steps with Week''s end last)';
  end if;
  select p.id into v_lis from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR';
  select p.id into v_else from public.ports p where p.kind = 'HARBOUR' and p.id <> v_lis order by p.code limit 1;
  select p.id into v_third from public.ports p where p.kind = 'HARBOUR' and p.id <> v_lis and p.id <> v_else order by p.code limit 1;

  -- ── Q8_ORDER ──
  if (select array_agg(q.ord order by q.ord) from public.quest_chain() q) <> array[1, 2, 3, 4, 5, 6, 7, 8, 9]
     or (select array_agg(q.id order by q.id) from public.quest_chain() q) <> (select array_agg(u order by u) from unnest(c_was) u) then
    raise exception 'PROOF 281 FAIL: the chain is not the same nine ids at places 1 to 9';
  end if;
  v_def := replace(pg_get_functiondef('public.quest_chain()'::regprocedure), E'\r', '');
  if v_def !~ c_rows or array_position(v_now, 'fleet2') >= array_position(v_now, 'week_end') then
    raise exception 'PROOF 281 FAIL: the chain''s rows are not where this proof writes them, or Second fleet does not stand before Week''s end';
  end if;
  -- the facts are 0581's: the read's body names no 0587 and still reads the week from public.week_start of her first route plan
  if (select p.prosrc from pg_proc p where p.oid = 'world.quests()'::regprocedure) ~ '0587'
     or (select p.prosrc from pg_proc p where p.oid = 'world.quests()'::regprocedure) !~ 'public\.week_start\(now\(\)\) > public\.week_start\(v_plan\)' then
    raise exception 'PROOF 281 FAIL: world.quests was re-cut, or the week''s fact is not the one 0574 wrote';
  end if;
  raise notice 'PASS: Q8_ORDER - nine ids, places 1 to 9: %; world.quests is the body it was', array_to_string(v_now, ' > ');

  -- ── THE WALK, TWICE: pass 1 with the rows as they were before 0587, pass 2 as 0587 wrote them ──
  for v_pass in 1..2 loop
    begin
      execute regexp_replace(v_def, c_rows, '(values' || E'\n' || (
        select string_agg(format('    (%s, %L, %L)', u.n, u.id, case u.id when 'prices' then 'look' when 'fleet2' then 'goal' else 'act' end), E',\n' order by u.n)
          from unnest(case v_pass when 1 then c_was else c_ids end) with ordinality u(id, n)) || E'\n  ) as c(ord, id, kind)');
      if (select array_agg(q.id order by q.ord) from public.quest_chain() q) <> (case v_pass when 1 then c_was else c_ids end) then
        raise exception 'PROOF 281 FAIL: the order of pass % was not put back', v_pass;
      end if;
      v_a := public.new_house(c_a, 'Casa Prova 281', 'PRT');
      select f.id into v_fa from public.fleets f where f.player_id = v_a order by f.created_at limit 1;
      update public.players p set first_cargo = jsonb_build_object('good', 'probe', 'sell_at', 'LIS', 'at', now()) where p.id = v_a;
      perform public.emit_event(v_a, 'BOUGHT', '{"proof": "281"}'::jsonb);
      perform cmd.assume_identity(c_a);
      for v_i in 1..cardinality(c_walk) loop
        v_at := c_walk[v_i];
        if v_at = 'fleet2_early' then
          -- the side road: a second fleet while the week has not turned, then back to one fleet
          begin
            v_f2 := public.form_fleet(v_a, 'Prova Dois', v_lis);
            insert into public.ships (fleet_id, player_id, name, class_id, durability, is_flagship)
            select v_f2, v_a, 'Prova Dois', s.class_id, s.durability, true from public.ships s where s.fleet_id = v_fa order by s.is_flagship desc limit 1;
            v_seen := v_seen || jsonb_build_object(v_pass || ':' || v_at, world.quests()->'steps');
            raise exception using errcode = 'ZX282', message = 'BACK';
          exception when sqlstate 'ZX282' then null;
          end;
          continue;
        end if;
        case v_at
          when 'new' then null;
          when 'sailed' then
            insert into public.voyages (fleet_id, player_id, path, total_nm, speed_profile, departed_at, eta, status, origin_port_id, dest_port_id)
            values (v_fa, v_a, '[]'::jsonb, 100, '{}'::jsonb, now() - interval '2 hours', now() - interval '1 hour', 'ARRIVED', v_lis, v_else);
          when 'bought' then
            perform public.emit_event(v_a, 'BOUGHT', '{"proof": "281"}'::jsonb);
          when 'planned' then
            insert into public.orders (fleet_id, player_id, seq, raw_text, verb, args, status, plan_id, issued_at) values
              (v_fa, v_a, 901, 'SAIL a', 'SAIL', jsonb_build_object('dest', v_else), 'done', v_p1, now()),
              (v_fa, v_a, 902, 'SAIL b', 'SAIL', jsonb_build_object('dest', v_third), 'done', v_p1, now());
          when 'stored' then
            perform public.emit_event(v_a, 'CARGO_MOVED', '{"proof": "281"}'::jsonb);
          when 'repeated' then
            insert into public.orders (fleet_id, player_id, seq, raw_text, verb, args, status, plan_id, issued_at) values
              (v_fa, v_a, 903, 'SAIL a', 'SAIL', jsonb_build_object('dest', v_else), 'done', v_p2, now()),
              (v_fa, v_a, 904, 'SAIL b', 'SAIL', jsonb_build_object('dest', v_third), 'done', v_p2, now());
          when 'turned' then
            update public.orders o set issued_at = now() - interval '8 days' where o.fleet_id = v_fa and o.plan_id in (v_p1, v_p2);
          when 'second' then
            v_f2 := public.form_fleet(v_a, 'Prova Dois', v_lis);
            insert into public.ships (fleet_id, player_id, name, class_id, durability, is_flagship)
            select v_f2, v_a, 'Prova Dois', s.class_id, s.durability, true from public.ships s where s.fleet_id = v_fa order by s.is_flagship desc limit 1;
        end case;
        -- the read, with her purse, her ledger and her events counted round it (Q8_NO_REWARD); only this company's rows
        select p.ducats || ':' || (select count(*) from public.ledger l where l.player_id = v_a) || ':' || (select count(*) from public.events e where e.player_id = v_a)
          into v_before from public.players p where p.id = v_a;
        v_r := world.quests();
        v_r := world.quests();
        v_reads := v_reads + 2;
        if v_before is distinct from (select p.ducats || ':' || (select count(*) from public.ledger l where l.player_id = v_a) || ':' || (select count(*) from public.events e where e.player_id = v_a)
                                        from public.players p where p.id = v_a) then
          raise exception 'PROOF 281 FAIL: at % (pass %) reading the chain moved her purse, her ledger or her events', v_at, v_pass;
        end if;
        v_seen := v_seen || jsonb_build_object(v_pass || ':' || v_at, v_r->'steps');
      end loop;
      raise exception using errcode = 'ZX281', message = 'BACK';
    exception when sqlstate 'ZX281' then
      v_lived := v_lived + 1;
    end;
  end loop;
  if v_lived <> 2 or (select array_agg(q.id order by q.ord) from public.quest_chain() q) <> v_now
     or exists (select 1 from public.players p where p.company_name = 'Casa Prova 281') then
    raise exception 'PROOF 281 FAIL: the walk did not run twice to its end, or left the old order or its company behind';
  end if;

  -- ── THE PLACES, ONE BY ONE ──
  for v_i in 1..cardinality(c_walk) loop
    v_at := c_walk[v_i];
    w := v_seen->('1:' || v_at);
    n := v_seen->('2:' || v_at);
    if w is null or n is null then
      raise exception 'PROOF 281 FAIL: the place % was not read in both passes', v_at;
    end if;
    select array_agg(s->>'id' order by s->>'id') filter (where (s->>'done')::boolean) into w_done from jsonb_array_elements(w) s;
    select array_agg(s->>'id' order by s->>'id') filter (where (s->>'done')::boolean) into n_done from jsonb_array_elements(n) s;
    -- where she stands: the first step not done, and its place among the nine (1 to 9; 0 = the chain is over)
    select q.id, q.place into w_at, w_place from (select s->>'id' as id, (s->>'done')::boolean as done, row_number() over (order by (s->>'ord')::int) as place from jsonb_array_elements(w) s) q where not q.done order by q.place limit 1;
    select q.id, q.place into n_at, n_place from (select s->>'id' as id, (s->>'done')::boolean as done, row_number() over (order by (s->>'ord')::int) as place from jsonb_array_elements(n) s) q where not q.done order by q.place limit 1;
    w_at := coalesce(w_at, ''); n_at := coalesce(n_at, ''); w_place := coalesce(w_place, 0); n_place := coalesce(n_place, 0);

    -- NOTHING BACK: the same steps done under both orders, and never fewer than at the place before (the side road aside)
    if w_done is distinct from n_done then
      raise exception 'PROOF 281 FAIL: at % a step''s done changed with the order: was %, is %', v_at, w_done, n_done;
    end if;
    if v_at not in ('fleet2_early', 'turned') and cardinality(n_done) < v_last then
      raise exception 'PROOF 281 FAIL: at % she has fewer steps done (%) than a place earlier (%)', v_at, cardinality(n_done), v_last;
    end if;
    if v_at <> 'fleet2_early' then v_last := cardinality(n_done); end if;

    if v_at in ('new', 'sailed', 'bought', 'planned', 'stored') then
      if w_at <> n_at or w_place <> n_place
         or n_at <> (array['sail', 'prices', 'plan_route', 'cargo', 'repeat_route'])[v_i] or n_place <> (array[2, 3, 5, 6, 7])[v_i] then
        raise exception 'PROOF 281 FAIL: before quest 8, at %: was % (place %), is % (place %)', v_at, w_at, w_place, n_at, n_place;
      end if;
      v_code := coalesce(v_code || ', ', '') || n_at || ' ' || n_place || '/9';
    elsif v_at = 'repeated' then
      raise notice 'PASS: Q8_BEFORE - the same step at the same place under both orders: %', v_code;
      if w_at <> 'week_end' or w_place <> 8 or n_at <> 'fleet2' or n_place <> 8 or cardinality(n_done) <> 7 then
        raise exception 'PROOF 281 FAIL: on quest 8, one fleet: was % (place %), is % (place %), % done', w_at, w_place, n_at, n_place, cardinality(n_done);
      end if;
    elsif v_at = 'fleet2_early' then
      if w_at <> 'week_end' or w_place <> 8 or n_at <> 'week_end' or n_place <> 9 or cardinality(n_done) <> 8 then
        raise exception 'PROOF 281 FAIL: on quest 8, a second fleet: was % (place %), is % (place %), % done', w_at, w_place, n_at, n_place, cardinality(n_done);
      end if;
      raise notice 'PASS: Q8_ON - one fleet: 7 done, was Week''s end at place 8, is Second fleet at place 8; a second fleet already: 8 done, was Week''s end at place 8, is Week''s end at place 9';
    elsif v_at = 'turned' then
      -- the step is the same; its PLACE in the list is 8 where it was 9 (the list changed, not her): her 8 steps done are 8 done,
      -- and the client's number is the steps done and one (tests/quests.bar.spec.ts: 9/9 under both orders)
      if w_at <> 'fleet2' or n_at <> 'fleet2' or w_place <> 9 or n_place <> 8 or cardinality(n_done) <> 8 or not ('week_end' = any (n_done)) then
        raise exception 'PROOF 281 FAIL: past quest 8, one fleet: was % (place %), is % (place %), done %', w_at, w_place, n_at, n_place, n_done;
      end if;
    elsif v_at = 'second' then
      if w_at <> '' or n_at <> '' or cardinality(n_done) <> 9 then
        raise exception 'PROOF 281 FAIL: past quest 8 with a second fleet the chain is not over: was %, is %', w_at, n_at;
      end if;
      raise notice 'PASS: Q8_PAST - the week turned, one fleet: 8 done with Week''s end among them, Second fleet the one step left under both orders (9 done and one = 9/9); with a second fleet: 9 done, over under both';
    end if;
  end loop;
  raise notice 'PASS: Q8_NOTHING_BACK - % places, each read under the old order and the new: the same steps done at every one, never fewer along the walk', cardinality(c_walk);

  -- ── Q8_NO_REWARD ──
  if (select p.provolatile from pg_proc p where p.oid = 'world.quests()'::regprocedure) <> 's' then
    raise exception 'PROOF 281 FAIL: world.quests is not STABLE: a step could write or pay';
  end if;
  select string_agg(nn.nspname || '.' || p.proname, ', ') into v_code
    from pg_proc p join pg_namespace nn on nn.oid = p.pronamespace
   where nn.nspname in ('public', 'cmd', 'world', 'voyage') and p.prosrc ~ 'quest_chain\s*\(' and p.oid <> 'world.quests()'::regprocedure;
  if v_code is not null then
    raise exception 'PROOF 281 FAIL: a function besides world.quests reads the chain (%): if it pays on a step, moving a step can skip or repeat the pay. Prove it here.', v_code;
  end if;
  raise notice 'PASS: Q8_NO_REWARD - world.quests is STABLE and the only reader of the chain; % reads over both orders moved no coin, no ledger row and no event of hers', v_reads;
end $p$;
