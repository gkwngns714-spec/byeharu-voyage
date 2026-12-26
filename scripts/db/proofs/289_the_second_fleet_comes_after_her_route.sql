-- ═══════════════════════════════════════════════════════════════════════════════
-- PROOF 289 - THE SECOND FLEET COMES RIGHT AFTER HER FIRST ROUTE  (migration 0595; the owner, 2026-12-27: "make this game a game";
--   a company with one ship at sea had nothing to press, and the second fleet was offered only as step 8 of 9)
--
--   One company of people at Lisbon, walked through every place of the chain TWICE on the same facts: once with the chain in the
--   order it had before 0595 (0587's, put back in a rolled-back block) and once as it is served now; at three places a second fleet
--   is bought early, read, and taken back. A company's progress is not stored: world.quests() reads each step from what she did, so
--   "who stands where, before and after" is what the read answers for those facts under the old order and the new. Its own
--   company; rolled back by proof.mjs.
--
-- @pass F2_ORDER          the chain is the same nine ids, places 1 to 9: Second fleet sixth, Store goods and Repeat after it, Week's
--                         end last; each step keeps its kind; world.quests was not re-cut
-- @pass F2_SAME_PLACE     a company before her route is planned, or at Week's end, stands at the same step at the same place
-- @pass F2_MOVED          a company with one fleet and her route planned stands at Second fleet, place 6, whatever she had done after
-- @pass F2_TWO_FLEETS     a company with a second fleet already stands at the step she stood at
-- @pass F2_NOTHING_BACK   at every place of the walk the steps done are the same set under both orders, and the count never falls
--                         along the walk
-- @pass F2_NO_REWARD      the chain pays and writes nothing: world.quests is STABLE, no other function reads the chain, and her purse,
--                         her ledger rows and her events are the same after every read as before it
-- ═══════════════════════════════════════════════════════════════════════════════
do $p$
declare
  c_was    constant text[] := array['found', 'sail', 'prices', 'buy', 'plan_route', 'cargo', 'repeat_route', 'fleet2', 'week_end'];
  c_ids    constant text[] := array['found', 'sail', 'prices', 'buy', 'plan_route', 'fleet2', 'cargo', 'repeat_route', 'week_end'];
  -- an f2@ place is a side road: a second fleet bought at the place before it, read, then taken back
  c_walk   constant text[] := array['new', 'sailed', 'bought', 'planned', 'f2@planned', 'stored', 'f2@stored', 'repeated', 'f2@repeated', 'turned', 'second'];
  -- where she stands at each place of the walk (the first step not done; '' = over) and its place among the nine, was and is
  c_stood  constant text[] := array['sail', 'prices', 'plan_route', 'cargo',  'cargo', 'repeat_route', 'repeat_route', 'fleet2', 'week_end', 'fleet2', ''];
  c_stands constant text[] := array['sail', 'prices', 'plan_route', 'fleet2', 'cargo', 'fleet2',       'repeat_route', 'fleet2', 'week_end', 'fleet2', ''];
  c_wplace constant int[]  := array[2, 3, 5, 6, 6, 7, 7, 8, 9, 8, 0];
  c_nplace constant int[]  := array[2, 3, 5, 6, 7, 6, 8, 6, 9, 6, 0];
  c_done   constant int[]  := array[1, 2, 4, 5, 6, 6, 7, 7, 8, 8, 9];
  c_a      constant uuid := '00000000-0595-4000-8000-000000028901';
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
  if v_now is distinct from c_ids then
    raise exception 'PROOF 289: 0595 is not in this world (Second fleet is not the sixth step)';
  end if;
  select p.id into v_lis from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR';
  select p.id into v_else from public.ports p where p.kind = 'HARBOUR' and p.id <> v_lis order by p.code limit 1;
  select p.id into v_third from public.ports p where p.kind = 'HARBOUR' and p.id <> v_lis and p.id <> v_else order by p.code limit 1;

  -- ── F2_ORDER ──
  if (select array_agg(q.ord order by q.ord) from public.quest_chain() q) <> array[1, 2, 3, 4, 5, 6, 7, 8, 9]
     or (select array_agg(q.kind order by q.ord) from public.quest_chain() q) <> array['act', 'act', 'look', 'act', 'act', 'goal', 'act', 'act', 'act'] then
    raise exception 'PROOF 289 FAIL: the chain is not nine steps at places 1 to 9 with the kinds they had';
  end if;
  v_def := replace(pg_get_functiondef('public.quest_chain()'::regprocedure), E'\r', '');
  if v_def !~ c_rows then
    raise exception 'PROOF 289 FAIL: the chain''s rows are not where this proof writes them';
  end if;
  -- the facts are 0581's: the read's body names no 0595
  if (select p.prosrc from pg_proc p where p.oid = 'world.quests()'::regprocedure) ~ '0595' then
    raise exception 'PROOF 289 FAIL: world.quests was re-cut';
  end if;
  raise notice 'PASS: F2_ORDER - nine ids, places 1 to 9: %; world.quests is the body it was', array_to_string(v_now, ' > ');

  -- ── THE WALK, TWICE: pass 1 with the rows as they were before 0595 (0587's order), pass 2 as served ──
  for v_pass in 1..2 loop
    begin
      execute regexp_replace(v_def, c_rows, '(values' || E'\n' || (
        select string_agg(format('    (%s, %L, %L)', u.n, u.id, case u.id when 'prices' then 'look' when 'fleet2' then 'goal' else 'act' end), E',\n' order by u.n)
          from unnest(case v_pass when 1 then c_was else c_ids end) with ordinality u(id, n)) || E'\n  ) as c(ord, id, kind)');
      if (select array_agg(q.id order by q.ord) from public.quest_chain() q) <> (case v_pass when 1 then c_was else c_ids end) then
        raise exception 'PROOF 289 FAIL: the order of pass % was not put back', v_pass;
      end if;
      v_a := public.new_house(c_a, 'Casa Prova 289', 'PRT');
      select f.id into v_fa from public.fleets f where f.player_id = v_a order by f.created_at limit 1;
      update public.players p set first_cargo = jsonb_build_object('good', 'probe', 'sell_at', 'LIS', 'at', now()) where p.id = v_a;
      perform public.emit_event(v_a, 'BOUGHT', '{"proof": "289"}'::jsonb);
      perform cmd.assume_identity(c_a);
      for v_i in 1..cardinality(c_walk) loop
        v_at := c_walk[v_i];
        if v_at like 'f2@%' then
          -- the side road: a second fleet at the place before, read, then back to one fleet
          begin
            v_f2 := public.form_fleet(v_a, 'Prova Segunda', v_lis);
            insert into public.ships (fleet_id, player_id, name, class_id, durability, is_flagship)
            select v_f2, v_a, 'Prova Segunda', s.class_id, s.durability, true from public.ships s where s.fleet_id = v_fa order by s.is_flagship desc limit 1;
            v_seen := v_seen || jsonb_build_object(v_pass || ':' || v_at, world.quests()->'steps');
            raise exception using errcode = 'ZX290', message = 'BACK';
          exception when sqlstate 'ZX290' then null;
          end;
          continue;
        end if;
        case v_at
          when 'new' then null;
          when 'sailed' then
            insert into public.voyages (fleet_id, player_id, path, total_nm, speed_profile, departed_at, eta, status, origin_port_id, dest_port_id)
            values (v_fa, v_a, '[]'::jsonb, 100, '{}'::jsonb, now() - interval '2 hours', now() - interval '1 hour', 'ARRIVED', v_lis, v_else);
          when 'bought' then
            perform public.emit_event(v_a, 'BOUGHT', '{"proof": "289"}'::jsonb);
          when 'planned' then
            insert into public.orders (fleet_id, player_id, seq, raw_text, verb, args, status, plan_id, issued_at) values
              (v_fa, v_a, 901, 'SAIL a', 'SAIL', jsonb_build_object('dest', v_else), 'done', v_p1, now()),
              (v_fa, v_a, 902, 'SAIL b', 'SAIL', jsonb_build_object('dest', v_third), 'done', v_p1, now());
          when 'stored' then
            perform public.emit_event(v_a, 'CARGO_MOVED', '{"proof": "289"}'::jsonb);
          when 'repeated' then
            insert into public.orders (fleet_id, player_id, seq, raw_text, verb, args, status, plan_id, issued_at) values
              (v_fa, v_a, 903, 'SAIL a', 'SAIL', jsonb_build_object('dest', v_else), 'done', v_p2, now()),
              (v_fa, v_a, 904, 'SAIL b', 'SAIL', jsonb_build_object('dest', v_third), 'done', v_p2, now());
          when 'turned' then
            update public.orders o set issued_at = now() - interval '8 days' where o.fleet_id = v_fa and o.plan_id in (v_p1, v_p2);
          when 'second' then
            v_f2 := public.form_fleet(v_a, 'Prova Segunda', v_lis);
            insert into public.ships (fleet_id, player_id, name, class_id, durability, is_flagship)
            select v_f2, v_a, 'Prova Segunda', s.class_id, s.durability, true from public.ships s where s.fleet_id = v_fa order by s.is_flagship desc limit 1;
        end case;
        -- the read, with her purse, her ledger and her events counted round it (F2_NO_REWARD); only this company's rows
        select p.ducats || ':' || (select count(*) from public.ledger l where l.player_id = v_a) || ':' || (select count(*) from public.events e where e.player_id = v_a)
          into v_before from public.players p where p.id = v_a;
        v_r := world.quests();
        v_r := world.quests();
        v_reads := v_reads + 2;
        if v_before is distinct from (select p.ducats || ':' || (select count(*) from public.ledger l where l.player_id = v_a) || ':' || (select count(*) from public.events e where e.player_id = v_a)
                                        from public.players p where p.id = v_a) then
          raise exception 'PROOF 289 FAIL: at % (pass %) reading the chain moved her purse, her ledger or her events', v_at, v_pass;
        end if;
        v_seen := v_seen || jsonb_build_object(v_pass || ':' || v_at, v_r->'steps');
      end loop;
      raise exception using errcode = 'ZX289', message = 'BACK';
    exception when sqlstate 'ZX289' then
      v_lived := v_lived + 1;
    end;
  end loop;
  if v_lived <> 2 or (select array_agg(q.id order by q.ord) from public.quest_chain() q) <> v_now
     or exists (select 1 from public.players p where p.company_name = 'Casa Prova 289') then
    raise exception 'PROOF 289 FAIL: the walk did not run twice to its end, or left the old order or its company behind';
  end if;

  -- ── THE PLACES, ONE BY ONE ──
  for v_i in 1..cardinality(c_walk) loop
    v_at := c_walk[v_i];
    w := v_seen->('1:' || v_at);
    n := v_seen->('2:' || v_at);
    if w is null or n is null then
      raise exception 'PROOF 289 FAIL: the place % was not read in both passes', v_at;
    end if;
    select array_agg(s->>'id' order by s->>'id') filter (where (s->>'done')::boolean) into w_done from jsonb_array_elements(w) s;
    select array_agg(s->>'id' order by s->>'id') filter (where (s->>'done')::boolean) into n_done from jsonb_array_elements(n) s;
    -- where she stands: the first step not done, and its place among the nine (1 to 9; 0 = the chain is over)
    select q.id, q.place into w_at, w_place from (select s->>'id' as id, (s->>'done')::boolean as done, row_number() over (order by (s->>'ord')::int) as place from jsonb_array_elements(w) s) q where not q.done order by q.place limit 1;
    select q.id, q.place into n_at, n_place from (select s->>'id' as id, (s->>'done')::boolean as done, row_number() over (order by (s->>'ord')::int) as place from jsonb_array_elements(n) s) q where not q.done order by q.place limit 1;
    w_at := coalesce(w_at, ''); n_at := coalesce(n_at, ''); w_place := coalesce(w_place, 0); n_place := coalesce(n_place, 0);

    -- NOTHING BACK: the same steps done under both orders, as many as the walk says, and never fewer than at the place before
    if w_done is distinct from n_done or cardinality(n_done) <> c_done[v_i] then
      raise exception 'PROOF 289 FAIL: at % a step''s done changed with the order: was %, is % (% expected)', v_at, w_done, n_done, c_done[v_i];
    end if;
    if v_at not like 'f2@%' and cardinality(n_done) < v_last then
      raise exception 'PROOF 289 FAIL: at % she has fewer steps done (%) than a place earlier (%)', v_at, cardinality(n_done), v_last;
    end if;
    if v_at not like 'f2@%' then v_last := cardinality(n_done); end if;
    -- WHERE SHE STANDS
    if w_at <> c_stood[v_i] or n_at <> c_stands[v_i] or w_place <> c_wplace[v_i] or n_place <> c_nplace[v_i] then
      raise exception 'PROOF 289 FAIL: at %: was % (place %), is % (place %); expected % (%) and % (%)', v_at, w_at, w_place, n_at, n_place, c_stood[v_i], c_wplace[v_i], c_stands[v_i], c_nplace[v_i];
    end if;
  end loop;
  raise notice 'PASS: F2_SAME_PLACE - before her route is planned (at sail, prices, plan_route) and at Week''s end she stands at the same step at the same place under both orders';
  raise notice 'PASS: F2_MOVED - one fleet, her route planned: she stands at Second fleet, place 6 (was Store goods at 6, Repeat at 7, or Second fleet at 8); every step she had done is still done';
  raise notice 'PASS: F2_TWO_FLEETS - a second fleet already: she stands where she stood (Store goods, Repeat, Week''s end), one place later in the list, with the same steps done';
  raise notice 'PASS: F2_NOTHING_BACK - % places, each read under the old order and the new: the same steps done at every one, never fewer along the walk', cardinality(c_walk);

  -- ── F2_NO_REWARD ──
  if (select p.provolatile from pg_proc p where p.oid = 'world.quests()'::regprocedure) <> 's' then
    raise exception 'PROOF 289 FAIL: world.quests is not STABLE: a step could write or pay';
  end if;
  select string_agg(nn.nspname || '.' || p.proname, ', ') into v_code
    from pg_proc p join pg_namespace nn on nn.oid = p.pronamespace
   where nn.nspname in ('public', 'cmd', 'world', 'voyage') and p.prosrc ~ 'quest_chain\s*\(' and p.oid <> 'world.quests()'::regprocedure;
  if v_code is not null then
    raise exception 'PROOF 289 FAIL: a function besides world.quests reads the chain (%): if it pays on a step, moving a step can skip or repeat the pay. Prove it here.', v_code;
  end if;
  raise notice 'PASS: F2_NO_REWARD - world.quests is STABLE and the only reader of the chain; % reads over both orders moved no coin, no ledger row and no event of hers', v_reads;
end $p$;
