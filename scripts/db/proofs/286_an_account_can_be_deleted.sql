-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 286 - AN ACCOUNT CAN BE DELETED  (migration 0593; docs/dev-log/2026-12-24-delete-account.md)
--
--   Two players, A and B, through the real doors, the economy CLOSED and the purses lit. A renames her company, restarts it the same
--   day, and holds a fleet in port with cargo, one at sea, a Repeat job, an open order, a request with coin held, shares with a
--   dividend set aside, a debt and a place in a settled week of the country race. A and B both write reports; A also wrote one signed
--   out, with her email. Everything A typed carries the mark "zqx"; everything B typed carries "wvb". Then A deletes her account.
--   Rolled back by proof.mjs. TIME-PROOF: one transaction, one instant. WORLD-PROOF: it founds its own companies.
--
-- @pass DA_DOORS     the door is for a signed-in player alone and takes no id; anon, service_role and public cannot call it; the table is for no client
-- @pass DA_REFUSED   nobody signed in, a wrong word, DELETE with a company, B's name typed by A, A's name typed by B (a foreign call), a fleet in battle: each in plain words, and nothing moves
-- @pass DA_GONE      after the deletion no column of any table (text, json, uuid, array; public, world, cmd, voyage, auth) holds A's account id, email, company names or reports
-- @pass DA_LEFT      what A typed that stays is named and bounded: a fleet's or ship's name inside the payload of her own closed companies' events and in a named pirate's record, and nowhere else
-- @pass DA_OTHERS    B (every row of every table), the merchants, and every city's goods, prices and books are as they were; A's coin is one flow into her capital
-- @pass DA_COIN      the world's coin (purses, cities, set aside, every escrow) is the same before and after, to the coin; A's ledgers close at 0
-- @pass DA_TWICE     a second call, a founding and a report from A's still-open session are refused, and nothing moves
-- @pass DA_AGAIN     the same email signs up again as a NEW account: it founds a company (A's old name is free), reports, and can delete itself
-- @pass DA_BARE      an account with no company is deleted by the word DELETE, exact; its reports go
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

create function pg_temp.world_coin() returns numeric language sql as $w$
  select (select coalesce(sum(p.ducats), 0) from public.players p)
       + (select coalesce(sum(t.ducats), 0) from public.port_treasury t) + (select coalesce(sum(f.ducats), 0) from public.treasury_flows f)
       + (select coalesce(sum(c.escrow), 0) from public.trade_contracts c where c.status = 'open')
       + (select coalesce(sum(s.accrued), 0) from public.city_shares s) + public.funds_aboard()
       + (select coalesce(sum(m.escrow), 0) from public.market_requests m where m.status = 'open')
       + (select coalesce(sum(c.reward + case when c.status = 'taken' then c.collateral else 0 end), 0) from public.courier_contracts c where c.status in ('open', 'taken'))
$w$;

-- EVERY column that can hold words or an id, of every table: how many rows carry one of the marks. {"schema.table.column": n}
create function pg_temp.scan(p_marks text[]) returns jsonb language plpgsql as $s$
declare
  c record; v_n bigint; v_out jsonb := '{}'::jsonb; v_cols int := 0;
begin
  for c in
    select n.nspname as s, k.relname as t, a.attname as col
      from pg_attribute a join pg_class k on k.oid = a.attrelid join pg_namespace n on n.oid = k.relnamespace
      join pg_type ty on ty.oid = a.atttypid
     where n.nspname in ('public', 'world', 'cmd', 'voyage', 'auth') and k.relkind in ('r', 'p') and a.attnum > 0 and not a.attisdropped
       and (ty.typcategory in ('S', 'A', 'U') or ty.typname in ('json', 'jsonb', 'uuid'))
     order by 1, 2, 3
  loop
    execute format('select count(*) from %I.%I x where x.%I::text ilike any ($1)', c.s, c.t, c.col) into v_n using p_marks;
    v_cols := v_cols + 1;
    if v_n > 0 then v_out := v_out || jsonb_build_object(c.s || '.' || c.t || '.' || c.col, v_n); end if;
  end loop;
  if v_cols < 400 then raise exception 'scan: only % columns were read', v_cols; end if;
  return v_out;
end $s$;

-- EVERY table of public, less the rows that are A's own (by company, fleet, ship or voyage): {"table": "rows:sum of row hashes"}
create function pg_temp.others(p_players uuid[], p_fleets uuid[], p_ships uuid[], p_voyages uuid[]) returns jsonb language plpgsql as $s$
declare
  t record; v_where text; v_r text; v_out jsonb := '{}'::jsonb;
begin
  for t in
    select k.oid, k.relname,
           exists (select 1 from pg_attribute a where a.attrelid = k.oid and a.attname = 'player_id' and not a.attisdropped) as has_player,
           exists (select 1 from pg_attribute a where a.attrelid = k.oid and a.attname = 'fleet_id' and not a.attisdropped) as has_fleet,
           exists (select 1 from pg_attribute a where a.attrelid = k.oid and a.attname = 'ship_id' and not a.attisdropped) as has_ship,
           exists (select 1 from pg_attribute a where a.attrelid = k.oid and a.attname = 'voyage_id' and not a.attisdropped) as has_voyage
      from pg_class k where k.relnamespace = 'public'::regnamespace and k.relkind = 'r' order by k.relname
  loop
    v_where := 'true';
    if t.has_player then v_where := v_where || ' and (x.player_id is null or x.player_id <> all ($1))'; end if;
    if t.has_fleet then v_where := v_where || ' and (x.fleet_id is null or x.fleet_id <> all ($2))'; end if;
    if t.has_ship then v_where := v_where || ' and (x.ship_id is null or x.ship_id <> all ($3))'; end if;
    if t.has_voyage then v_where := v_where || ' and (x.voyage_id is null or x.voyage_id <> all ($4))'; end if;
    if t.relname = 'players' then v_where := 'x.id <> all ($1)'; end if;
    if t.relname = 'fleets' then v_where := 'x.id <> all ($2)'; end if;
    if t.relname = 'ships' then v_where := 'x.id <> all ($3)'; end if;
    if t.relname = 'voyages' then v_where := 'x.id <> all ($4)'; end if;
    execute format('select count(*) || '':'' || coalesce(sum(hashtext(x::text)::bigint), 0) from public.%I x where %s', t.relname, v_where)
      into v_r using p_players, p_fleets, p_ships, p_voyages;
    v_out := v_out || jsonb_build_object(t.relname, v_r);
  end loop;
  return v_out;
end $s$;

do $p$
declare
  c_a constant uuid := '00000000-0593-4000-8000-0000000002a1';
  c_b constant uuid := '00000000-0593-4000-8000-0000000002b1';
  c_c constant uuid := '00000000-0593-4000-8000-0000000002c1';   -- the same email, signed up again
  c_d constant uuid := '00000000-0593-4000-8000-0000000002d1';   -- an account with no company
  c_mail constant text := 'zqx.ana@example.test';
  c_door constant text := 'cmd.delete_account(text)';
  v_lis uuid := (select p.id from public.ports p where p.code = 'LIS');
  v_svq uuid := (select p.id from public.ports p where p.code = 'SVQ');
  v_prt uuid := (select n.id from public.nations n where n.code = 'PRT');
  v_n1 text := 'Zqxcasa Um'; v_n2 text := 'Zqxcasa Dois'; v_n3 text := 'Zqxcasa Tres'; v_nb text := 'Wvbcasa Outra';
  v_a0 uuid; v_a uuid; v_b uuid; v_c uuid; v_f1 uuid; v_f2 uuid; v_g record; v_r jsonb; x record;
  v_ids uuid[]; v_fleets uuid[]; v_ships uuid[]; v_voy uuid[];
  v_coin numeric; v_coin2 numeric; v_oth jsonb; v_oth2 jsonb; v_wvb jsonb; v_scan jsonb; v_left jsonb; v_purse bigint; v_heir uuid;
  v_ev int; v_led int; v_diff text; v_snap text; v_marks text[]; v_week bigint := -286;
begin
  insert into auth.users (id) values (c_a), (c_b), (c_c), (c_d) on conflict do nothing;
  if exists (select 1 from public.players p where lower(p.company_name) in (lower(v_n1), lower(v_n2), lower(v_n3), lower(v_nb))) then
    raise exception 'the proof''s names are taken in this world';
  end if;
  select g.id, g.code, g.bulk into v_g from public.goods g order by g.bulk, g.code limit 1;
  update public.world_config set value = 'true'::jsonb where key in ('city_treasury_enabled', 'economy_closed', 'influence_enabled', 'restart_enabled');
  perform public.treasury_post(v_lis, 'DONATION', 5000000, null, null, true);
  perform public.treasury_post(v_svq, 'DONATION', 5000000, null, null, true);

  -- ── A: founded, renamed, restarted the same day (so she has had two companies and three names), then her holdings ──
  perform set_config('request.jwt.claim.sub', c_a::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', c_a, 'email', c_mail)::text, true);
  v_r := cmd.found_house(v_n1, 'PRT');
  if not (v_r->>'ok')::boolean then raise exception 'setup: founding A: %', v_r; end if;
  v_a0 := public.current_player_id();
  v_r := cmd.rename_company(v_n2);
  if not (v_r->>'ok')::boolean then raise exception 'setup: renaming A: %', v_r; end if;
  v_r := cmd.restart_company(v_n2, v_n3, 'PRT');
  if not (v_r->>'ok')::boolean then raise exception 'setup: restarting A: %', v_r; end if;
  v_a := public.current_player_id();
  if v_a = v_a0 then raise exception 'setup: the restart did not found a new company'; end if;
  perform public.city_pays(v_lis, v_a, 'PREMIUM', 50000);
  select f.id into v_f1 from public.fleets f where f.player_id = v_a;
  update public.world_config set value = '5'::jsonb where key = 'fleet_max';
  v_f2 := public.form_fleet(v_a, 'Zqxfrota Dois', v_lis); perform public.commission_ship(v_a, v_f2, 'barca', 'Zqxnau Dois', true, true);
  update public.ships set cargo = jsonb_build_object(v_g.code, 5) where fleet_id = v_f1;
  insert into public.voyages (fleet_id, player_id, path, total_nm, speed_profile, departed_at, eta, status, origin_port_id, dest_port_id)
  values (v_f2, v_a, '[[38.7,-9.2],[37.0,-9.0],[36.5,-6.4]]'::jsonb, 300, '{}'::jsonb, now(), now() + interval '2 hours', 'SAILING', v_lis, v_svq);
  update public.fleets set status = 'SAILING', port_id = null where id = v_f2;
  perform public.storage_put(v_a, v_lis, v_g.id, 4, 10);
  insert into public.fleet_jobs (fleet_id, player_id, kind, since, seen_at) values (v_f1, v_a, 'best', now(), now());
  insert into public.orders (fleet_id, player_id, seq, raw_text, verb) values (v_f1, v_a, 900286, 'SAIL SVQ zqx', 'SAIL');
  insert into public.city_shares (port_id, kind, player_id, shares, paid, accrued, accrued_day) values (v_lis, 'docks', v_a, 2, 100, 321, world.game_day());
  insert into public.port_influence (port_id, nation_id, player_id, points) values (v_lis, v_prt, v_a, 1e9);
  insert into public.port_fee_debts (player_id, port_id, ducats, kind) values (v_a, v_svq, 60, 'PORT_FEE');
  insert into public.houses_week (week, player_id, net) values (current_date, v_a, 10);
  perform public.credit(v_a, 'REQUEST_ESCROW', -500);
  insert into public.market_requests (player_id, port_id, good_id, qty, unit_price, escrow) values (v_a, v_lis, v_g.id, 5, 100, 500);
  perform public.level_grant(v_a, 'request', 5000);
  perform public.emit_event(v_a, 'REPAIRED', jsonb_build_object('fleet', 'Zqxfrota Dois'));   -- as cmd.advance writes it: a fleet's name she typed, in her own event
  insert into public.route_month_laps (route_id, month, player_id, route_name, laps) values (gen_random_uuid(), 1, v_a, 'Zqxrota Especiarias', 2);
  if (cmd.report_problem('Zqxreport: the map will not open.')->>'ok')::boolean is not true then raise exception 'setup: A''s report'; end if;
  insert into public.problem_reports (auth_uid, company, sender_key, body, name, email)
  values (null, null, 'ip:proof-286-a', 'Zqxreport: I forgot my password.', 'Zqx Ana', upper(c_mail));

  -- ── B, and a stranger's signed-out report ──
  perform cmd.assume_identity(c_b);
  v_r := cmd.found_house(v_nb, 'ESP');
  if not (v_r->>'ok')::boolean then raise exception 'setup: founding B: %', v_r; end if;
  v_b := public.current_player_id();
  perform public.city_pays(v_svq, v_b, 'PREMIUM', 50000);
  perform cmd.report_problem('Wvbreport: my ship is slow.');
  insert into public.problem_reports (auth_uid, company, sender_key, body, name, email)
  values (null, null, 'ip:proof-286-x', 'Wvbreport: a stranger asks.', 'Wvb Rui', 'wvb.rui@example.test');
  -- the news of both of A's companies and of B's; a navy or pirate ship's lines naming A's two closing names and B; a named pirate's record
  insert into public.world_news (kind, importance, scope, company_id, key, detail)
  select k.kind, 1, 'company', u.id, 'proof-286:' || u.i, jsonb_build_object('words', jsonb_build_object('company', u.nm, 'n', '5'))
    from (select kind from public.news_kinds order by kind limit 1) k, (values (1, v_a0, v_n2), (2, v_a, v_n3), (3, v_b, v_nb)) u(i, id, nm);
  insert into public.fleet_lines (fleet_id, at, kind, line)
  select f.id, now(), 'STOP', jsonb_build_object('foe', u.nm, 'proof', '286', 'fine', u.i)
    from (select f.id from public.fleets f join public.players p on p.id = f.player_id where p.is_npc order by f.id limit 1) f, (values (1, v_n2), (2, v_n3), (3, v_nb)) u(i, nm);
  insert into public.fleet_lines (fleet_id, at, kind, line)
  select f.id, now(), 'TAKE', jsonb_build_object('victim', v_n3, 'proof', '286', 'gold', 4)
    from (select f.id from public.fleets f join public.players p on p.id = f.player_id where p.is_npc order by f.id limit 1) f;
  insert into public.pirate_bounties (slot, fleet_id, epithet, given, home_port, named_at, taken, took)
  values (50, gen_random_uuid(), 'the Proof', 'Probe', v_lis, now(), 2,
          jsonb_build_array(jsonb_build_object('at', now(), 'ship', 'Zqxfrota Um', 'house', v_n3), jsonb_build_object('at', now(), 'ship', 'Wvbfrota', 'house', v_nb)));
  -- a settled week of the country race that names both
  insert into public.nation_race_weeks (week, winner, cities, nations, champions, settled_at)
  values (v_week, v_prt, '[]'::jsonb, '[]'::jsonb,
          jsonb_build_array(jsonb_build_object('player', v_a0, 'name', v_n2, 'points', 9, 'rep', 1),
                            jsonb_build_object('player', v_b, 'name', v_nb, 'points', 7, 'rep', 1),
                            jsonb_build_object('player', v_a, 'name', v_n3, 'points', 5, 'rep', 1)), now());

  v_ids := array[v_a0, v_a];
  v_fleets := array(select f.id from public.fleets f where f.player_id = any (v_ids));
  v_ships := array(select s.id from public.ships s where s.player_id = any (v_ids));
  v_voy := array(select v.id from public.voyages v where v.fleet_id = any (v_fleets));
  v_marks := array['%zqx%', '%' || c_a::text || '%'];
  if not (pg_temp.scan(v_marks) ?& array['public.players.company_name', 'public.players.auth_uid', 'public.events.payload', 'public.company_retirements.company_name',
            'public.company_retirements.auth_uid', 'public.problem_reports.body', 'public.problem_reports.email', 'public.problem_reports.name',
            'public.problem_reports.sender_key', 'public.problem_reports.auth_uid', 'public.problem_reports.company', 'public.nation_race_weeks.champions',
            'public.world_news.detail', 'public.fleet_lines.line', 'public.pirate_bounties.took', 'public.route_month_laps.route_name',
            'public.fleets.name', 'public.ships.name', 'public.orders.raw_text', 'auth.users.id']) then
    raise exception 'setup: the scan does not see A where she is known to be: %', pg_temp.scan(v_marks);
  end if;

  -- ── DA_DOORS ──
  if not has_function_privilege('authenticated', c_door, 'execute') or has_function_privilege('anon', c_door, 'execute')
     or has_function_privilege('service_role', c_door, 'execute')
     or exists (select 1 from pg_proc p cross join lateral aclexplode(p.proacl) a
                 where p.oid = c_door::regprocedure and a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner
                   and a.grantee <> (select r.oid from pg_roles r where r.rolname = 'authenticated'))
     or (select p.pronargs from pg_proc p where p.oid = c_door::regprocedure) <> 1
     or (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where p.proname = 'delete_account') <> 1
     or exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) g(r) where has_table_privilege(g.r, 'public.deleted_accounts', 'select,insert,update,delete'))
     or (select count(*) from public.client_executable_writers()) <> 0 then
    raise exception 'DA_DOORS: the grants are not the contract';
  end if;
  raise notice 'PASS: DA_DOORS — authenticated alone, one text argument, no id; the table closed';

  -- ── THE WORLD BEFORE ──
  v_coin := pg_temp.world_coin();
  v_oth := pg_temp.others(v_ids, v_fleets, v_ships, v_voy);
  v_wvb := pg_temp.scan(array['%wvb%', '%' || c_b::text || '%']);
  select count(*) into v_ev from public.events e where e.player_id = any (v_ids);
  select count(*) into v_led from public.ledger l where l.player_id = any (v_ids);
  v_snap := (select md5(string_agg(to_jsonb(p)::text, ',' order by p.id)) from public.players p where p.id = any (v_ids))
         || (select count(*) from public.fleets f where f.player_id = any (v_ids)) || ':' || (select count(*) from public.problem_reports) || ':' || (select count(*) from public.deleted_accounts);

  -- ── DA_REFUSED ──
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '{}', true);
  v_r := cmd.delete_account(v_n3);
  if v_r->>'error_code' is distinct from 'E_NOT_SIGNED_IN' then raise exception 'DA_REFUSED: nobody signed in: %', v_r; end if;
  perform cmd.assume_identity(c_b);   -- THE FOREIGN CALL: B, with A's name typed
  v_r := cmd.delete_account(v_n3);
  if v_r->>'error_code' is distinct from 'E_CONFIRM' or v_r->>'error_message' not like '%' || v_nb || '%' then raise exception 'DA_REFUSED: B typing A''s name: %', v_r; end if;
  perform set_config('request.jwt.claim.sub', c_a::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', c_a, 'email', c_mail)::text, true);
  for x in select * from (values ('wrong'), (lower(v_n3)), ('DELETE'), (v_n1), (v_n2), (v_nb), (''), (null)) t(typed) loop
    v_r := cmd.delete_account(x.typed);
    if (v_r->>'ok')::boolean or v_r->>'error_code' is distinct from 'E_CONFIRM' or coalesce(v_r->>'error_message', '') = '' then
      raise exception 'DA_REFUSED: (%) wanted E_CONFIRM, answered %', x.typed, v_r;
    end if;
  end loop;
  update public.fleets set status = 'IN_BATTLE' where id = v_f1;
  v_r := cmd.delete_account(v_n3);
  if v_r->>'error_code' is distinct from 'E_IN_BATTLE' or coalesce(v_r->>'error_message', '') = '' then raise exception 'DA_REFUSED: in battle: %', v_r; end if;
  update public.fleets set status = 'DOCKED' where id = v_f1;
  if pg_temp.world_coin() <> v_coin or public.current_player_id() <> v_a or pg_temp.others(v_ids, v_fleets, v_ships, v_voy) <> v_oth
     or v_snap <> (select md5(string_agg(to_jsonb(p)::text, ',' order by p.id)) from public.players p where p.id = any (v_ids))
         || (select count(*) from public.fleets f where f.player_id = any (v_ids)) || ':' || (select count(*) from public.problem_reports) || ':' || (select count(*) from public.deleted_accounts)
     or (select count(*) from public.events e where e.player_id = any (v_ids)) <> v_ev or (select count(*) from public.ledger l where l.player_id = any (v_ids)) <> v_led
     or (select count(*) from public.company_retirements r where r.auth_uid = c_a) <> 1 then
    raise exception 'DA_REFUSED: a refusal moved something';
  end if;
  raise notice 'PASS: DA_REFUSED — nobody, a foreign call, eight wrong words and a battle: nothing moved';

  -- ── THE PRESS (she restarted today: the once-a-day rule of a restart does not hold a deletion back) ──
  v_heir := public.company_heir(v_a);
  v_r := cmd.delete_account(v_n3);
  if not coalesce((v_r->>'ok')::boolean, false) then raise exception 'the deletion was refused: %', v_r; end if;
  v_purse := (v_r->'closed'->>'ducats')::bigint;

  -- ── DA_GONE ──
  delete from auth.users where id = c_a;   -- what the server function does next (auth.admin.deleteUser); here the local shim's row
  v_scan := pg_temp.scan(array['%zqxcasa%', '%zqxreport%', '%zqx ana%', '%zqx.ana%', '%' || c_a::text || '%']);
  if v_scan - 'public.deleted_accounts.auth_uid' <> '{}'::jsonb or (v_scan->>'public.deleted_accounts.auth_uid')::int is distinct from 1 then
    raise exception 'DA_GONE: A is still named: %', v_scan;
  end if;
  if (select count(*) from public.players p where p.id = any (v_ids) and p.auth_uid is null and p.nation_id is null and p.retired_at is not null
        and p.ducats = 0 and p.company_name like 'Closed company %') <> 2
     or (select count(*) from public.company_retirements r where r.player_id = any (v_ids) and r.auth_uid is null and r.company_name like 'Closed company %') <> 2
     or public.current_player_id() is not null or world.player()->'player' <> 'null'::jsonb then
    raise exception 'DA_GONE: her two companies are not closed, nameless rows, or the account still resolves to one';
  end if;
  if (select w.champions from public.nation_race_weeks w where w.week = v_week)
       <> jsonb_build_array(jsonb_build_object('player', v_a0, 'name', (select p.company_name from public.players p where p.id = v_a0), 'points', 9, 'rep', 1),
                            jsonb_build_object('player', v_b, 'name', v_nb, 'points', 7, 'rep', 1),
                            jsonb_build_object('player', v_a, 'name', (select p.company_name from public.players p where p.id = v_a), 'points', 5, 'rep', 1)) then
    raise exception 'DA_GONE: the settled week is not her points under the closed name, B''s line as it was: %', (select w.champions from public.nation_race_weeks w where w.week = v_week);
  end if;
  if (select count(*) from public.events e where e.player_id = any (v_ids)) <= v_ev or (select count(*) from public.ledger l where l.player_id = any (v_ids)) <= v_led
     or (select count(*) from public.events e where e.player_id = any (v_ids) and e.kind in ('FOUNDED', 'COMPANY_RENAMED', 'COMPANY_CLOSED')) <> 5 then
    raise exception 'DA_GONE: a row of her events or her ledger was cut (the books are struck, never cut)';
  end if;
  if exists (select 1 from public.fleets f where f.player_id = any (v_ids)) or exists (select 1 from public.ships s where s.player_id = any (v_ids))
     or exists (select 1 from public.voyages v where v.id = any (v_voy)) or exists (select 1 from public.fleet_jobs j where j.player_id = any (v_ids))
     or exists (select 1 from public.orders o where o.player_id = any (v_ids)) or exists (select 1 from public.city_shares s where s.player_id = any (v_ids))
     or exists (select 1 from public.market_requests m where m.player_id = any (v_ids) and (m.status = 'open' or m.escrow <> 0))
     or exists (select 1 from public.port_fee_debts d where d.player_id = any (v_ids)) or exists (select 1 from public.houses_week h where h.player_id = any (v_ids))
     or exists (select 1 from public.port_influence i where i.player_id = any (v_ids)) or exists (select 1 from public.player_storage s where s.player_id = any (v_ids))
     or exists (select 1 from public.route_month_laps m where m.player_id = any (v_ids)) then
    raise exception 'DA_GONE: a deleted account''s company still holds something (a fleet at sea, a job, an order, a request, shares, a debt)';
  end if;
  -- where the game copied her name into the shared world's own rows, the closed row's name stands, and the row is otherwise as it was
  if (select array_agg(w.detail #>> '{words,company}' order by w.key) from public.world_news w where w.key like 'proof-286:%')
       is distinct from array[(select p.company_name from public.players p where p.id = v_a0), (select p.company_name from public.players p where p.id = v_a), v_nb]
     or exists (select 1 from public.world_news w where w.key like 'proof-286:%' and w.detail #>> '{words,n}' <> '5')
     or (select array_agg(l.line ->> 'foe' order by (l.line ->> 'fine')::int) from public.fleet_lines l where l.line ->> 'proof' = '286' and l.kind = 'STOP')
       is distinct from array[(select p.company_name from public.players p where p.id = v_a), (select p.company_name from public.players p where p.id = v_a), v_nb]
     or (select l.line from public.fleet_lines l where l.line ->> 'proof' = '286' and l.kind = 'TAKE')
       is distinct from jsonb_build_object('victim', (select p.company_name from public.players p where p.id = v_a), 'proof', '286', 'gold', 4)
     or (select jsonb_agg(t.j ->> 'house' order by t.i) from public.pirate_bounties b, jsonb_array_elements(b.took) with ordinality t(j, i) where b.slot = 50)
       is distinct from jsonb_build_array((select p.company_name from public.players p where p.id = v_a), v_nb) then
    raise exception 'DA_GONE: the news, a ship''s lines or a named pirate''s record are not her closed name and B''s own: % / % / %',
      (select jsonb_agg(w.detail) from public.world_news w where w.key like 'proof-286:%'),
      (select jsonb_agg(l.line) from public.fleet_lines l where l.line ->> 'proof' = '286'), (select b.took from public.pirate_bounties b where b.slot = 50);
  end if;
  raise notice 'PASS: DA_GONE — % columns hold a mark of hers: the one id in deleted_accounts; two closed nameless rows; no fleet, job, order or request left', (select count(*) from jsonb_object_keys(v_scan));

  -- ── DA_LEFT ──
  v_left := pg_temp.scan(array['%zqx%']);
  if v_left - 'public.events.payload' - 'public.pirate_bounties.took' <> '{}'::jsonb or coalesce((v_left->>'public.events.payload')::int, 0) < 1
     or exists (select 1 from public.pirate_bounties b where b.took::text ilike '%zqx%' and b.took::text not ilike '%zqxfrota%')
     or exists (select 1 from public.events e where e.payload::text ilike '%zqx%' and (e.player_id is null or e.player_id <> all (v_ids)))
     or exists (select 1 from public.events e where e.payload::text ilike '%zqx%' and e.payload::text not ilike '%zqxfrota%' and e.payload::text not ilike '%zqxnau%') then
    raise exception 'DA_LEFT: something she typed is left outside her own closed companies'' events, or is not a fleet''s or a ship''s name: %', v_left;
  end if;
  raise notice 'PASS: DA_LEFT — % event(s) of her closed companies still carry a fleet or ship name she typed, and a named pirate''s record a ship''s; nothing else', coalesce((v_left->>'public.events.payload')::int, 0);

  -- ── DA_OTHERS ──
  v_oth2 := pg_temp.others(v_ids, v_fleets, v_ships, v_voy);
  select string_agg(format('%s %s -> %s', k.key, v_oth->>k.key, v_oth2->>k.key), '; ') into v_diff
    from jsonb_each_text(v_oth2) k
   where v_oth->>k.key is distinct from k.value
     -- read one by one elsewhere in this proof: the reports, the mark, and the four places her name was copied to (DA_GONE).
     -- stats_live_deltas is the fleet count's own queue: her fleets leaving are booked there (public.stats_live_track).
     and k.key not in ('problem_reports', 'deleted_accounts', 'nation_race_weeks', 'world_news', 'fleet_lines', 'pirate_bounties', 'stats_live_deltas');
  if v_diff is not null then raise exception 'DA_OTHERS: a table moved outside A''s own rows: %', v_diff; end if;
  if (select count(*) from jsonb_object_keys(v_oth2)) < 200 then raise exception 'DA_OTHERS: only % tables were read', (select count(*) from jsonb_object_keys(v_oth2)); end if;
  -- her coin: one flow of her own, COMPANY_CLOSED, into her capital's purse (the purses themselves are in the tables read above)
  if (select count(*) from public.treasury_flows f where f.player_id = v_a and f.kind = 'COMPANY_CLOSED' and f.port_id = v_heir and f.ducats = v_purse) <> 1
     or (select count(*) from public.treasury_flows f where f.kind = 'COMPANY_CLOSED') <> 2 or v_purse <= 0 then
    raise exception 'DA_OTHERS: her coin (%) is not one flow into her capital: %', v_purse,
      (select jsonb_agg(to_jsonb(f)) from public.treasury_flows f where f.kind = 'COMPANY_CLOSED');
  end if;
  if pg_temp.scan(array['%wvb%', '%' || c_b::text || '%']) <> v_wvb
     or (select count(*) from public.problem_reports r where r.body like 'Wvbreport:%') <> 2 or (select count(*) from public.problem_reports) <> 2 then
    raise exception 'DA_OTHERS: what B and the stranger wrote is not as it was';
  end if;
  raise notice 'PASS: DA_OTHERS — % tables read: B, the merchants and the cities as they were; % coin of hers in one flow to her capital; B''s and the stranger''s reports kept',
    (select count(*) from jsonb_object_keys(v_oth2)), v_purse;

  -- ── DA_COIN ──
  v_coin2 := pg_temp.world_coin();
  if v_coin2 <> v_coin then raise exception 'DA_COIN: the world held % and holds %', v_coin, v_coin2; end if;
  if exists (select 1 from unnest(v_ids) i(id) where (select sum(l.ducats_delta) from public.ledger l where l.player_id = i.id) <> 0) then
    raise exception 'DA_COIN: a ledger of hers does not close at 0';
  end if;
  raise notice 'PASS: DA_COIN — % before and after; both her ledgers close at 0', v_coin;

  -- ── DA_TWICE (her session on another device is still open: the same claims) ──
  v_oth := pg_temp.others(v_ids, v_fleets, v_ships, v_voy);
  for x in select * from (values (v_n3), ('DELETE'), ((select p.company_name from public.players p where p.id = v_a))) t(typed) loop
    v_r := cmd.delete_account(x.typed);
    if v_r->>'error_code' is distinct from 'E_ACCOUNT_DELETED' then raise exception 'DA_TWICE: a second call (%) answered %', x.typed, v_r; end if;
  end loop;
  v_r := cmd.found_house('Zqxcasa Quatro', 'PRT');
  if v_r->>'error_code' is distinct from 'E_ACCOUNT_DELETED' then raise exception 'DA_TWICE: a founding answered %', v_r; end if;
  v_r := cmd.report_problem('Zqxreport: after the deletion.', 'Zqx Ana', c_mail);
  if v_r->>'error_code' is distinct from 'E_ACCOUNT_DELETED' then raise exception 'DA_TWICE: a report answered %', v_r; end if;
  if pg_temp.others(v_ids, v_fleets, v_ships, v_voy) <> v_oth or pg_temp.world_coin() <> v_coin or exists (select 1 from public.players p where p.auth_uid = c_a)
     or (select count(*) from public.deleted_accounts) <> 1 then
    raise exception 'DA_TWICE: a refused call moved something';
  end if;
  raise notice 'PASS: DA_TWICE — three second calls, a founding and a report refused; nothing moved';

  -- ── DA_AGAIN (the same email, a new sign-in: a new id) ──
  perform set_config('request.jwt.claim.sub', c_c::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', c_c, 'email', c_mail)::text, true);
  v_r := cmd.found_house(v_n1, 'PRT');
  if not coalesce((v_r->>'ok')::boolean, false) then raise exception 'DA_AGAIN: the new account could not found under the old name: %', v_r; end if;
  v_c := public.current_player_id();
  if v_c is null or v_c = any (v_ids) or (select p.ducats from public.players p where p.id = v_c) <= 0
     or (select count(*) from public.fleets f where f.player_id = v_c) <> 1 or (select count(*) from public.events e where e.player_id = v_c and e.payload ->> 'company' = v_n1) <> 1 then
    raise exception 'DA_AGAIN: the new account is not a new company with the ordinary start';
  end if;
  if (cmd.report_problem('Zqxreport: I am new here.')->>'ok')::boolean is not true then raise exception 'DA_AGAIN: the new account could not report'; end if;
  v_r := cmd.delete_account(v_n1);
  if not coalesce((v_r->>'ok')::boolean, false) or (select count(*) from public.deleted_accounts) <> 2
     or pg_temp.scan(array['%zqxcasa%', '%zqxreport%', '%zqx.ana%']) <> '{}'::jsonb then
    raise exception 'DA_AGAIN: the new account could not delete itself clean: % / %', v_r, pg_temp.scan(array['%zqxcasa%', '%zqxreport%', '%zqx.ana%']);
  end if;
  raise notice 'PASS: DA_AGAIN — a new id with the same email founded under the old name, reported, and deleted itself';

  -- ── DA_BARE ──
  perform set_config('request.jwt.claim.sub', c_d::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', c_d, 'email', 'zqx.bare@example.test')::text, true);
  if (cmd.report_problem('Zqxreport: I have no company.')->>'ok')::boolean is not true then raise exception 'DA_BARE: setup'; end if;
  for x in select * from (values ('delete'), ('Delete'), (v_nb), (''), (null)) t(typed) loop
    v_r := cmd.delete_account(x.typed);
    if v_r->>'error_code' is distinct from 'E_CONFIRM' or v_r->>'error_message' not like '%DELETE%' then raise exception 'DA_BARE: (%) answered %', x.typed, v_r; end if;
  end loop;
  v_r := cmd.delete_account(' DELETE ');
  if not coalesce((v_r->>'ok')::boolean, false) or v_r->'closed' <> 'null'::jsonb or not exists (select 1 from public.deleted_accounts d where d.auth_uid = c_d)
     or exists (select 1 from public.problem_reports r where r.body like 'Zqxreport:%') or (select count(*) from public.problem_reports) <> 2
     or (select p.retired_at from public.players p where p.id = v_b) is not null or pg_temp.world_coin() <> v_coin then
    raise exception 'DA_BARE: an account with no company was not deleted clean: %', v_r;
  end if;
  raise notice 'PASS: DA_BARE — five wrong words refused, DELETE deletes; its report gone, B''s kept';
end $p$;
