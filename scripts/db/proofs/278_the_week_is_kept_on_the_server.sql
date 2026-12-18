-- ═══════════════════════════════════════════════════════════════════════════════
-- PROOF 278 - THE WEEK IS KEPT ON THE SERVER  (migration 0584; UX plan 2026-12-15, step A1)
--
--   THE NEW READ ON A NOISY WORLD: twelve companies of people, each with a plan and sales of her own this week, and two of them with a
--   kept week before it. world.week_prices tells each her own plan and figures and nobody else's; a second device is the same read.
--   The close (told a later clock) keeps every company's Earned as the rule says it, beside her plan, and is not run twice.
--   Its own companies; rolled back by proof.mjs.
--
-- @pass WK_PLAN_ANY_DEVICE  her plan is told by the read alone (nothing of the device): asked twice, the same plan; each of the twelve
--                           reads her own stops and Planned and no other company's
-- @pass WK_EARNED_ONE_RULE  `earned` is public.week_profit for her, to the coin, for every one of the twelve (each sold a different sum);
--                           a company that planned and sold nothing reads no Earned key
-- @pass WK_LAST_KEPT        a company whose last week is closed reads the KEPT figures (not her ledger); one whose last week is not
--                           closed reads the rule over last week; both read the plan she sent in it
-- @pass WK_CLOSE            the close of the week keeps every one of the twelve's Earned as the rule says it, beside her plan, stamps
--                           the planned-only row closed with no Earned, refuses a week that is not over, and leaves a closed week alone
-- @pass WK_DOORS            authenticated executes cmd.plan_week and world.week_prices; anon and service_role do not; the rule, the
--                           close and the table are for no client role and not service_role; the writers law reads zero
-- ═══════════════════════════════════════════════════════════════════════════════
do $p$
declare
  c_n constant int := 12;
  v_wk timestamptz := public.week_start(now());
  v_uid uuid; v_p uuid[] := '{}'; v_f uuid[] := '{}'; v_u uuid[] := '{}'; v_name text; v_ev uuid;
  v_w jsonb; v_w2 jsonb; v_r jsonb; i int; v_idle uuid; v_idle_f uuid;
begin
  if to_regprocedure('cmd.plan_week(uuid,jsonb,bigint)') is null or to_regclass('public.fleet_weeks') is null then
    raise exception 'PROOF 278: 0584 is not in this world';
  end if;

  -- THE NOISE: twelve companies; company i plans [LIS, OPO] for 1000 + i and sells i times for a net of 10 * i each
  for i in 1 .. c_n loop
    v_uid := ('00000000-0584-4000-8000-0000000278' || lpad(i::text, 2, '0'))::uuid;
    v_u := v_u || v_uid;
    v_p := v_p || public.new_house(v_uid, 'Casa Prova 278 ' || i, 'PRT');
    select f.id, f.name into v_idle_f, v_name from public.fleets f where f.player_id = v_p[i];
    v_f := v_f || v_idle_f;
    perform cmd.assume_identity(v_uid);
    v_r := cmd.plan_week(v_f[i], '["LIS","OPO"]'::jsonb, 1000 + i);
    if (v_r ->> 'ok')::boolean is not true then raise exception 'PROOF 278 FAIL: plan % refused: %', i, v_r; end if;
    for j in 1 .. i loop
      v_ev := public.emit_event(v_p[i], 'SOLD', jsonb_build_object('port', 'LIS', 'fleet', v_name, 'good', 'Salt', 'qty', 1, 'avg_price', 9, 'total', 90,
                                                                   'cost', 50, 'profit', 40, 'tax', 4, 'wages', 3, 'dock_fee', 7, 'trip_net', 10 * i));
      perform public.credit(v_p[i], 'SELL', 90, v_ev);
    end loop;
  end loop;
  -- one more company that planned and sold nothing
  v_uid := '00000000-0584-4000-8000-000000027899'::uuid;
  v_idle := public.new_house(v_uid, 'Casa Prova 278 idle', 'PRT');
  select f.id into v_idle_f from public.fleets f where f.player_id = v_idle;
  perform cmd.assume_identity(v_uid);
  perform cmd.plan_week(v_idle_f, '["OPO"]'::jsonb, 5);
  v_w := world.week_prices();
  if v_w -> 'earned' <> '{}'::jsonb or (v_w -> 'plans' -> v_idle_f::text ->> 'planned')::int <> 5 or (select count(*) from jsonb_object_keys(v_w -> 'plans')) <> 1 then
    raise exception 'PROOF 278 FAIL: a company that planned and sold nothing reads %', v_w - 'news';
  end if;

  for i in 1 .. c_n loop
    perform cmd.assume_identity(v_u[i]);
    v_w := world.week_prices();
    v_w2 := world.week_prices();
    if v_w -> 'plans' is distinct from v_w2 -> 'plans'
       or (select count(*) from jsonb_object_keys(v_w -> 'plans')) <> 1
       or v_w -> 'plans' -> v_f[i]::text -> 'stops' is distinct from '["LIS","OPO"]'::jsonb
       or (v_w -> 'plans' -> v_f[i]::text ->> 'planned')::int is distinct from 1000 + i then
      raise exception 'PROOF 278 FAIL: company % does not read her own plan alone: %', i, v_w -> 'plans';
    end if;
    if v_w -> 'earned' is distinct from jsonb_build_object(v_f[i]::text, 10 * i * i)
       or v_w -> 'earned' is distinct from (select jsonb_object_agg(e.fleet_id, e.n) from public.week_profit(v_p[i], v_wk, v_wk + interval '7 days') e) then
      raise exception 'PROOF 278 FAIL: company % Earned is not the rule''s figure (%): %', i, 10 * i * i, v_w -> 'earned';
    end if;
  end loop;
  raise notice 'PASS: WK_PLAN_ANY_DEVICE - % companies each read their own stops and Planned from the server, the same on a second ask, and no other company''s', c_n;
  raise notice 'PASS: WK_EARNED_ONE_RULE - % companies read Earned 10, 40, 90 ... % each as public.week_profit says it; the company with a plan and no sale reads no Earned key', c_n, 10 * c_n * c_n;

  -- LAST WEEK. Company 1: a kept, closed week (plan 300, Earned 222; her ledger has no sale in it, so 222 can only be the kept row).
  -- Company 2: a plan in last week that is not closed (the rule over last week: nothing sold then, so no figure).
  insert into public.fleet_weeks (week_start, player_id, fleet_id, stops, planned, planned_at, earned, closed_at)
  values (v_wk - interval '7 days', v_p[1], v_f[1], array['OPO', 'LIS'], 300, v_wk - interval '2 days', 222, v_wk + interval '2 minutes');
  insert into public.fleet_weeks (week_start, player_id, fleet_id, stops, planned, planned_at)
  values (v_wk - interval '7 days', v_p[2], v_f[2], array['LIS'], 400, v_wk - interval '2 days');
  perform cmd.assume_identity(v_u[1]);
  v_w := world.week_prices();
  if (v_w ->> 'last_kept')::boolean is not true or v_w -> 'last' is distinct from jsonb_build_object(v_f[1]::text, 222)
     or (v_w -> 'last_plans' -> v_f[1]::text ->> 'planned')::int is distinct from 300
     or v_w -> 'last_plans' -> v_f[1]::text -> 'stops' is distinct from '["OPO","LIS"]'::jsonb
     or v_w -> 'earned' is distinct from jsonb_build_object(v_f[1]::text, 10) then
    raise exception 'PROOF 278 FAIL: a closed last week is not read from the kept row: %', v_w - 'news';
  end if;
  perform cmd.assume_identity(v_u[2]);
  v_w := world.week_prices();
  if (v_w ->> 'last_kept')::boolean is not false or v_w -> 'last' <> '{}'::jsonb
     or (v_w -> 'last_plans' -> v_f[2]::text ->> 'planned')::int is distinct from 400 then
    raise exception 'PROOF 278 FAIL: a last week that is not closed is not read by the rule: %', v_w - 'news';
  end if;
  raise notice 'PASS: WK_LAST_KEPT - company 1 reads last week''s kept Earned 222 beside its plan 300; company 2 (not closed) reads the rule over last week and her plan 400';

  -- THE CLOSE of this week, told a later clock
  if public.close_week(v_wk) ->> 'error_code' is distinct from 'E_WEEK_OPEN' then
    raise exception 'PROOF 278 FAIL: a week that is not over was closed';
  end if;
  v_r := public.close_week(v_wk, v_wk + interval '7 days 2 minutes');
  if (v_r ->> 'closed')::boolean is not true
     or (select count(*) from generate_series(1, c_n) g
          where exists (select 1 from public.fleet_weeks k
                         where k.week_start = v_wk and k.player_id = v_p[g] and k.fleet_id = v_f[g] and k.earned = 10 * g * g
                           and k.planned = 1000 + g and k.stops = array['LIS', 'OPO'] and k.closed_at is not null)) <> c_n
     or (select count(*) from public.fleet_weeks k where k.week_start = v_wk and k.player_id = v_idle and k.closed_at is not null and k.earned is null and k.planned = 5) <> 1
     or (select count(*) from public.fleet_weeks k where k.week_start = v_wk and k.player_id = any (v_p || v_idle)) <> c_n + 1 then
    raise exception 'PROOF 278 FAIL: the close did not keep each company''s Earned beside her plan: %', v_r;
  end if;
  if (public.close_week(v_wk, v_wk + interval '7 days 2 minutes') ->> 'closed')::boolean is not false then
    raise exception 'PROOF 278 FAIL: a closed week was closed again';
  end if;
  raise notice 'PASS: WK_CLOSE - the close kept Earned for % companies as the rule says it, beside each plan; the planned-only row is closed with no Earned; an open week is refused; a closed week is left alone (%)', c_n, v_r;

  -- THE DOORS
  if not has_function_privilege('authenticated', 'cmd.plan_week(uuid,jsonb,bigint)', 'execute')
     or not has_function_privilege('authenticated', 'world.week_prices()', 'execute')
     or exists (select 1 from unnest(array['cmd.plan_week(uuid,jsonb,bigint)', 'world.week_prices()']) q, unnest(array['anon', 'service_role']) r
                 where has_function_privilege(r, q, 'execute'))
     or exists (select 1 from unnest(array['public.close_week(timestamp with time zone,timestamp with time zone)',
                                            'public.week_profit(uuid,timestamp with time zone,timestamp with time zone)']) q,
                              unnest(array['anon', 'authenticated', 'service_role']) r
                 where has_function_privilege(r, q, 'execute'))
     or has_table_privilege('anon', 'public.fleet_weeks', 'select,insert,update,delete')
     or has_table_privilege('authenticated', 'public.fleet_weeks', 'select,insert,update,delete')
     or not (select c.relrowsecurity from pg_class c where c.oid = 'public.fleet_weeks'::regclass)
     or (select count(*) from public.client_rpc_entry_points() e where e.schema_name = 'cmd' and e.function_name = 'plan_week' and e.fn is not null) <> 1
     or (select count(*) from public.client_executable_writers()) <> 0 then
    raise exception 'PROOF 278 FAIL: a door is open to the wrong role, the table is open, or the writers law is broken';
  end if;
  raise notice 'PASS: WK_DOORS - authenticated executes cmd.plan_week and world.week_prices, anon and service_role do not; the rule, the close and the table are for no client role and not service_role; the writers law reads zero';
end $p$;
