-- ═══════════════════════════════════════════════════════════════════════════════════════
-- PROOF 264 - THE REPORT IS A VOYAGE LOG  (migration 0561; owner row 405: "I want report - like a log, where it went, when it arrived,
--             what bought, what sold in bundle.")
--
--   One company, one fleet, two voyages: out with insurance bought for the leg, and back. Each arrival is one stop, newest first, and
--   under it stand exactly the rows the ledger's own points (0284) give that voyage: the trades a line a good, the other money by kind,
--   the sale's tax and wages from the sale's own event. Money with no fleet is no stop's. Its own companies; rolled back by proof.mjs.
--
-- @pass RL_LEG      money that moved at sea on a leg (its row names the voyage and no port) stands with the stop that leg arrived at
-- @pass RL_BUNDLE   a stop bundles two goods bought as two lines, a sale with no profit said as a sale with a null profit, a BUY whose event is no trade as money, and never a row with no fleet
-- @pass RL_PAGES    newest first; pages of one walk every stop once, in order, and end with a null cursor
-- @pass RL_OWN      another company reads none of it; no company signed in is refused E_NO_PLAYER; the read is STABLE and wrote nothing
-- ═══════════════════════════════════════════════════════════════════════════════════════
do $p$
declare
  c_a constant uuid := '00000000-0561-4000-8000-0000000002a1';
  c_b constant uuid := '00000000-0561-4000-8000-0000000002b1';
  v_a uuid; v_b uuid; v_fa uuid; v_name text; v_ev uuid;
  v_lis uuid := (select id from public.ports where code = 'LIS' and kind = 'HARBOUR');
  v_to uuid; v_code text;
  v_v1 uuid := gen_random_uuid(); v_v2 uuid := gen_random_uuid();
  v_all jsonb; v_s jsonb; v_pg jsonb; v_cur timestamptz; v_seen text[] := '{}'; v_n_ev bigint; v_n_led bigint; v_refused boolean := false;
begin
  select p.id, p.code into v_to, v_code from public.ports p where p.kind = 'HARBOUR' and p.code <> 'LIS' order by p.code limit 1;
  v_a := public.new_house(c_a, 'Casa do Diario 264', 'PRT');
  v_b := public.new_house(c_b, 'Casa Alheia 264', 'PRT');
  select f.id, f.name into v_fa, v_name from public.fleets f where f.player_id = v_a;
  update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null, created_at = now() - interval '5 hours' where id = v_fa;
  perform public.credit(v_a, 'PROBE_264', 5000, null);

  -- OUT: she sails for the other harbour, and insurance is bought for the leg while she is at sea
  insert into public.voyages (id, fleet_id, player_id, path, total_nm, speed_profile, departed_at, eta, status, origin_port_id, dest_port_id, created_at)
  values (v_v1, v_fa, v_a, '[]', 120, '{}', now() - interval '4 hours', now() - interval '3 hours', 'SAILING', v_lis, v_to, now() - interval '4 hours');
  update public.fleets set status = 'SAILING', port_id = null where id = v_fa;
  v_ev := public.emit_event(v_a, 'INSURED', jsonb_build_object('fleet', v_name, 'voyage_id', v_v1, 'price', 12));
  perform public.credit(v_a, 'INSURANCE', -12, v_ev);
  -- she arrives: two goods bought, a BUY that is no trade, and money with no fleet
  update public.voyages set status = 'ARRIVED' where id = v_v1;
  update public.fleets set status = 'DOCKED', port_id = v_to where id = v_fa;
  v_ev := public.emit_event(v_a, 'BOUGHT', jsonb_build_object('port', v_code, 'fleet', v_name, 'good', 'Wine', 'qty', 5, 'avg_price', 20, 'total', 100));
  perform public.credit(v_a, 'BUY', -100, v_ev);
  v_ev := public.emit_event(v_a, 'BOUGHT', jsonb_build_object('port', v_code, 'fleet', v_name, 'good', 'Salt', 'qty', 8, 'avg_price', 2.5, 'total', 20));
  perform public.credit(v_a, 'BUY', -20, v_ev);
  v_ev := public.emit_event(v_a, 'PROBE_264', jsonb_build_object('fleet', v_name));
  perform public.credit(v_a, 'BUY', -9, v_ev);
  perform public.credit(v_a, 'RANSOM', -30, null);

  -- BACK: Lisbon again, half an hour ago; the Wine sold by an old event that says no profit
  insert into public.voyages (id, fleet_id, player_id, path, total_nm, speed_profile, departed_at, eta, status, origin_port_id, dest_port_id, created_at)
  values (v_v2, v_fa, v_a, '[]', 120, '{}', now() - interval '2 hours', now() - interval '30 minutes', 'ARRIVED', v_to, v_lis, now() - interval '2 hours');
  update public.fleets set port_id = v_lis where id = v_fa;
  v_ev := public.emit_event(v_a, 'SOLD', jsonb_build_object('port', 'LIS', 'fleet', v_name, 'good', 'Wine', 'qty', 5, 'avg_price', 30, 'total', 150));
  perform public.credit(v_a, 'SELL', 150, v_ev);

  select count(*) into v_n_ev from public.events e where e.player_id in (v_a, v_b);
  select count(*) into v_n_led from public.ledger l where l.player_id in (v_a, v_b);
  perform cmd.assume_identity(c_a);
  v_all := world.report_log();
  if jsonb_array_length(v_all -> 'stops') <> 2 or v_all #>> '{stops,0,voyage}' <> v_v2::text or v_all #>> '{stops,1,voyage}' <> v_v1::text then
    raise exception 'PROOF 264 FAIL: the stops are not the two arrivals, newest first: %', v_all;
  end if;

  -- ── RL_LEG ──
  v_s := v_all #> '{stops,1}';
  if not exists (select 1 from jsonb_array_elements(v_s -> 'money') m where m ->> 'kind' = 'INSURANCE' and (m ->> 'ducats')::numeric = -12)
     or exists (select 1 from jsonb_array_elements(v_all #> '{stops,0,money}') m where m ->> 'kind' = 'INSURANCE') then
    raise exception 'RL_LEG: the leg''s insurance does not stand with the stop that leg arrived at: %', v_all;
  end if;
  raise notice 'PASS: RL_LEG - insurance of 12 bought at sea stands with the arrival at % and with no other stop', v_code;

  -- ── RL_BUNDLE ──
  if v_s -> 'bought' <> '[{"good": "Wine", "qty": 5, "each": 20.00, "total": 100}, {"good": "Salt", "qty": 8, "each": 2.50, "total": 20}]'::jsonb
        and v_s -> 'bought' <> '[{"good": "Salt", "qty": 8, "each": 2.50, "total": 20}, {"good": "Wine", "qty": 5, "each": 20.00, "total": 100}]'::jsonb
     or v_s -> 'sold' <> '[]'::jsonb
     or v_s -> 'money' <> '[{"kind": "INSURANCE", "word": "Insurance", "ducats": -12}, {"kind": "BUY", "word": "Buy", "ducats": -9}]'::jsonb
     or v_all #> '{stops,0,sold}' <> '[{"good": "Wine", "qty": 5, "each": 30.00, "total": 150, "profit": null}]'::jsonb
     or v_all #> '{stops,0,money}' <> '[]'::jsonb or v_all #> '{stops,0,bought}' <> '[]'::jsonb
     or v_all::text like '%RANSOM%' or v_all::text like '%PROBE%' then
    raise exception 'RL_BUNDLE: a stop is not bundled as written: %', v_all;
  end if;
  raise notice 'PASS: RL_BUNDLE - at %: Wine 5 for 100 and Salt 8 for 20 as two lines, a BUY of 9 that is no trade as money; at Lisbon: Wine 5 sold for 150, profit not said; the ransom with no fleet in no stop', v_code;

  -- ── RL_PAGES ──
  v_cur := null;
  for i in 1 .. 4 loop
    v_pg := world.report_log(v_cur, 1);
    v_cur := (v_pg ->> 'next_before')::timestamptz;
    exit when jsonb_array_length(v_pg -> 'stops') = 0;   -- the page past the oldest arrival: her start, where nothing was done, is no stop
    if jsonb_array_length(v_pg -> 'stops') <> 1 then
      raise exception 'RL_PAGES: a page of one holds % stops', jsonb_array_length(v_pg -> 'stops');
    end if;
    v_seen := v_seen || (v_pg #>> '{stops,0,voyage}');
    exit when v_cur is null;
  end loop;
  if v_seen <> array[v_v2::text, v_v1::text] or v_cur is not null then
    raise exception 'RL_PAGES: the pages did not walk each stop once, in order, to a null cursor: % / %', v_seen, v_cur;
  end if;
  raise notice 'PASS: RL_PAGES - % pages of one: Lisbon (30 minutes ago), then % (3 hours ago); the cursor ends null', cardinality(v_seen), v_code;

  -- ── RL_OWN ──
  perform cmd.assume_identity(c_b);
  if world.report_log() -> 'stops' <> '[]'::jsonb then
    raise exception 'RL_OWN: another company read her log: %', world.report_log();
  end if;
  begin
    perform cmd.assume_identity('00000000-0561-4000-8000-0000000002ff');
    perform world.report_log();
  exception when others then
    v_refused := sqlerrm like 'E_NO_PLAYER%';
  end;
  if not v_refused
     or (select p.provolatile from pg_proc p where p.oid = 'world.report_log(timestamptz,int)'::regprocedure) <> 's'
     or (select count(*) from public.events e where e.player_id in (v_a, v_b)) <> v_n_ev
     or (select count(*) from public.ledger l where l.player_id in (v_a, v_b)) <> v_n_led then
    raise exception 'RL_OWN: no company was not refused, the read is not STABLE, or it wrote something';
  end if;
  raise notice 'PASS: RL_OWN - another company reads no stop; no company is refused E_NO_PLAYER; STABLE; % events and % ledger rows before and after', v_n_ev, v_n_led;
end
$p$;
