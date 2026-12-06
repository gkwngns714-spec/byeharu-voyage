-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 251 - HER CAPTAINS ARE ASKED ONCE A KIND OF GOOD  (migration 0547; docs/dev-log/2026-12-06-reads-fast-2.md)
--
--   A company at Lisbon with a Purser seated who plies Crafts (past level 1), the switches as prod has them. Every answer and the calls it makes
--   (pg_stat_xact_user_functions, this transaction alone) are read with 0547's bodies, then 0547's hunks are put back (text for text, each found once)
--   and everything is read again: the same answers, and 0547's bodies ask her captains less. Its own company; rolled back by proof.mjs.
--
-- @pass HC_SAME    her Best read (clock off) at Lisbon, world.fleets, world.crew_bonuses, every fleet effect and every Lisbon good's share answer as before
-- @pass HC_KIND    public.crew_pct 'category_spread' for a good no trader of hers plies (and for no good) builds no public.crew_terms (before: one)
-- @pass HC_FEWER   her Best read builds fewer public.crew_terms (one world.spread_purser a category); world.crew_bonuses asks public.crew_pct once an effect
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
do $p$
declare
  v_a uuid; v_fa uuid; v_sh uuid; v_r jsonb; v_def text; x record; v_fn text;
  v_ans jsonb := '{}'::jsonb; v_cnt jsonb := '{}'::jsonb; v_k int; v_s text; v_c0 bigint; v_p0 bigint; v_b0 bigint;
  v_lis uuid := (select id from public.ports where code = 'LIS' and kind = 'HARBOUR');
  v_other uuid;   -- a good Lisbon sells that no trader of hers plies
begin
  perform set_config('track_functions', 'all', true);
  update public.world_config set value = 'true'::jsonb where key in ('sea_conditions_bite', 'sea_courses_enabled', 'hq_board_enabled', 'fleet_jobs_enabled', 'levels_bite', 'crew_bite');
  update public.world_config set value = '1'::jsonb where key = 'seas_open_rung';
  v_def := replace(pg_get_functiondef('world.best_sales(uuid,uuid)'::regprocedure), E'\r', '');
  execute replace(v_def, $b$c_budget  constant interval := interval '2.5 seconds';$b$, $b$c_budget  constant interval := interval '1 hour';$b$);
  v_a := public.new_house('00000000-0547-4000-8000-0000000002a1', 'Casa Bolsa 251', 'PRT');
  select id into v_fa from public.fleets where player_id = v_a;
  select s.id into v_sh from public.ships s where s.fleet_id = v_fa order by s.is_flagship desc, s.id limit 1;
  update public.ships s set crew = c.crew_required from public.ship_classes c where c.id = s.class_id and s.fleet_id = v_fa;
  update public.players set ducats = 50000 where id = v_a;
  v_r := public.sign_officer(v_a, 'BARROS', null);
  if not exists (select 1 from public.captain_seats cs join public.player_officers po on po.id = cs.player_officer_id where po.player_id = v_a) then
    v_r := public.seat_captain_for(v_a, 'BARROS', v_sh, 1);
  end if;
  insert into public.captain_active (player_officer_id, trait)
  select po.id, t.trait from public.player_officers po join public.officers o on o.id = po.officer_id and o.code = 'BARROS'
   cross join (values ('PURSER'), ('CRAFTS_TRADER')) t(trait) where po.player_id = v_a
  on conflict do nothing;
  update public.captain_xp cx set exploration = public.level_points(10), trading = public.level_points(10), combat = public.level_points(10)
   where cx.player_officer_id in (select po.id from public.player_officers po where po.player_id = v_a);
  select g.id into v_other from public.port_goods pg join public.goods g on g.id = pg.good_id
   where pg.port_id = v_lis and g.category <> 'crafts' order by g.code limit 1;
  perform cmd.assume_identity('00000000-0547-4000-8000-0000000002a1');
  perform world.fleets();   -- settled and wound once, before anything is compared
  perform world.best_sales(v_fa, v_lis);   -- warm

  for v_k in 0 .. 1 loop
    v_s := case v_k when 0 then 'new' else 'old' end;
    v_ans := v_ans || jsonb_build_object(v_s, jsonb_build_object(
      'crew_pct', (select string_agg(e.code || '=' || public.crew_pct(v_fa, null, e.code), ',' order by e.code) from public.crew_effects e where e.scope = 'fleet'),
      'purser', (select string_agg(g.code || '=' || world.spread_purser(v_fa, g.id) || '/' || public.crew_pct(v_fa, null, 'category_spread', g.id), ',' order by g.code)
                   from public.port_goods pg join public.goods g on g.id = pg.good_id where pg.port_id = v_lis),
      'bonuses', world.crew_bonuses(v_fa)::text, 'fleets', world.fleets()::text));
    -- the calls: crew_terms of one 'category_spread' read for a good she does not ply, and for none
    select coalesce(sum(calls) filter (where funcname = 'crew_terms'), 0) into v_c0 from pg_stat_xact_user_functions;
    perform public.crew_pct(v_fa, null, 'category_spread', v_other);
    perform public.crew_pct(v_fa, null, 'category_spread', null);
    v_cnt := v_cnt || jsonb_build_object(v_s || '_kind', (select coalesce(sum(calls) filter (where funcname = 'crew_terms'), 0) - v_c0 from pg_stat_xact_user_functions));
    -- crew_bonuses: its crew_pct calls
    select coalesce(sum(calls) filter (where funcname = 'crew_pct'), 0) into v_p0 from pg_stat_xact_user_functions;
    perform world.crew_bonuses(v_fa);
    v_cnt := v_cnt || jsonb_build_object(v_s || '_bonus_pct', (select coalesce(sum(calls) filter (where funcname = 'crew_pct'), 0) - v_p0 from pg_stat_xact_user_functions));
    -- her Best read: its crew_terms and world.spread_purser calls
    select coalesce(sum(calls) filter (where funcname = 'crew_terms'), 0), coalesce(sum(calls) filter (where funcname = 'spread_purser'), 0) into v_c0, v_b0 from pg_stat_xact_user_functions;
    v_ans := jsonb_set(v_ans, array[v_s, 'best'], to_jsonb(world.best_sales(v_fa, v_lis)::text));
    v_cnt := v_cnt || jsonb_build_object(v_s || '_best_terms', (select coalesce(sum(calls) filter (where funcname = 'crew_terms'), 0) - v_c0 from pg_stat_xact_user_functions),
                                         v_s || '_best_purser', (select coalesce(sum(calls) filter (where funcname = 'spread_purser'), 0) - v_b0 from pg_stat_xact_user_functions));
    exit when v_k = 1;

    -- 0547's hunks put back (NEW -> OLD, the migration's texts word for word)
    for x in select * from (values
      ('public.crew_pct(uuid,uuid,text,uuid,timestamp with time zone)',
$h$                and (exists (select 1 from public.captain_active ca
                               join public.trait_effects te on te.trait = ca.trait and te.effect = p_effect
                              where ca.player_officer_id = po.id
                                and (p_effect <> 'category_spread'
                                     or exists (select 1 from public.traits tr join public.goods g on g.category = tr.goods where tr.code = te.trait and g.id = p_good)))
                     or exists (select 1 from public.captain_job j
                                  join public.trait_effects te on te.trait = j.job and te.effect = p_effect
                                 where j.officer_id = po.officer_id
                                   and (p_effect <> 'category_spread'
                                        or exists (select 1 from public.traits tr join public.goods g on g.category = tr.goods where tr.code = te.trait and g.id = p_good))))) then
  -- 0547: a category_spread term counts only where its trait plies THIS good's category (the sum's own filter, below): a trader of another category
  -- (or no good asked) is no term, and crew_terms is not built for it
$h$,
$h$                and (exists (select 1 from public.captain_active ca
                               join public.trait_effects te on te.trait = ca.trait and te.effect = p_effect
                              where ca.player_officer_id = po.id)
                     or exists (select 1 from public.captain_job j
                                  join public.trait_effects te on te.trait = j.job and te.effect = p_effect
                                 where j.officer_id = po.officer_id))) then
$h$),
      ('world.board_sell_memo(uuid,uuid,jsonb,jsonb)',
$h$  -- 0547: HER CAPTAINS' SHARE ONCE A CATEGORY A READ. world.spread_purser reads the good only through its category (public.crew_pct's category_spread
  -- filter): a good of a category an earlier good of this read asked takes its answer from the memo ('p'); else it is asked here, and handed on
  v_cat     text := (select g0.category from public.goods g0 where g0.id = p_good);
  v_purser  numeric := coalesce((v_memo->'p'->>v_cat)::numeric, world.spread_purser(p_fleet, p_good));
$h$,
$h$  v_purser  numeric := world.spread_purser(p_fleet, p_good);
$h$),
      ('world.board_sell_memo(uuid,uuid,jsonb,jsonb)',
$h$  o_memo := v_memo || jsonb_build_object('q', (v_memo->'q') || (v_new->'q'), 'f', (v_memo->'f') || (v_new->'f'), 't', (v_memo->'t') || (v_new->'t'))
            || case when v_cat is null then '{}'::jsonb
                    else jsonb_build_object('p', coalesce(v_memo->'p', '{}'::jsonb) || jsonb_build_object(v_cat, v_purser::text)) end;   -- 0547
$h$,
$h$  o_memo := v_memo || jsonb_build_object('q', (v_memo->'q') || (v_new->'q'), 'f', (v_memo->'f') || (v_new->'f'), 't', (v_memo->'t') || (v_new->'t'));
$h$),
      ('world.crew_bonuses(uuid)',
$h$                 'effect', ce.code, 'pct', round(cp.v * 100, 2),
                 'line', public.trait_effect_words(ce.words, cp.v * 100, null))
                 order by ce.ord), '[]'::jsonb)
                from (select ce.* from public.crew_effects ce
                       where ce.scope = 'fleet' and ce.code in (select x.effect from public.crew_terms(p_fleet) x where x.value_pct > 0) offset 0) ce
               -- 0547: public.crew_pct asked once an effect (the per cent and the words read the one answer), and only for the effects listed
               cross join lateral (select public.crew_pct(p_fleet, null, ce.code) as v offset 0) cp))
$h$,
$h$                 'effect', ce.code, 'pct', round(public.crew_pct(p_fleet, null, ce.code) * 100, 2),
                 'line', public.trait_effect_words(ce.words, public.crew_pct(p_fleet, null, ce.code) * 100, null))
                 order by ce.ord), '[]'::jsonb)
                from public.crew_effects ce
               where ce.scope = 'fleet' and ce.code in (select x.effect from public.crew_terms(p_fleet) x where x.value_pct > 0)))
$h$)) h(fn, new, old) loop
      v_def := replace(pg_get_functiondef(x.fn::regprocedure), E'\r', '');
      if (length(v_def) - length(replace(v_def, x.new, ''))) / length(x.new) <> 1 then
        raise exception 'PROOF 251 FAIL: a 0547 hunk of % is not in the live body once', x.fn;
      end if;
      execute replace(v_def, x.new, x.old);
    end loop;
  end loop;

  -- ── HC_SAME ──
  select string_agg(k, ', ') into v_s from jsonb_object_keys(v_ans->'new') k where (v_ans->'new'->k) is distinct from (v_ans->'old'->k) or (v_ans->'new'->k) is null;
  if v_s is not null or (select count(*) from jsonb_object_keys(v_ans->'new')) <> 5
     or (select count(*) from jsonb_array_elements((v_ans->'new'->>'best')::jsonb->'goods') g where g->>'port' is not null) < 1 then
    raise exception 'PROOF 251 FAIL: an answer moved, or her Best read priced nothing: %', coalesce(v_s, '-');
  end if;
  raise notice 'PASS: HC_SAME - her Best read (% priced goods), world.fleets, world.crew_bonuses, every fleet effect and every Lisbon good''s share the same as 0546''s',
    (select count(*) from jsonb_array_elements((v_ans->'new'->>'best')::jsonb->'goods') g where g->>'port' is not null);

  -- ── HC_KIND ──
  if (v_cnt->>'new_kind')::int <> 0 or (v_cnt->>'old_kind')::int < 1 then
    raise exception 'PROOF 251 FAIL: category_spread for a good she does not ply and for none built % crew_terms (0546: %)', v_cnt->>'new_kind', v_cnt->>'old_kind';
  end if;
  raise notice 'PASS: HC_KIND - category_spread for a good she does not ply and for none: public.crew_terms % -> %', v_cnt->>'old_kind', v_cnt->>'new_kind';

  -- ── HC_FEWER ──
  if (v_cnt->>'new_best_terms')::int >= (v_cnt->>'old_best_terms')::int or (v_cnt->>'new_best_purser')::int >= (v_cnt->>'old_best_purser')::int
     or (v_cnt->>'new_bonus_pct')::int * 2 > (v_cnt->>'old_bonus_pct')::int then
    raise exception 'PROOF 251 FAIL: not fewer: %', v_cnt;
  end if;
  raise notice 'PASS: HC_FEWER - her Best read: public.crew_terms % -> %, world.spread_purser % -> %; world.crew_bonuses: public.crew_pct % -> %',
    v_cnt->>'old_best_terms', v_cnt->>'new_best_terms', v_cnt->>'old_best_purser', v_cnt->>'new_best_purser', v_cnt->>'old_bonus_pct', v_cnt->>'new_bonus_pct';
end $p$;
