-- ═══════════════════════════════════════════════════════════════════════════════
-- PROOF 269 - ONE PRESS MAKES HER READY, AND A TRIP SAYS ITS DANGER  (migration 0566; owner row 406,
--   docs/design/ux-convenience-2026-12-07/PLAN.md Leg 4 "One Send, Make ready")
--
--   A company where a new house founds, as a player will live the Send sheet's Make ready: a fleet short of hands, her casks drawn
--   down and a hull damaged, made ready through cmd.make_ready, as her. Its own company; rolled back by proof.mjs.
--
-- @pass MR_BILL    the dry run is the bill: crew, supplies and repair, each with its price, the total their sum, the purse after
--                  the purse less the total; nothing moved (purse, ships, events, ledger, orders, her version, the quay's hands)
-- @pass MR_PRESS   one press does what the bill said, to the coin: the hands signed on, the casks full, the hull whole, one HIRED,
--                  one PROVISIONED and one REPAIRING event, she lies REPAIRING, her version moved
-- @pass MR_SAME    each line is the verb's own answer: the price of every line equals the `cost` its own event carries (cmd.do_hire,
--                  cmd.do_provision, cmd.do_repair), and no order row was written
-- @pass MR_EACH    a purse that covers only the hands signs them on and keeps supplies and repair with E_INSUFFICIENT_FUNDS and
--                  their figures; one fix asked alone runs only that one
-- @pass MR_NONE    nothing due: ok, no line, nothing moved; a fleet in the yard is no fleet in port (all: none; named: E_NOT_DOCKED)
-- @pass MR_WHOLE   refused whole: a fleet not hers (E_NO_SUCH_FLEET), a fix word it does not know and no fix (E_PARSE)
-- @pass MR_RISK    world.course_risk answers public.hq_course_risk's own figures for the harbours named, and refuses 17
-- ═══════════════════════════════════════════════════════════════════════════════
do $p$
declare
  c_uid constant uuid := '00000000-0566-4000-8000-0000000002a1';
  v_p uuid; v_f uuid; v_here uuid; v_ship uuid; v_d jsonb; v_r jsonb; v_b jsonb; v_s0 text; v_s1 text;
  v_ver int; v_c1 bigint; v_c2 bigint; v_c3 bigint; v_codes text[]; v_took boolean := false;
begin
  v_p := public.new_house(c_uid, 'Casa Pronta 269', 'PRT');
  select f.id, f.port_id into v_f, v_here from public.fleets f where f.player_id = v_p;
  update public.players set ducats = 500000 where id = v_p;
  perform cmd.assume_identity(c_uid);
  select s.id into v_ship from public.ships s join public.ship_classes c on c.id = s.class_id
   where s.fleet_id = v_f and c.crew_required >= 3 order by s.is_flagship desc, s.id limit 1;
  update public.ships s set crew = c.crew_required - 2, water_t = s.water_t / 3, food_t = s.food_t / 3,
                            durability = (select b.durability from public.ship_base(s.id) b) * 0.7
    from public.ship_classes c where c.id = s.class_id and s.id = v_ship;
  if v_ship is null or public.fleet_crew_shortfall(v_f) <> 2 or not public.port_has_shipyard(v_here)
     or (select f.status from public.fleets f where f.id = v_f) <> 'DOCKED' then
    raise exception 'PROOF 269 FAIL: the scene has no docked fleet two hands short at a quay with a yard';
  end if;

  -- MR_BILL
  select concat_ws('|', (select ducats from public.players where id = v_p),
                   (select string_agg(concat_ws(':', s.crew, s.water_t, s.food_t, s.durability), ',' order by s.id) from public.ships s where s.fleet_id = v_f),
                   (select concat_ws(':', f.version, f.status) from public.fleets f where f.id = v_f),
                   (select count(*) from public.events e where e.player_id = v_p), (select count(*) from public.ledger l where l.player_id = v_p),
                   (select count(*) from public.orders o where o.fleet_id = v_f), (select pr.crew_pool from public.ports pr where pr.id = v_here))
    into v_s0;
  v_d := cmd.make_ready(v_f, null, true);
  select concat_ws('|', (select ducats from public.players where id = v_p),
                   (select string_agg(concat_ws(':', s.crew, s.water_t, s.food_t, s.durability), ',' order by s.id) from public.ships s where s.fleet_id = v_f),
                   (select concat_ws(':', f.version, f.status) from public.fleets f where f.id = v_f),
                   (select count(*) from public.events e where e.player_id = v_p), (select count(*) from public.ledger l where l.player_id = v_p),
                   (select count(*) from public.orders o where o.fleet_id = v_f), (select pr.crew_pool from public.ports pr where pr.id = v_here))
    into v_s1;
  v_c1 := (v_d #>> '{lines,0,cost}')::bigint; v_c2 := (v_d #>> '{lines,1,cost}')::bigint; v_c3 := (v_d #>> '{lines,2,cost}')::bigint;
  if (v_d->>'ok')::boolean is not true or (v_d->>'dry')::boolean is not true or jsonb_array_length(v_d->'lines') <> 3
     or v_d #>> '{lines,0,fix}' <> 'crew' or v_d #>> '{lines,1,fix}' <> 'supplies' or v_d #>> '{lines,2,fix}' <> 'repair'
     or exists (select 1 from jsonb_array_elements(v_d->'lines') l(e) where (l.e->>'ok')::boolean is not true or (l.e->>'cost')::bigint <= 0)
     or (v_d->>'total')::bigint <> v_c1 + v_c2 + v_c3 or (v_d #>> '{purse,after}')::bigint <> 500000 - (v_d->>'total')::bigint
     or v_s1 is distinct from v_s0 or v_s0 is null then
    raise exception 'MR_BILL: the dry run is not the bill, or it moved something: % (before % / after %)', left(v_d::text, 700), v_s0, v_s1;
  end if;
  raise notice 'PASS: MR_BILL — crew % + supplies % + repair % = %, purse 500000 -> %, nothing moved', v_c1, v_c2, v_c3, v_d->>'total', v_d #>> '{purse,after}';

  -- MR_EACH: a purse that covers only the hands (taken back); one fix asked alone
  begin
    update public.players set ducats = v_c1 where id = v_p;
    v_r := cmd.make_ready(v_f, null, false);
    if (v_r #>> '{lines,0,ok}')::boolean is not true or jsonb_array_length(v_r->'lines') <> 3
       or v_r #>> '{lines,1,error_code}' <> 'E_INSUFFICIENT_FUNDS' or v_r #>> '{lines,2,error_code}' <> 'E_INSUFFICIENT_FUNDS'
       or (v_r #>> '{lines,1,figures,have}')::numeric <> 0 or (v_r #>> '{lines,2,figures,need}')::numeric <> v_c3
       or (v_r->>'total')::bigint <> v_c1 or (select ducats from public.players where id = v_p) <> 0
       or public.fleet_crew_shortfall(v_f) <> 0 or (select f.status from public.fleets f where f.id = v_f) <> 'DOCKED' then
      raise exception 'MR_EACH: a purse that covers only the hands did not sign them on and keep the rest: %', left(v_r::text, 800);
    end if;
    v_b := v_r;
    raise exception using errcode = 'ZY269', message = 'BACK';
  exception when sqlstate 'ZY269' then v_took := true;
  end;
  v_r := cmd.make_ready(v_f, array['repair'], true);
  if not v_took or jsonb_array_length(v_r->'lines') <> 1 or v_r #>> '{lines,0,fix}' <> 'repair' or (v_r #>> '{lines,0,cost}')::bigint <> v_c3
     or (v_r->>'total')::bigint <> v_c3 then
    raise exception 'MR_EACH: [repair] alone did not ask only the yard: %', left(v_r::text, 500);
  end if;
  raise notice 'PASS: MR_EACH — a purse of % signs the hands on; supplies and repair stay with E_INSUFFICIENT_FUNDS (%); [repair] alone is one line of %',
    v_c1, v_b #>> '{lines,1,error_message}', v_c3;

  -- MR_PRESS + MR_SAME
  select f.version into v_ver from public.fleets f where f.id = v_f;
  v_r := cmd.make_ready(v_f, null, false);
  if (v_r->>'ok')::boolean is not true or (v_r->>'dry')::boolean is not false or (v_r->>'total')::bigint <> (v_d->>'total')::bigint
     or (v_r #>> '{lines,0,cost}')::bigint <> v_c1 or (v_r #>> '{lines,1,cost}')::bigint <> v_c2 or (v_r #>> '{lines,2,cost}')::bigint <> v_c3
     or (select ducats from public.players where id = v_p) <> 500000 - (v_d->>'total')::bigint
     or (v_r #>> '{purse,after}')::bigint <> (select ducats from public.players where id = v_p)
     or public.fleet_crew_shortfall(v_f) <> 0
     or exists (select 1 from public.fleet_repair_due(v_f, 100) d where d.points > 0)
     or (select f.status from public.fleets f where f.id = v_f) <> 'REPAIRING'
     or (select f.version from public.fleets f where f.id = v_f) <= v_ver then
    raise exception 'MR_PRESS: the press did not do what the bill said: % / bill %', left(v_r::text, 700), left(v_d::text, 500);
  end if;
  raise notice 'PASS: MR_PRESS — % paid, the bill''s total; no hand short, the hull whole, she lies REPAIRING, version % -> %',
    v_r->>'total', v_ver, (select f.version from public.fleets f where f.id = v_f);
  if (select count(*) from public.events e where e.player_id = v_p and e.kind in ('HIRED', 'PROVISIONED', 'REPAIRING')) <> 3
     or (select (e.payload->>'cost')::bigint from public.events e where e.player_id = v_p and e.kind = 'HIRED') <> v_c1
     or (select (e.payload->>'cost')::bigint from public.events e where e.player_id = v_p and e.kind = 'PROVISIONED') <> v_c2
     or (select (e.payload->>'cost')::bigint from public.events e where e.player_id = v_p and e.kind = 'REPAIRING') <> v_c3
     or (select count(*) from public.orders o where o.fleet_id = v_f) <> 0 then
    raise exception 'MR_SAME: a line''s price is not its own event''s cost, or an order row was written';
  end if;
  raise notice 'PASS: MR_SAME — HIRED %, PROVISIONED %, REPAIRING %: each line is its event''s cost; no order row', v_c1, v_c2, v_c3;

  -- MR_NONE
  select concat_ws('|', (select ducats from public.players where id = v_p), (select concat_ws(':', f.version, f.status) from public.fleets f where f.id = v_f),
                   (select count(*) from public.events e where e.player_id = v_p), (select count(*) from public.ledger l where l.player_id = v_p))
    into v_s0;
  v_r := cmd.make_ready(null, null, false);
  v_b := cmd.make_ready(v_f, null, false);
  select concat_ws('|', (select ducats from public.players where id = v_p), (select concat_ws(':', f.version, f.status) from public.fleets f where f.id = v_f),
                   (select count(*) from public.events e where e.player_id = v_p), (select count(*) from public.ledger l where l.player_id = v_p))
    into v_s1;
  if (v_r->>'ok')::boolean is not true or (v_r->>'fleets')::int <> 0 or jsonb_array_length(v_r->'lines') <> 0 or (v_r->>'total')::bigint <> 0
     or (v_b->>'ok')::boolean is not false or v_b->>'error_code' <> 'E_NOT_DOCKED' or v_s1 is distinct from v_s0 then
    raise exception 'MR_NONE: a fleet in the yard was made ready again, or something moved: all % / named % (% / %)', v_r, v_b, v_s0, v_s1;
  end if;
  -- out of the yard, whole: nothing is due
  update public.fleets set status = 'DOCKED', busy_until = null where id = v_f;
  v_r := cmd.make_ready(v_f, null, false);
  if (v_r->>'ok')::boolean is not true or (v_r->>'fleets')::int <> 1 or jsonb_array_length(v_r->'lines') <> 0
     or (select ducats from public.players where id = v_p) <> 500000 - (v_d->>'total')::bigint then
    raise exception 'MR_NONE: with nothing due the door did not answer no line: %', v_r;
  end if;
  raise notice 'PASS: MR_NONE — in the yard: all in port 0 fleets, named % (%); out of it, whole: ok, no line, nothing paid', v_b->>'error_code', v_b->>'error_message';

  -- MR_WHOLE
  v_r := cmd.make_ready(gen_random_uuid(), null, false);
  v_b := cmd.make_ready(v_f, array['crew', 'cannon'], false);
  v_d := cmd.make_ready(v_f, array[]::text[], true);
  if v_r->>'error_code' <> 'E_NO_SUCH_FLEET' or v_b->>'error_code' <> 'E_PARSE' or v_d->>'error_code' <> 'E_PARSE'
     or (v_r->>'ok')::boolean or (v_b->>'ok')::boolean or (v_d->>'ok')::boolean then
    raise exception 'MR_WHOLE: not refused whole: % / % / %', v_r, v_b, v_d;
  end if;
  raise notice 'PASS: MR_WHOLE — a fleet not hers %, an unknown fix word %, no fix %', v_r->>'error_code', v_b->>'error_code', v_d->>'error_code';

  -- MR_RISK
  select array_agg(q.code order by q.code) into v_codes from (select p.code from public.ports p where p.kind = 'HARBOUR' order by p.code limit 3) q;
  v_r := world.course_risk(v_codes);
  if v_r is distinct from public.hq_course_risk(v_codes) or (v_r->>'danger')::int not between 1 and 5 then
    raise exception 'MR_RISK: world.course_risk is not public.hq_course_risk''s answer: %', v_r;
  end if;
  begin
    perform world.course_risk((select array_agg('X' || g) from generate_series(1, 17) g));
    raise exception 'MR_RISK: 17 harbours were read';
  exception when others then
    if sqlerrm not like 'E_PARSE:%' then raise; end if;
  end;
  raise notice 'PASS: MR_RISK — % -> %; 17 harbours refused E_PARSE', v_codes, v_r;
end $p$;
