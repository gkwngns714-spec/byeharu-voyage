-- ═══════════════════════════════════════════════════════════════════════════════
-- PROOF 255 - A PLAN THAT CANNOT SAIL BUYS NOTHING  (migration 0555; owner row 402, docs/design/gameplay-2026-12-07/player-run.md problem 3)
--
--   A company where a new house founds, as a player lives Trade's Buy & sell: BUY / SAIL / SELL through cmd.issue_lines, as her. Its own
--   company; rolled back by proof.mjs.
--
-- @pass BS_WHOLE   one man short, Buy & sell is refused whole on the sail's own refusal (E_CREW_SHORT, line 2, the crew's figures, a fix), seven presses in a row:
--                  purse, cargo, the quay's stock, her orders, her events, her ledger and her fleet's version are as before the press
-- @pass BS_HIRE    the purse still pays the hire the refusal names; manned, the same press buys and she sails, the SELL waiting behind
-- @pass BS_LONE    a lone SAIL refused (nothing bought before it) stands failed in her queue with its reason, as before 0555
-- ═══════════════════════════════════════════════════════════════════════════════
do $p$
declare
  c_uid constant uuid := '00000000-0555-4000-8000-0000000002a1';
  v_p uuid; v_f uuid; v_here uuid; v_dest uuid; v_dcode text; v_good text; v_gid uuid; v_path jsonb; v_plan jsonb; v_r jsonb;
  v_s0 text; v_s1 text; v_purse bigint;
begin
  v_p := public.new_house(c_uid, 'Casa Compra 255', 'PRT');
  select f.id, f.port_id into v_f, v_here from public.fleets f where f.player_id = v_p;
  perform cmd.assume_identity(c_uid);
  select g.code, g.id into v_good, v_gid from public.goods g
   where public.port_offers(v_here, g.id) and (public.fleet_buy_capacity(v_f, g.id)->>'max_qty')::numeric >= 5 order by g.code limit 1;
  select p.id, p.code, public.sea_course(v_here, p.id) into v_dest, v_dcode, v_path from public.ports p
   where p.kind = 'HARBOUR' and p.code in ('SET', 'CAD', 'OPO', 'FAO') and p.id <> v_here and public.sea_course(v_here, p.id) is not null
   order by p.code desc limit 1;
  if v_good is null or v_dest is null then
    raise exception 'PROOF 255 FAIL: the scene has no good to buy or no harbour to sail to';
  end if;
  v_plan := jsonb_build_array(jsonb_build_object('text', format('BUY %s 5', v_good)),
                              jsonb_build_object('text', 'SAIL ' || v_dcode, 'path', v_path),
                              jsonb_build_object('text', format('SELL %s ALL', v_good)));
  update public.ships s set crew = c.crew_required - 1 from public.ship_classes c where c.id = s.class_id and s.fleet_id = v_f;

  -- BS_LONE (taken back by its own sub-transaction)
  begin
    v_r := cmd.issue_lines(v_f, jsonb_build_array(v_plan->1), null);
    if (v_r->>'ok')::boolean is not true or v_r #>> '{orders,0,status}' is distinct from 'failed'
       or (select count(*) from jsonb_array_elements(cmd.queue(v_f)) q where q->>'status' = 'failed' and q->>'error_code' = 'E_CREW_SHORT') <> 1 then
      raise exception 'BS_LONE: a lone refused SAIL does not stand failed in her queue: %', left(v_r::text, 500);
    end if;
    raise exception using errcode = 'ZY255', message = 'LONE_ROLLBACK_255';
  exception when sqlstate 'ZY255' then null;
  end;
  raise notice 'PASS: BS_LONE — a lone SAIL refused for crew stands failed in her queue (E_CREW_SHORT), ok as before';

  -- BS_WHOLE: seven presses, as the play test
  select concat_ws('|', (select p.ducats from public.players p where p.id = v_p), coalesce(public.fleet_cargo_qty(v_f, v_good), 0),
                   (select f.version || ':' || f.status from public.fleets f where f.id = v_f),
                   (select count(*) from public.orders o where o.fleet_id = v_f), (select count(*) from public.events e where e.player_id = v_p),
                   (select count(*) from public.ledger l where l.player_id = v_p),
                   (select pg.stock::text || ':' || pg.demand::text from public.port_goods pg where pg.port_id = v_here and pg.good_id = v_gid))
    into v_s0;
  for i in 1 .. 7 loop
    v_r := cmd.issue_lines(v_f, v_plan, (select f.version from public.fleets f where f.id = v_f));
    if (v_r->>'ok')::boolean is not false or v_r->>'error_code' is distinct from 'E_CREW_SHORT' or (v_r->>'line')::int is distinct from 2
       or v_r->>'error_message' not like 'Crew % / %' or v_r #>> '{figures,unit}' is distinct from 'crew'
       or (v_r #>> '{figures,have}')::numeric >= (v_r #>> '{figures,need}')::numeric
       or not exists (select 1 from jsonb_array_elements_text(v_r->'fixes') x where x like 'HIRE %') or jsonb_array_length(v_r->'queue') <> 0 then
      raise exception 'BS_WHOLE: press % was not refused whole on the sail''s refusal: %', i, left(v_r::text, 600);
    end if;
  end loop;
  select concat_ws('|', (select p.ducats from public.players p where p.id = v_p), coalesce(public.fleet_cargo_qty(v_f, v_good), 0),
                   (select f.version || ':' || f.status from public.fleets f where f.id = v_f),
                   (select count(*) from public.orders o where o.fleet_id = v_f), (select count(*) from public.events e where e.player_id = v_p),
                   (select count(*) from public.ledger l where l.player_id = v_p),
                   (select pg.stock::text || ':' || pg.demand::text from public.port_goods pg where pg.port_id = v_here and pg.good_id = v_gid))
    into v_s1;
  if v_s1 is distinct from v_s0 or v_s0 is null then
    raise exception 'BS_WHOLE: seven refused presses left something behind: before % / after %', v_s0, v_s1;
  end if;
  raise notice 'PASS: BS_WHOLE — seven Buy & sell presses one man short: each refused whole (E_CREW_SHORT, line 2, "%"), nothing bought, state %', v_r->>'error_message', v_s1;

  -- BS_HIRE: the hire is paid, then the same press buys and sails
  select ducats into v_purse from public.players where id = v_p;
  v_r := cmd.issue(v_f, 'HIRE 1', null, null);
  if (v_r->>'ok')::boolean is not true or public.fleet_unfit(v_f) is not null then
    raise exception 'BS_HIRE: the hire did not man her: % / %', left(v_r::text, 300), public.fleet_unfit(v_f);
  end if;
  v_r := cmd.issue_lines(v_f, v_plan, (select f.version from public.fleets f where f.id = v_f));
  if (v_r->>'ok')::boolean is not true or v_r #>> '{orders,0,status}' is distinct from 'done' or v_r #>> '{orders,1,status}' is distinct from 'done'
     or v_r #>> '{orders,2,status}' is distinct from 'pending' or (select f.status from public.fleets f where f.id = v_f) <> 'SAILING'
     or coalesce(public.fleet_cargo_qty(v_f, v_good), 0) < 5 or (select ducats from public.players where id = v_p) >= v_purse then
    raise exception 'BS_HIRE: manned, Buy & sell did not buy and sail: %', left(v_r::text, 600);
  end if;
  raise notice 'PASS: BS_HIRE — one man hired, the same press bought 5 % and she sails to %, the SELL waiting', v_good, v_dcode;
end $p$;
