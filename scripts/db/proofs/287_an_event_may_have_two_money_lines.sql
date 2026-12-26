-- ═══════════════════════════════════════════════════════════════════════════════
-- PROOF 287 - AN EVENT MAY HAVE TWO MONEY LINES  (migration 0593)
--
-- @pass LINES_SUM         an arrival's report with a fee and a dividend, in either order: world.ledger answers, the event reads the sum
--                         of both and the purse after the last, and the page's purse is the company's
-- @pass LINES_ONE_NONE    an event of one line reads that line; an event of none reads null for both
-- ═══════════════════════════════════════════════════════════════════════════════
do $p$
declare
  c_uid constant uuid := '00000000-0593-4000-8000-000000028701';
  v_p uuid; v_a uuid; v_b uuid; v_c uuid; v_d uuid; v_start bigint; v_r jsonb; v_x jsonb;
begin
  v_p := public.new_house(c_uid, 'Casa Prova 287', 'PRT');
  select p.ducats into v_start from public.players p where p.id = v_p;
  v_a := public.emit_event(v_p, 'VOYAGE_REPORT', '{}'::jsonb);
  perform public.credit(v_p, 'DIVIDEND', 1275, v_a);
  perform public.credit(v_p, 'PORT_FEE', -28, v_a);
  v_b := public.emit_event(v_p, 'VOYAGE_REPORT', '{}'::jsonb);
  perform public.credit(v_p, 'PORT_FEE', -28, v_b);
  perform public.credit(v_p, 'DIVIDEND', 317, v_b);
  v_c := public.emit_event(v_p, 'VOYAGE_REPORT', '{}'::jsonb);
  perform public.credit(v_p, 'PORT_FEE', -10, v_c);
  v_d := public.emit_event(v_p, 'VOYAGE_REPORT', '{}'::jsonb);
  perform cmd.assume_identity(c_uid);
  v_r := world.ledger(null, 50);
  select jsonb_object_agg(e ->> 'id', jsonb_build_array(e -> 'ducats_delta', e -> 'balance_after')) into v_x from jsonb_array_elements(v_r -> 'events') e;
  if v_x -> v_a::text is distinct from jsonb_build_array(1247, v_start + 1247)
     or v_x -> v_b::text is distinct from jsonb_build_array(289, v_start + 1536)
     or (v_r ->> 'ducats')::bigint is distinct from v_start + 1526 or v_r -> 'ledger_sum' is distinct from v_r -> 'ducats' then
    raise exception 'PROOF 287 FAIL: two lines do not read as their sum and the last purse (from %): %', v_start, v_x;
  end if;
  raise notice 'PASS: LINES_SUM - a report with a fee and a dividend reads their sum and the purse after both, in either order';
  if v_x -> v_c::text is distinct from jsonb_build_array(-10, v_start + 1526) or v_x -> v_d::text is distinct from '[null, null]'::jsonb then
    raise exception 'PROOF 287 FAIL: an event of one line or none does not read as before: %', v_x;
  end if;
  raise notice 'PASS: LINES_ONE_NONE - one line reads itself, none reads null';
end $p$;
