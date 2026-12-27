-- 0597 BEFORE (read only; one statement): prod's head, each of the twenty-one hunks' OLD text in its live body once, nothing of 0597 there,
-- the knobs it moves at the values it was written against, the two switches it stands on, and what the probe leans on.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/storm-ahead/before-0597.sql
-- Expected: hunks all 1; here false; knobs {trip_min_s 600, appear_at 0.25, chance 0.35, stake_pct 0.1, stake_max 20000, stake_min 200,
-- keep_days 3}; sea_choices true and sea_orders true (lit on production: with this file a storm is LIVE for a company at once);
-- city_treasury true (a storm's loss is then the harbour's gain: with it false the coin leaves play, as every fee does); run_guard as it
-- is (true: a job's reserve for a storm follows the new table); old_door true; call_fee true; name_free true; course true; open_rows: the events open at this moment (they are settled by the new
-- table only if set after the push: an open row keeps the options it was set with).
begin transaction read only;
set local statement_timeout = '15s';
with h(fn, ord, old) as (values
    ('public.sea_choice_options(text,bigint,numeric,numeric)', 1, $t$      (1, 'shelter', 1.0, -0.25, -0.25, true),
      (2, 'push',    round(least(0.95, greatest(0.30, 0.90 - 0.08 * coalesce(p_danger, 1))), 2), 0.0, -0.8, false)) s
$t$),
    ('public.sea_choice_plan(uuid,timestamp with time zone)', 1, $t$  v_stake bigint;
$t$),
    ('public.sea_choice_plan(uuid,timestamp with time zone)', 2, $t$    update public.sea_choices c set state = 'lapsed', settled_at = p_at, outcome = jsonb_build_object('lapsed', true)
     where c.player_id = v.player_id and c.state = 'open' and c.voyage_id <> v.id
       and not exists (select 1 from public.voyages x where x.id = c.voyage_id and x.status = 'SAILING');
$t$),
    ('public.sea_choice_plan(uuid,timestamp with time zone)', 3, $t$    if v.origin_port_id is null or v.dest_port_id is null or v.origin_port_id = v.dest_port_id
       or (select count(*) from public.ports p where p.id in (v.origin_port_id, v.dest_port_id) and p.kind = 'HARBOUR') <> 2 then
      return false;
    end if;
    v_secs := extract(epoch from v.eta - v.departed_at);
    if v_secs < public.wc_num('sea_choices_trip_min_s')
       or exists (select 1 from public.sea_choices c where c.player_id = v.player_id and c.state = 'open')
       or voyage.rng(v.id, 0, 'sea_choice') >= public.wc_num('sea_choices_chance') then
      return false;
    end if;
    v_r := voyage.rng(v.id, 0, 'sea_choice_kind');
$t$),
    ('public.sea_choice_plan(uuid,timestamp with time zone)', 4, $t$    v_kind := case when v_r < 0.40 then 'storm' when v_r < 0.75 then 'wreck' else 'sail' end;
$t$),
    ('public.sea_choice_plan(uuid,timestamp with time zone)', 5, $t$    select coalesce(max(voyage.leg_danger(e)), 1) into v_dng from jsonb_array_elements(v.path) e;
$t$),
    ('public.sea_choice_pick(uuid,uuid,text,timestamp with time zone)', 1, $t$  update public.sea_choices x set chosen = p_option, chosen_at = p_now where x.voyage_id = p_choice;
$t$),
    ('world.sea_choices()', 1, $t$              where c.player_id = v_me and c.state = 'open' and c.appears_at <= now() and v.status = 'SAILING'
                and c.decided_by is distinct from 'order'),   -- 0554: an event her standing answer took is not asked
$t$),
    ('public.sea_choice_row(uuid)', 1, $t$           'options', c.options, 'best', public.sea_choice_best(c.options), 'chosen', c.chosen, 'state', c.state, 'by', c.decided_by,
$t$),
    ('public.sea_choice_settle(uuid)', 1, $t$  if c.voyage_id is null then
    return null;
  end if;
  begin
$t$),
    ('public.sea_choice_settle(uuid)', 2, $t$    v_out := v_res || jsonb_build_object('by', v_by, 'kind', c.kind, 'amount', v_amt, 'full', v_full);
$t$),
    ('public.sea_choice_settle(uuid)', 3, $t$      perform public.pay_city(c.player_id, v.dest_port_id, 'SEA_LOSS', -v_amt, v_ev);
    end if;
$t$),
    ('cmd.do_sell(uuid,jsonb)', 1, $t$  v_trip    bigint;        -- 0490: THE ONE PROFIT of the trip (0474's trip_net), worked out once: the event writes it, the result returns it
$t$),
    ('cmd.do_sell(uuid,jsonb)', 2, $t$  v_trip := v_profit - v_tax - v_due - coalesce(v_call, 0);   -- 0490: profit - tax - wages - dock fee (0474's trip_net, moved here)
$t$),
    ('cmd.do_sell(uuid,jsonb)', 3, $t$      'wages', v_due, 'dock_fee', coalesce(v_call, 0), 'trip_net', v_trip,   -- 0474 (0490: v_trip)
$t$),
    ('cmd.do_sell(uuid,jsonb)', 4, $t$                            'dock_fee', coalesce(v_call, 0), 'trip_net', v_trip,
$t$),
    ('cmd.do_sell(uuid,jsonb)', 5, $t$  return jsonb_build_object('good', g.code, 'qty', q.units, 'total', q.total,
$t$),
    ('public.storage_sale_for(uuid,uuid,uuid,numeric)', 1, $t$  v_debt := public.port_fee_collect(p_player, p_port, q.total - v_tax);
$t$),
    ('world.report_log(timestamp with time zone,integer)', 1, $t$           sum(case when jsonb_typeof(r.payload -> 'trip_net') = 'number' and jsonb_typeof(r.payload -> 'dock_fee') = 'number'
                    then (r.payload ->> 'dock_fee')::numeric end) as fee_in,
$t$),
    ('world.report_log(timestamp with time zone,integer)', 2, $t$            select t.key, 'PORT_FEE', t.fee_in from trades t where t.kind = 'SELL' and t.fee_in > 0) u
$t$),
    ('public.client_rpc_entry_points()', 1, $t$      ('world',       'sea_orders',            'uuid, bigint, numeric'),$t$)
)
select (select max(version) from supabase_migrations.schema_migrations) as head, jsonb_build_object(
  'hunks', (select jsonb_object_agg(h.fn || '#' || h.ord, (length(d.def) - length(replace(d.def, h.old, ''))) / length(h.old))
              from h cross join lateral (select replace(pg_get_functiondef(h.fn::regprocedure), E'\r', '') as def) d),
  'here', to_regprocedure('public.storm_level(uuid,uuid)') is not null or exists (select 1 from public.world_config c where c.key = 'sea_choices_storm_only')
          or to_regclass('public.sea_dues') is not null,
  'knobs', (select jsonb_object_agg(c.key, c.value) from public.world_config c where c.key like 'sea\_choices\_%' and c.key <> 'sea_choices_enabled'),
  'sea_choices', (select c.value from public.world_config c where c.key = 'sea_choices_enabled'),
  'sea_orders', (select c.value from public.world_config c where c.key = 'sea_orders_enabled'),
  'run_guard', (select c.value from public.world_config c where c.key = 'run_guard_enabled'),
  'city_treasury', (select c.value from public.world_config c where c.key = 'city_treasury_enabled'),
  'old_door', to_regprocedure('world.sea_orders(uuid,bigint,numeric)') is not null,
  'call_fee', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'fleets' and column_name = 'call_fee'),
  'name_free', not exists (select 1 from public.players p where p.company_name = 'Casa da Borrasca 0597'),
  'course', exists (select 1 from public.ports a join public.seas sa on sa.id = a.sea_id join public.ports b on b.kind = 'HARBOUR' join public.seas sb on sb.id = b.sea_id
                     where a.code = 'LIS' and sb.danger_level > sa.danger_level),
  'levels', (select jsonb_object_agg(q.lvl, q.n) from (select coalesce(s.danger_level, 0) as lvl, count(*) as n from public.ports p left join public.seas s on s.id = p.sea_id where p.kind = 'HARBOUR' group by 1) q),
  'open_rows', (select count(*) from public.sea_choices c where c.state = 'open'),
  'answers_kept', (select coalesce(jsonb_object_agg(q.k, q.n), '{}'::jsonb) from (select o.kind || ':' || o.option as k, count(*) as n from public.fleet_sea_orders o group by 1) q)) as r;
rollback;
