-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 256 - BEST MOVE BY THE REAL HOUR  (migration 0552; owner row 402, docs/design/gameplay-2026-12-07/player-run.md problems 5 and 6)
--
--   A company where a new house founds (Lisbon), manned, the switches as prod has them (the day's figure lit: jobs_wait_enabled), the board's
--   clock and world.best_sales' clock off; a house's contract to take posted where she lies. Its own company; rolled back by proof.mjs.
--
-- @pass BH_HOUR    every trade card's coin an hour is its own profit x 3600 over its own seconds (not the day's figure of public.cards_fit), there are cards, and the moves stand in the one order
-- @pass BH_LOCK    the contract to take is offered with what it locks (needs.collateral) and its coin an hour over the whole trip's seconds
-- @pass BH_CREW    one man short (the sail refuses E_CREW_SHORT): no trade card and no contract to take for her, world.best_sales not asked, `unfit` names her with the sail's own refusal
-- @pass BH_HULL    her flagship's hull at nought: the same on E_FLAGSHIP_DISABLED; manned and whole again the cards are back and `unfit` is empty
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
do $p$
declare
  c_uid constant uuid := '00000000-0552-4000-8000-0000000002a1';
  v_a uuid; v_fa uuid; v_here uuid; v_c uuid; v_b jsonb; v_b2 jsonb; v_card jsonb; v_def text; v_kc int; v_day int; v_calls bigint; v_calls2 bigint;
begin
  perform set_config('track_functions', 'all', true);
  update public.world_config set value = 'true'::jsonb
   where key in ('sea_courses_enabled', 'hq_board_enabled', 'fleet_jobs_enabled', 'jobs_wait_enabled', 'contracts_enabled');
  update public.world_config set value = '3600000'::jsonb where key = 'hq_board_budget_ms';
  v_def := replace(pg_get_functiondef('world.best_sales(uuid,uuid)'::regprocedure), E'\r', '');
  execute replace(v_def, $b$c_budget  constant interval := interval '2.5 seconds';$b$, $b$c_budget  constant interval := interval '1 hour';$b$);
  v_a := public.new_house(c_uid, 'Casa Hora 256', 'PRT');
  select f.id, f.port_id into v_fa, v_here from public.fleets f where f.player_id = v_a;
  update public.ships s set crew = c.crew_required from public.ship_classes c where c.id = s.class_id and s.fleet_id = v_fa;
  update public.players p set ducats = 50000 where p.id = v_a;
  select public.courier_post('house', h.player_id, v_here, r.port_id, g.id, 5, 800, 4000, 86400, now()) into v_c
    from (select hh.player_id from public.npc_houses hh join public.players pp on pp.id = hh.player_id order by pp.ducats desc, hh.roster_ord limit 1) h
   cross join (select g0.id from public.port_offered_goods(v_here) o join public.goods g0 on g0.id = o.good_id where g0.bulk > 0 order by g0.bulk, g0.code limit 1) g
   cross join (select rr.port_id from voyage.reach_from(v_here) rr join public.ports p on p.id = rr.port_id and p.kind = 'HARBOUR'
                where rr.nm between 100 and 600 and public.sea_course(v_here, rr.port_id) is not null order by rr.nm, rr.code limit 1) r;
  if v_c is null then
    raise exception 'PROOF 256 FAIL: the scene could post no contract (no house, no good or no harbour)';
  end if;
  perform cmd.assume_identity(c_uid);
  perform world.fleets();

  -- BH_HOUR
  v_b := public.hq_board_for(v_a);
  select count(*) into v_kc from jsonb_array_elements(v_b->'moves') m where m->>'kind' = 'trade';
  -- what the day's figure would have said of the same sales (public.cards_fit's, as the board read it before 0552): how many cards it differs on
  select count(*) into v_day
    from jsonb_array_elements(public.cards_fit(v_a, v_fa, v_here, world.best_sales(v_fa, v_here)->'goods', 3, true)) c
   where (c->>'per_hour')::numeric is distinct from round((c->>'profit')::numeric * 3600 / greatest((c->>'seconds')::numeric, 1));
  if v_kc < 1
     or exists (select 1 from jsonb_array_elements(v_b->'moves') m
                 where m->>'kind' = 'trade'
                   and (jsonb_typeof(m->'score') <> 'number' or (m->>'seconds')::numeric < 1 or (m->>'profit')::numeric <= 0
                        or (m->>'score')::numeric <> round((m->>'profit')::numeric * 3600 / (m->>'seconds')::numeric)))
     or (v_b->'moves') is distinct from (select jsonb_agg(m.e order by (m.e->>'band')::int, (m.e->>'score')::numeric desc nulls last,
                                                                     (m.e->>'profit')::numeric desc nulls last, m.e->>'id')
                                           from jsonb_array_elements(v_b->'moves') m(e))
     or v_b->'unfit' is distinct from '[]'::jsonb then
    raise exception 'BH_HOUR: no trade card, a card''s coin an hour is not its trip''s, the order is not the one rule, or she is called unfit: %', left(v_b::text, 1200);
  end if;
  raise notice 'PASS: BH_HOUR — % trade cards, each its profit x 3600 over its seconds: % (the day''s figure differs on % of them)', v_kc,
    (select string_agg(format('%s to %s +%s in %s s = %s an hour', m #>> '{needs,good}', m #>> '{needs,to}', m->>'profit', m->>'seconds', m->>'score'), '; ')
       from jsonb_array_elements(v_b->'moves') m where m->>'kind' = 'trade'), v_day;

  -- BH_LOCK
  select m into v_card from jsonb_array_elements(v_b->'moves') m
   where m #>> '{act,rpc}' = 'cmd.take_contract' and (m #>> '{act,args,contract}')::uuid = v_c and (m->>'fleet')::uuid = v_fa;
  if v_card is null or (v_card #>> '{needs,collateral}')::bigint <> 4000 or (v_card->>'profit')::bigint <> 800 or (v_card->>'seconds')::numeric < 1
     or abs((v_card->>'score')::numeric - 800 * 3600 / (v_card->>'seconds')::numeric) > 1 + (v_card->>'score')::numeric * 0.01 then
    raise exception 'BH_LOCK: the contract to take is not offered with what it locks and its coin an hour: %', left(coalesce(v_card, v_b->'moves')::text, 900);
  end if;
  raise notice 'PASS: BH_LOCK — the contract: +% in % s (% an hour), locks %', v_card->>'profit', v_card->>'seconds', v_card->>'score', v_card #>> '{needs,collateral}';

  -- BH_CREW
  update public.ships s set crew = c.crew_required - 1 from public.ship_classes c where c.id = s.class_id and s.fleet_id = v_fa and s.is_flagship;
  v_calls := coalesce((select sum(f.calls) from pg_stat_xact_user_functions f where f.schemaname = 'world' and f.funcname = 'best_sales'), 0);
  v_b2 := public.hq_board_for(v_a);
  v_calls2 := coalesce((select sum(f.calls) from pg_stat_xact_user_functions f where f.schemaname = 'world' and f.funcname = 'best_sales'), 0);
  if exists (select 1 from jsonb_array_elements(v_b2->'moves') m where (m->>'fleet')::uuid = v_fa and (m->>'kind' = 'trade' or m #>> '{act,rpc}' = 'cmd.take_contract'))
     or v_calls2 <> v_calls
     or jsonb_array_length(v_b2->'unfit') <> 1 or (v_b2 #>> '{unfit,0,fleet}')::uuid <> v_fa or v_b2 #>> '{unfit,0,code}' <> 'E_CREW_SHORT'
     or v_b2 #>> '{unfit,0,fleet_name}' is null or v_b2 #>> '{unfit,0,at}' <> 'LIS'
     or (v_b2 #> '{unfit,0}') - 'fleet' - 'fleet_name' - 'at' is distinct from public.fleet_unfit(v_fa)
     or (v_b2 #>> '{unfit,0,figures,need}')::numeric - (v_b2 #>> '{unfit,0,figures,have}')::numeric <> 1
     or voyage.sail_refusal(v_fa, null, null, 10)->>'code' is distinct from 'E_CREW_SHORT' then
    raise exception 'BH_CREW: one man short, the board offers her a trip, priced her, or does not name her with the sail''s refusal: %', left(v_b2::text, 1200);
  end if;
  raise notice 'PASS: BH_CREW — one man short: no trade card, no contract to take, world.best_sales not asked; unfit: % (%)', v_b2 #>> '{unfit,0,code}', v_b2 #>> '{unfit,0,sentence}';

  -- BH_HULL
  update public.ships s set crew = c.crew_required, durability = 0 from public.ship_classes c where c.id = s.class_id and s.fleet_id = v_fa and s.is_flagship;
  v_b2 := public.hq_board_for(v_a);
  if exists (select 1 from jsonb_array_elements(v_b2->'moves') m where (m->>'fleet')::uuid = v_fa and (m->>'kind' = 'trade' or m #>> '{act,rpc}' = 'cmd.take_contract'))
     or jsonb_array_length(v_b2->'unfit') <> 1 or v_b2 #>> '{unfit,0,code}' <> 'E_FLAGSHIP_DISABLED' then
    raise exception 'BH_HULL: her flagship''s hull at nought, the board offers her a trip or does not name her: %', left(v_b2::text, 1200);
  end if;
  update public.ships s set durability = c.durability from public.ship_classes c where c.id = s.class_id and s.fleet_id = v_fa and s.is_flagship;
  v_b2 := public.hq_board_for(v_a);
  if v_b2->'unfit' is distinct from '[]'::jsonb
     or (select count(*) from jsonb_array_elements(v_b2->'moves') m where m->>'kind' = 'trade') <> v_kc
     or not exists (select 1 from jsonb_array_elements(v_b2->'moves') m where m #>> '{act,rpc}' = 'cmd.take_contract' and (m #>> '{act,args,contract}')::uuid = v_c) then
    raise exception 'BH_HULL: manned and whole again, the cards are not back or she is still called unfit: %', left(v_b2::text, 1200);
  end if;
  raise notice 'PASS: BH_HULL — hull at nought: no trip, E_FLAGSHIP_DISABLED; manned and whole again: % trade cards and the contract, unfit empty', v_kc;
end $p$;
