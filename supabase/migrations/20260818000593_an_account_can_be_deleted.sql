-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none
-- 0593 - AN ACCOUNT CAN BE DELETED  (one door, one small table, five hunks; no switch, no knob, no cron job)
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- WHY: the owner wants the game in the app stores. Apple asks that a player who can sign up can delete the account inside the app.
--   The design, with the choice for every table that holds personal data: docs/dev-log/2026-12-24-delete-account.md.
-- WHAT IS PERSONAL HERE: the sign-in (auth.users: email, password hash, sessions), the account's id wherever the game copied it, the
--   company's name wherever the game copied it, and what a player wrote in a report (text, name, email).
-- WHAT:
--   cmd.delete_account(p_confirm)   THE DOOR. The caller's own account, taken from the session (auth.uid()); no id is passed. The
--     company's name typed whole (the word DELETE when the account has no company). In ONE transaction:
--       1. the record of the account's earlier restarts (public.company_retirements) names it no longer;
--       2. her company closes by THE ONE WAY A COMPANY CLOSES, public.company_retire (0509): fleets, ships, cargo, jobs, routes,
--          requests, shares, seats and boards go, coin held for her comes home, debts are paid, and her purse is paid to her
--          country's capital (coin is moved, never made or lost). The row of public.players stays, with no account, no country and
--          the name "Closed company xxxxxxxx", so every ledger, city book and reconciled total that points at it stays right;
--       3. the company's name is struck from the three events that carry it (FOUNDED, COMPANY_RENAMED, COMPANY_CLOSED), and the
--          closed row's name takes its place where the game copied it: the news (public.world_news), the country race's settled
--          weeks (public.nation_race_weeks.champions), the last lines of navy and pirate ships (public.fleet_lines) and a named
--          pirate's record (public.pirate_bounties.took). Her routes' month books (public.route_month_laps, which carry the
--          names she gave her routes and which the closing leaves) are deleted;
--       4. every report the account sent, and every signed-out report sent with its email, is deleted (public.problem_reports);
--       5. the account's id is written to public.deleted_accounts, so a session still open on another device founds nothing and
--          reports nothing until its token runs out, and a second call is refused.
--     Refusals, each in plain words, and nothing moves: E_NOT_SIGNED_IN, E_CONFIRM, E_ACCOUNT_DELETED, and company_retire's own
--     E_IN_BATTLE (a fleet in a battle that is not over), E_CONTRACT_OUT (another company carries a contract she posted),
--     E_NO_HARBOUR, E_BUSY. The once-a-day rule of a RESTART does not hold a deletion back (step 1 is why).
--   public.deleted_accounts         one row a deleted account: its id and when. Server only. A row older than 30 days is removed by the
--     next deletion (an access token lives an hour by default, a week at the most).
--   HUNKS (each OLD text once in the live body; each reverses):
--     public.forbid_mutation        THE SECOND EXEMPTION of the append-only law, as narrow as 0097's: an UPDATE of public.events that
--                                   takes the name keys out of the payload of a FOUNDED, COMPANY_RENAMED or COMPANY_CLOSED event of a
--                                   CLOSED company, and changes nothing else of the row. No row of events or ledger is deleted.
--     public.news_append_only       THE ONE EXEMPTION of the news' append-only law: an UPDATE of public.world_news that sets the
--                                   company's name inside detail.words to the name of its CLOSED company's row, and changes nothing
--                                   else. No news is deleted.
--     cmd.found_house               a deleted account founds nothing (E_ACCOUNT_DELETED).
--     cmd.report_problem            a deleted account's open session reports nothing (E_ACCOUNT_DELETED).
--     public.client_rpc_entry_points  the door is a client entry point.
-- NOT IN THIS FILE, AND NEEDED: the sign-in itself. A database function does not delete from auth.users: Supabase removes a sign-in
--   through its admin call (auth.admin.deleteUser), which needs the service key on a server. That is the Edge Function
--   supabase/functions/delete-account, DEPLOYED ON ITS OWN (not by a db push). It calls this door with the caller's own session, then
--   removes the sign-in. Until it is deployed the client's press answers "That did not work. Nothing was deleted."
-- NOT CHANGED: public.company_retire, cmd.restart_company, any knob, any other function, grant or table. No company is closed and no
--   account is deleted by this file: the probe closes its own companies alone and is rolled back.
-- LOAD: a press of a person, once an account; NEVER ON THE BEAT. Its cost is company_retire's (her fleets, ships and voyages) plus one
--   pass over her own events by public.events_player_created, and one read each of public.world_news (no index by company: every
--   row is read once), public.fleet_lines (about 2,000 rows), public.nation_race_weeks (one row a week) and public.pirate_bounties.
-- budget: one table (public.deleted_accounts), its primary key alone; no cron job, no autovacuum or fillfactor setting; no reader added to any tick.
-- retention: deleted_accounts, 30 days, trimmed by the next deletion; bounded by one row a deleted account.
-- LOCKS: CREATE TABLE, CREATE FUNCTION, CREATE OR REPLACE x5 by hunks (no table lock: a trigger function's body is replaced, the
--   triggers are not); lock_timeout 5 s. TIME: a second or two (the probe). BUDGET: statement_timeout 60 s; fails above 45 s.
-- THIS NEEDS A db push BEFORE ITS CLIENT IS MERGED, AND THE EDGE FUNCTION DEPLOYED BEFORE THE PRESS WORKS FOR A SIGNED-IN PLAYER.
-- ROLLBACK (forward, owner only): a migration reversing the five hunks (OLD texts verbatim below) and dropping the door and the table.
--   A deleted account is not brought back.
-- SELF-ASSERT: each hunk once and reversing; no other function moved; grants, volatility, definer, search path and owner of the hunked
--   unmoved; the door for `authenticated` alone (not anon, not service_role, not public); the table closed to every client role; no
--   knob moved; client_executable_writers() empty. THE PROBE (rolled back by a raised sentinel) founds its own three accounts and
--   reads only their rows.
-- VERSION: 0593 (0592 is branch square-hull's; this file leans on nothing of it).
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['public.forbid_mutation()', 'public.news_append_only()', 'cmd.found_house(text,text)',
                                    'cmd.report_problem(text,text,text)', 'public.client_rpc_entry_points()'];
  c_door   constant text := 'cmd.delete_account(text)';
  c_a      constant uuid := '00000000-0593-4000-8000-0000000000a1';
  c_b      constant uuid := '00000000-0593-4000-8000-0000000000b1';
  c_c      constant uuid := '00000000-0593-4000-8000-0000000000c1';
  c_mail   constant text := 'apagada.0593@example.test';
  v_t0         timestamptz := clock_timestamp();
  x            record;
  v_def        text;
  v_pre        text;
  v_old        text;
  v_new        text;
  v_n          int;
  v_fn_before  text;
  v_meta       text;
  v_cfg_before text;
  v_lived      boolean := false;
  v_names      text[];
  v_a          uuid;
  v_b          uuid;
  v_r          jsonb;
  v_b_before   text;
  v_ev         uuid;
  v_note       text := '';
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  foreach v_old in array c_hunked || array['public.company_retire(uuid,timestamp with time zone)', 'public.current_player_id()',
      'cmd.assume_identity(uuid)', 'cmd.refuse(text,text,jsonb)', 'cmd.refused_envelope(text,text)', 'public.client_executable_writers()',
      'public.company_name_refusal(text,uuid)', 'public.new_house(uuid,text,text,text,text,text,text,bigint,boolean)'] loop
    if to_regprocedure(v_old) is null then
      raise exception '0593 refuses: % is not in this world', v_old;
    end if;
  end loop;
  if to_regclass('public.company_retirements') is null or to_regclass('public.problem_reports') is null
     or to_regclass('public.nation_race_weeks') is null or to_regclass('public.events') is null or to_regclass('public.world_news') is null
     or to_regclass('public.fleet_lines') is null or to_regclass('public.pirate_bounties') is null or to_regclass('public.route_month_laps') is null then
    raise exception '0593 refuses: a table it reads is not in this world';
  end if;
  if to_regclass('public.deleted_accounts') is not null or to_regprocedure(c_door) is not null then
    raise exception '0593 refuses: its table or its door is already here';
  end if;

  -- ── 1. THE PRE-IMAGES ──
  create temp table pre_0593 (fn text primary key, def text) on commit drop;
  insert into pre_0593 select f, replace(pg_get_functiondef(f::regprocedure), E'\r', '') from unnest(c_hunked) f;
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
    into v_cfg_before from public.world_config c;

  -- ── 2. THE TABLE ──
  -- retention: deleted_accounts, 30 days, trimmed by the next deletion (cmd.delete_account); bounded by one row a deleted account
  create table public.deleted_accounts (
    auth_uid   uuid primary key,
    deleted_at timestamptz not null default now()
  );
  alter table public.deleted_accounts enable row level security;
  revoke all on table public.deleted_accounts from public, anon, authenticated, service_role;
  comment on table public.deleted_accounts is
    '0593: the id of an account deleted by cmd.delete_account, and when. Read by cmd.found_house, cmd.report_problem and the door itself, so a session still open on another device founds and reports nothing and a second call is refused. Nothing else of the account is kept. Rows older than 30 days are removed by the next deletion. Server only.';

  -- ── 3. THE DOOR ──
  execute $f$
create function cmd.delete_account(p_confirm text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $body$
-- 0593: DELETE THE CALLER'S OWN ACCOUNT. No id is passed: the account is the session's (auth.uid()). The company's name typed whole
-- (the word DELETE when the account has no company). One transaction: any refusal, also of the closing, undoes all of it.
--   The company closes by THE one way (public.company_retire, 0509): the row of players stays, nameless and with no account, so every
--   book that points at it stays right. What names the account or the company elsewhere is removed or struck (see the steps).
--   The sign-in (auth.users) is NOT removed here: Supabase removes one through its admin call, on a server
--   (supabase/functions/delete-account, which calls this door with the caller's own session and then removes the sign-in).
-- {ok: true, closed: company_retire's receipt or null}, or a refusal: E_NOT_SIGNED_IN, E_ACCOUNT_DELETED, E_CONFIRM, and the
-- closing's own E_IN_BATTLE, E_CONTRACT_OUT, E_NO_HARBOUR, E_BUSY.
declare
  v_uid     uuid := auth.uid();
  v_typed   text := btrim(coalesce(p_confirm, ''));
  v_player  uuid;
  v_name    text;
  v_ids     uuid[];
  v_names   text[];
  v_gone    text := 'Closed company';
  v_closed  jsonb;
  v_mails   text[] := array[]::text[];
  v_mail    text;
  v_det     text;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error_code', 'E_NOT_SIGNED_IN', 'error_message', 'Sign in first.', 'fixes', '[]'::jsonb);
  end if;
  if exists (select 1 from public.deleted_accounts d where d.auth_uid = v_uid) then
    return jsonb_build_object('ok', false, 'error_code', 'E_ACCOUNT_DELETED', 'error_message', 'This account is deleted.', 'fixes', '[]'::jsonb);
  end if;
  begin
    select p.id, p.company_name into v_player, v_name from public.players p where p.auth_uid = v_uid and not p.is_npc for update;
    if v_player is not null and v_typed <> btrim(v_name) then
      perform cmd.refuse('E_CONFIRM', format('Type your company''s name, %s, to delete your account.', v_name));
    end if;
    if v_player is null and v_typed <> 'DELETE' then
      perform cmd.refuse('E_CONFIRM', 'Type DELETE to delete your account.');
    end if;

    -- the account's email, to find the reports it sent signed out: the session's own claim, and the sign-in's row where this world has one
    v_mail := nullif(btrim(coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'email', '')), '');
    if v_mail is not null then v_mails := v_mails || lower(v_mail); end if;
    if exists (select 1 from information_schema.columns c where c.table_schema = 'auth' and c.table_name = 'users' and c.column_name = 'email') then
      execute 'select nullif(btrim(u.email::text), '''') from auth.users u where u.id = $1' into v_mail using v_uid;
      if v_mail is not null then v_mails := v_mails || lower(v_mail); end if;
    end if;

    -- ── 1. THE RECORD OF HER EARLIER RESTARTS names the account no longer, and carries the closed row's name, not hers. (This is also
    --       why a restart's once-a-day rule, which reads this record by account, does not hold a deletion back.)
    v_ids := array(select r.player_id from public.company_retirements r where r.auth_uid = v_uid);
    v_names := array(select r.company_name from public.company_retirements r where r.auth_uid = v_uid) || coalesce(array[v_name], array[]::text[]);
    update public.company_retirements r
       set auth_uid = null, company_name = (select p.company_name from public.players p where p.id = r.player_id)
     where r.auth_uid = v_uid;

    -- ── 2. HER COMPANY CLOSES, BY THE ONE WAY A COMPANY CLOSES (it raises its own refusals; her coin goes to her capital)
    if v_player is not null then
      v_closed := public.company_retire(v_player, now());
      v_ids := v_ids || v_player;
      update public.company_retirements r
         set auth_uid = null, company_name = (select p.company_name from public.players p where p.id = r.player_id)
       where r.player_id = v_player;
      v_gone := (select p.company_name from public.players p where p.id = v_player);
    end if;
    -- a name of an earlier company of hers that another company carries today is that company's, and is left alone
    v_names := array(select n from unnest(v_names) n where not exists (select 1 from public.players p where lower(p.company_name) = lower(n)));

    -- ── 3. HER COMPANY'S NAME, WHERE THE GAME COPIED IT
    -- the three events that carry it, of every company the account had (the one change public.forbid_mutation lets the book take)
    update public.events e
       set payload = e.payload - 'company' - 'from' - 'to'
     where e.player_id = any (v_ids) and e.kind in ('FOUNDED', 'COMPANY_RENAMED', 'COMPANY_CLOSED')
       and e.payload ?| array['company', 'from', 'to'];
    -- the news of her companies: each takes its closed row's name (the one change public.news_append_only lets the news take)
    update public.world_news w
       set detail = jsonb_set(w.detail, '{words,company}', to_jsonb((select p.company_name from public.players p where p.id = w.company_id)))
     where w.company_id = any (v_ids) and w.detail #>> '{words,company}' is not null;
    -- the last lines of the navy and pirate ships that met her, and a named pirate's record of the ships she took
    update public.fleet_lines l
       set line = l.line || case when l.line ->> 'foe' = any (v_names) then jsonb_build_object('foe', v_gone) else '{}'::jsonb end
                         || case when l.line ->> 'victim' = any (v_names) then jsonb_build_object('victim', v_gone) else '{}'::jsonb end
     where l.line ->> 'foe' = any (v_names) or l.line ->> 'victim' = any (v_names);
    update public.pirate_bounties b
       set took = (select coalesce(jsonb_agg(case when t.j ->> 'house' = any (v_names) then t.j || jsonb_build_object('house', v_gone) else t.j end order by t.i), '[]'::jsonb)
                     from jsonb_array_elements(b.took) with ordinality t(j, i))
     where exists (select 1 from jsonb_array_elements(b.took) t(j) where t.j ->> 'house' = any (v_names));
    -- her routes' month books carry the names she gave her routes, and the closing leaves them
    delete from public.route_month_laps m where m.player_id = any (v_ids);
    -- the country race's settled weeks: her line keeps its points and takes the closed row's name
    update public.nation_race_weeks w
       set champions = (select coalesce(jsonb_agg(case when (c.j ->> 'player')::uuid = any (v_ids)
                                                      then c.j || jsonb_build_object('name', (select p.company_name from public.players p where p.id = (c.j ->> 'player')::uuid))
                                                      else c.j end order by c.i), '[]'::jsonb)
                          from jsonb_array_elements(w.champions) with ordinality c(j, i))
     where exists (select 1 from jsonb_array_elements(w.champions) c(j) where (c.j ->> 'player')::uuid = any (v_ids));

    -- ── 4. WHAT SHE WROTE: every report of the account, and every signed-out report sent with its email
    delete from public.problem_reports r
     where r.auth_uid = v_uid or r.sender_key = v_uid::text or (r.email is not null and lower(btrim(r.email)) = any (v_mails));

    -- ── 5. THE ACCOUNT IS DELETED: a session still open elsewhere founds and reports nothing, and a second call is refused
    delete from public.deleted_accounts d where d.deleted_at < now() - interval '30 days';
    insert into public.deleted_accounts (auth_uid) values (v_uid);
    return jsonb_build_object('ok', true, 'closed', v_closed);
  exception
    when lock_not_available or deadlock_detected then
      return jsonb_build_object('ok', false, 'error_code', 'E_BUSY', 'error_message', 'Your company is busy this moment. Try again.', 'fixes', '[]'::jsonb);
    when others then
      if sqlerrm !~ '^E_[A-Z0-9_]+:' then raise; end if;
      get stacked diagnostics v_det = pg_exception_detail;
      return cmd.refused_envelope(sqlerrm, v_det);
  end;
end
$body$
  $f$;
  execute format('revoke all on function %s from public, anon, authenticated, service_role', c_door::regprocedure);
  execute format('grant execute on function %s to authenticated', c_door::regprocedure);
  comment on function cmd.delete_account(text) is
    '0593: delete the caller''s own account (auth.uid(); no id passed). The company''s name typed (DELETE with no company). The company closes by public.company_retire, its name and the account''s reports are removed, the id goes to public.deleted_accounts. The sign-in itself is removed by the Edge Function delete-account. For `authenticated` alone.';

  -- ── 4. THE HUNKS (each OLD text once in the live body; each reverses) ──
  create temp table hunks_0593 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0593 values
  ('public.forbid_mutation()', 1,
$h$  raise exception '% is append-only: % is not permitted', tg_table_name, tg_op$h$,
$h$  -- 0593: THE SECOND EXEMPTION, as narrow. A deleted account's company name is struck from the three events that carry it
  -- (cmd.delete_account): an UPDATE of public.events that takes the name keys out of the payload of a FOUNDED, COMPANY_RENAMED or
  -- COMPANY_CLOSED event of a CLOSED company, and changes nothing else of the row. No row is deleted by it.
  if tg_op = 'UPDATE' and tg_table_name = 'events' then
    if old.kind in ('FOUNDED', 'COMPANY_RENAMED', 'COMPANY_CLOSED')
       and new.payload = old.payload - 'company' - 'from' - 'to'
       and to_jsonb(new) - 'payload' = to_jsonb(old) - 'payload'
       and exists (select 1 from public.players p where p.id = old.player_id and p.retired_at is not null) then
      return new;
    end if;
  end if;
  raise exception '% is append-only: % is not permitted', tg_table_name, tg_op$h$),
  ('public.news_append_only()', 1,
$h$begin
  raise exception '% is append-only: % is not permitted', tg_table_name, tg_op using errcode = '42501';$h$,
$h$begin
  -- 0593: THE ONE EXEMPTION. A deleted account's company name leaves the news (cmd.delete_account): an UPDATE that sets the company's
  -- name inside detail.words to the name of its CLOSED company's row, and changes nothing else of the news. No news is deleted.
  if tg_op = 'UPDATE' and old.company_id is not null then
    if to_jsonb(new) - 'detail' = to_jsonb(old) - 'detail'
       and new.detail #- '{words,company}' = old.detail #- '{words,company}'
       and new.detail #>> '{words,company}' = (select p.company_name from public.players p where p.id = old.company_id and p.retired_at is not null) then
      return new;
    end if;
  end if;
  raise exception '% is append-only: % is not permitted', tg_table_name, tg_op using errcode = '42501';$h$),
  ('cmd.found_house(text,text)', 1,
$h$  v_player := public.current_player_id();
  if v_player is not null then$h$,
$h$  -- 0593: a deleted account founds nothing (a session still open on another device, until its token runs out)
  if exists (select 1 from public.deleted_accounts d where d.auth_uid = v_uid) then
    return jsonb_build_object('ok', false, 'error_code', 'E_ACCOUNT_DELETED', 'error_message', 'This account is deleted.', 'fixes', '[]'::jsonb);
  end if;

  v_player := public.current_player_id();
  if v_player is not null then$h$),
  ('cmd.report_problem(text,text,text)', 1,
$h$begin
  if char_length(v_text) < 5 then$h$,
$h$begin
  -- 0593: a deleted account's open session reports nothing (a report would name the account again)
  if v_uid is not null and exists (select 1 from public.deleted_accounts d where d.auth_uid = v_uid) then
    return jsonb_build_object('ok', false, 'error_code', 'E_ACCOUNT_DELETED', 'error_message', 'This account is deleted.', 'fixes', '[]'::jsonb);
  end if;
  if char_length(v_text) < 5 then$h$),
  ('public.client_rpc_entry_points()', 1,
$h$      ('cmd',         'restart_company',       'text, text, text'),
$h$,
$h$      ('cmd',         'restart_company',       'text, text, text'),
      -- 0593: the caller's own account is deleted (her company's name typed; no id)
      ('cmd',         'delete_account',        'text'),
$h$);

  for x in select distinct h.fn from hunks_0593 h loop
    v_pre := (select p.def from pre_0593 p where p.fn = x.fn);
    v_def := v_pre;
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0593 h where h.fn = x.fn order by h.ord loop
      if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
        raise exception '0593 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', v_n, x.fn,
          (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
      end if;
      v_def := replace(v_def, v_old, v_new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(x.fn::regprocedure), E'\r', '');
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0593 h where h.fn = x.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, v_new, ''))) / length(v_new) <> 1 then
        raise exception '0593 self-assert FAIL: hunk % of % is not in the new body once', v_n, x.fn;
      end if;
      v_def := replace(v_def, v_new, v_old);
    end loop;
    if v_def <> v_pre then
      raise exception '0593 self-assert FAIL: % does not reverse to its pre-image', x.fn;
    end if;
  end loop;
  if (select count(distinct h.fn) from hunks_0593 h) <> cardinality(c_hunked) then
    raise exception '0593 self-assert FAIL: a listed body has no hunk';
  end if;

  -- ── 5. THE PROBE, rolled back by a raised sentinel (its own three accounts' rows alone) ──
  begin
    select array_agg(c.nm order by c.i) into v_names
      from (select i, 'Casa Apagada 0593 ' || i as nm from generate_series(1, 5000) i
             where not exists (select 1 from public.players p where p.company_name like '% 0593 ' || i) order by i limit 2) c;
    v_a := public.new_house(c_a, v_names[1], 'PRT', (select n.capital_port_code from public.nations n where n.code = 'PRT'));
    v_b := public.new_house(c_b, v_names[2], 'ESP', (select n.capital_port_code from public.nations n where n.code = 'ESP'));
    -- A writes a report signed in, and one signed out with her email; B writes one
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    perform set_config('request.jwt.claims', json_build_object('sub', c_a, 'email', c_mail)::text, true);
    if (cmd.report_problem('Probe 0593: a report of A.')->>'ok')::boolean is not true then
      raise exception '0593 self-assert FAIL: the probe''s report was refused';
    end if;
    insert into public.problem_reports (auth_uid, company, sender_key, body, name, email)
    values (null, null, 'ip:probe-0593', 'Probe 0593: A forgot her password.', 'Ana 0593', upper(c_mail));
    -- a news of A and one of B (rows of the probe's own, by key), and a navy or pirate ship's line naming each
    insert into public.world_news (kind, importance, scope, company_id, key, detail)
    select k.kind, 1, 'company', u.id, 'probe-0593:' || u.id, jsonb_build_object('words', jsonb_build_object('company', u.nm, 'n', '5'))
      from (select kind from public.news_kinds order by kind limit 1) k, (values (v_a, v_names[1]), (v_b, v_names[2])) u(id, nm);
    insert into public.fleet_lines (fleet_id, at, kind, line)
    select f.id, now(), 'STOP', jsonb_build_object('foe', u.nm, 'probe', '0593')
      from (select f.id from public.fleets f where f.player_id not in (v_a, v_b) order by f.id limit 1) f, (values (v_names[1]), (v_names[2])) u(nm);
    insert into public.route_month_laps (route_id, month, player_id, route_name, laps, sold, bought, supplies, repairs, wages, net)
    values (gen_random_uuid(), 1, v_a, 'Rota 0593', 1, 0, 0, 0, 0, 0, 0);
    perform cmd.assume_identity(c_b);
    perform cmd.report_problem('Probe 0593: a report of B.');
    select md5(to_jsonb(p)::text || (select count(*) from public.fleets f where f.player_id = p.id)::text
               || (select count(*) from public.ships s where s.player_id = p.id)::text
               || (select count(*) from public.events e where e.player_id = p.id)::text
               || (select count(*) from public.ledger l where l.player_id = p.id)::text) into v_b_before
      from public.players p where p.id = v_b;

    -- REFUSED, and nothing moves: nobody signed in, a wrong word, the word DELETE with a company, another company's name; B with A's name
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '{}', true);
    if cmd.delete_account(v_names[1])->>'error_code' is distinct from 'E_NOT_SIGNED_IN' then
      raise exception '0593 self-assert FAIL: a call with no session was not refused';
    end if;
    perform cmd.assume_identity(c_b);
    if cmd.delete_account(v_names[1])->>'error_code' is distinct from 'E_CONFIRM' then
      raise exception '0593 self-assert FAIL: B typing A''s name was not refused';
    end if;
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    perform set_config('request.jwt.claims', json_build_object('sub', c_a, 'email', c_mail)::text, true);
    for x in select * from (values ('nope'), ('DELETE'), (''), (null)) t(typed) loop
      v_r := cmd.delete_account(x.typed);
      if (v_r->>'ok')::boolean or v_r->>'error_code' is distinct from 'E_CONFIRM' or coalesce(v_r->>'error_message', '') = '' then
        raise exception '0593 self-assert FAIL: delete_account(%) was not refused E_CONFIRM: %', x.typed, v_r;
      end if;
    end loop;
    if cmd.delete_account(v_names[2])->>'error_code' is distinct from 'E_CONFIRM' then
      raise exception '0593 self-assert FAIL: A typing B''s name was not refused';
    end if;
    if public.current_player_id() is distinct from v_a or exists (select 1 from public.deleted_accounts d where d.auth_uid in (c_a, c_b))
       or (select count(*) from public.problem_reports r where r.body like 'Probe 0593:%') <> 3 then
      raise exception '0593 self-assert FAIL: a refused deletion moved something';
    end if;

    -- THE BOOK IS STILL APPEND-ONLY: the name of a company that is NOT closed cannot be struck, and nothing else of any event changes
    select e.id into v_ev from public.events e where e.player_id = v_a and e.kind = 'FOUNDED';
    if v_ev is null or not exists (select 1 from public.events e where e.id = v_ev and e.payload ->> 'company' = v_names[1]) then
      raise exception '0593 self-assert FAIL: the probe''s founding event does not carry her name (the strike would prove nothing)';
    end if;
    begin
      update public.events set payload = payload - 'company' - 'from' - 'to' where id = v_ev;
      raise exception '0593 self-assert FAIL: an open company''s founding event was changed';
    exception when insufficient_privilege then null;
    end;

    -- DELETED
    v_r := cmd.delete_account('  ' || v_names[1] || ' ');
    if not coalesce((v_r->>'ok')::boolean, false) or v_r->'closed' is null or jsonb_typeof(v_r->'closed') <> 'object' then
      raise exception '0593 self-assert FAIL: the deletion was refused: %', v_r;
    end if;
    if not exists (select 1 from public.players p where p.id = v_a and p.auth_uid is null and p.nation_id is null and p.retired_at is not null
                      and p.ducats = 0 and p.company_name like 'Closed company %')
       or exists (select 1 from public.fleets f where f.player_id = v_a) or exists (select 1 from public.ships s where s.player_id = v_a) then
      raise exception '0593 self-assert FAIL: her company is not closed: %', (select to_jsonb(p) from public.players p where p.id = v_a);
    end if;
    if exists (select 1 from public.company_retirements r where r.player_id = v_a and (r.auth_uid is not null or r.company_name not like 'Closed company %'))
       or (select count(*) from public.company_retirements r where r.player_id = v_a) <> 1 then
      raise exception '0593 self-assert FAIL: the record of her closing still names her';
    end if;
    if exists (select 1 from public.events e where e.player_id = v_a and e.payload::text ilike '%' || v_names[1] || '%')
       or (select count(*) from public.events e where e.player_id = v_a and e.kind in ('FOUNDED', 'COMPANY_CLOSED')) <> 2
       or (select sum(l.ducats_delta) from public.ledger l where l.player_id = v_a) <> 0 then
      raise exception '0593 self-assert FAIL: an event of hers still carries her name, an event was lost, or her ledger does not close at 0';
    end if;
    if (select count(*) from public.problem_reports r where r.body like 'Probe 0593:%') <> 1
       or not exists (select 1 from public.problem_reports r where r.body = 'Probe 0593: a report of B.' and r.auth_uid = c_b) then
      raise exception '0593 self-assert FAIL: her reports are not gone, or B''s is';
    end if;
    if not exists (select 1 from public.deleted_accounts d where d.auth_uid = c_a) or public.current_player_id() is not null
       or public.company_name_refusal(v_names[1], null) is not null then
      raise exception '0593 self-assert FAIL: the account is not marked deleted, still resolves to a company, or her name is not free';
    end if;
    if (select w.detail #>> '{words,company}' from public.world_news w where w.key = 'probe-0593:' || v_a) is distinct from (select p.company_name from public.players p where p.id = v_a)
       or (select w.detail #>> '{words,company}' from public.world_news w where w.key = 'probe-0593:' || v_b) is distinct from v_names[2]
       or (select count(*) from public.fleet_lines l where l.line ->> 'probe' = '0593' and l.line ->> 'foe' = v_names[1]) <> 0
       or (select count(*) from public.fleet_lines l where l.line ->> 'probe' = '0593' and l.line ->> 'foe' = v_names[2]) <> 1
       or (select count(*) from public.fleet_lines l where l.line ->> 'probe' = '0593') <> 2
       or exists (select 1 from public.route_month_laps m where m.player_id = v_a) then
      raise exception '0593 self-assert FAIL: her name is still in the news, on a ship''s line or on a route''s month, or B''s was touched';
    end if;
    -- THE NEWS IS STILL APPEND-ONLY: a closed company's news takes its closed name alone; an open company's takes nothing; none is deleted
    begin
      update public.world_news set detail = jsonb_set(detail, '{words,company}', '"Another name"') where key = 'probe-0593:' || v_a;
      raise exception '0593 self-assert FAIL: a closed company''s news took another name';
    exception when insufficient_privilege then null;
    end;
    begin
      update public.world_news set detail = jsonb_set(detail, '{words,n}', '"6"') where key = 'probe-0593:' || v_a;
      raise exception '0593 self-assert FAIL: a closed company''s news took a change that is not its name';
    exception when insufficient_privilege then null;
    end;
    begin
      update public.world_news set detail = jsonb_set(detail, '{words,company}', '"Closed company"') where key = 'probe-0593:' || v_b;
      raise exception '0593 self-assert FAIL: an open company''s news was changed';
    exception when insufficient_privilege then null;
    end;
    begin
      delete from public.world_news where key = 'probe-0593:' || v_a;
      raise exception '0593 self-assert FAIL: a news was deleted';
    exception when insufficient_privilege then null;
    end;
    -- a struck event takes nothing more, and no other event of the closed company changes
    begin
      update public.events set payload = '{}'::jsonb where id = v_ev;
      raise exception '0593 self-assert FAIL: a closed company''s event took a change that is not the strike';
    exception when insufficient_privilege then null;
    end;
    begin
      update public.events set created_at = created_at + interval '1 second' where id = v_ev;
      raise exception '0593 self-assert FAIL: a closed company''s event took a change of another column';
    exception when insufficient_privilege then null;
    end;
    begin
      delete from public.events where id = v_ev;
      raise exception '0593 self-assert FAIL: an event was deleted';
    exception when insufficient_privilege then null;
    end;

    -- AFTER: a second call, a founding and a report from her open session are refused; B is as she was
    if cmd.delete_account(v_names[1])->>'error_code' is distinct from 'E_ACCOUNT_DELETED'
       or cmd.delete_account('DELETE')->>'error_code' is distinct from 'E_ACCOUNT_DELETED'
       or cmd.found_house(v_names[1], 'PRT')->>'error_code' is distinct from 'E_ACCOUNT_DELETED'
       or cmd.report_problem('Probe 0593: after the deletion.')->>'error_code' is distinct from 'E_ACCOUNT_DELETED'
       or exists (select 1 from public.players p where p.auth_uid = c_a) then
      raise exception '0593 self-assert FAIL: a deleted account''s open session was not refused';
    end if;
    if (select md5(to_jsonb(p)::text || (select count(*) from public.fleets f where f.player_id = p.id)::text
               || (select count(*) from public.ships s where s.player_id = p.id)::text
               || (select count(*) from public.events e where e.player_id = p.id)::text
               || (select count(*) from public.ledger l where l.player_id = p.id)::text)
          from public.players p where p.id = v_b) is distinct from v_b_before then
      raise exception '0593 self-assert FAIL: the other company was touched';
    end if;

    -- AN ACCOUNT WITH NO COMPANY: the word DELETE, exact
    perform cmd.assume_identity(c_c);
    if cmd.delete_account('delete')->>'error_code' is distinct from 'E_CONFIRM'
       or cmd.delete_account(v_names[2])->>'error_code' is distinct from 'E_CONFIRM' then
      raise exception '0593 self-assert FAIL: an account with no company was not asked for the word DELETE';
    end if;
    v_r := cmd.delete_account('DELETE');
    if not coalesce((v_r->>'ok')::boolean, false) or v_r->'closed' <> 'null'::jsonb
       or not exists (select 1 from public.deleted_accounts d where d.auth_uid = c_c) then
      raise exception '0593 self-assert FAIL: an account with no company was not deleted: %', v_r;
    end if;
    v_note := 'seven bad presses moved nothing; one deletion: the company closed by company_retire, its name out of its events, its record, the news and a ship''s line, her two reports gone and B''s kept, the id marked; a second call, a founding and a report refused; B untouched; an account with no company deleted by the word DELETE; the book and the news took the strike and nothing else';
    raise exception using errcode = 'ZX593', message = 'PROBE_ROLLBACK_0593';
  exception when sqlstate 'ZX593' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.players p where p.auth_uid in (c_a, c_b, c_c) or p.company_name like 'Casa Apagada 0593 %')
     or exists (select 1 from public.deleted_accounts) or exists (select 1 from public.problem_reports r where r.body like 'Probe 0593:%')
     or exists (select 1 from public.world_news w where w.key like 'probe-0593:%') or exists (select 1 from public.fleet_lines l where l.line ->> 'probe' = '0593') then
    raise exception '0593 self-assert FAIL: the probe did not run to its end, or left something behind';
  end if;

  -- ── 6. THE SELF-ASSERT: the catalog, the grants, the walls, the knobs ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))
         and p.oid <> c_door::regprocedure) <> v_fn_before then
    raise exception '0593 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0593 self-assert FAIL: the grants, volatility, definer, search path or owner of a cut body moved';
  end if;
  if not has_function_privilege('authenticated', c_door, 'execute') or has_function_privilege('anon', c_door, 'execute')
     or has_function_privilege('service_role', c_door, 'execute')
     or exists (select 1 from pg_proc p cross join lateral aclexplode(p.proacl) a
                 where p.oid = c_door::regprocedure and a.privilege_type = 'EXECUTE'
                   and a.grantee <> p.proowner and a.grantee <> (select r.oid from pg_roles r where r.rolname = 'authenticated')) then
    raise exception '0593 self-assert FAIL: the door is not for authenticated alone: %', (select p.proacl from pg_proc p where p.oid = c_door::regprocedure);
  end if;
  if (select p.provolatile from pg_proc p where p.oid = c_door::regprocedure) <> 'v' or not (select p.prosecdef from pg_proc p where p.oid = c_door::regprocedure) then
    raise exception '0593 self-assert FAIL: the door is not a volatile definer';
  end if;
  if (select count(*) from public.client_executable_writers()) <> 0 or (select count(*) from public.client_write_grants()) <> 0 then
    raise exception '0593 self-assert FAIL: a client role can execute a writer that is not a declared entry point, or holds a write';
  end if;
  if (select count(*) from public.client_rpc_entry_points() e where e.schema_name = 'cmd' and e.function_name = 'delete_account' and e.fn is not null) <> 1 then
    raise exception '0593 self-assert FAIL: the door is not a client entry point';
  end if;
  if exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) g(r)
              where has_table_privilege(g.r, 'public.deleted_accounts', 'select,insert,update,delete,truncate'))
     or not (select c.relrowsecurity from pg_class c where c.oid = 'public.deleted_accounts'::regclass) then
    raise exception '0593 self-assert FAIL: the table is not closed to every client role';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) <> v_cfg_before then
    raise exception '0593 self-assert FAIL: a knob moved';
  end if;
  if clock_timestamp() - v_t0 > interval '45 seconds' then
    raise exception '0593 self-assert FAIL: the file took % (budget 45 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0593 self-assert ok: AN ACCOUNT CAN BE DELETED. Five hunks once and reversing (forbid_mutation, news_append_only, found_house, report_problem, client_rpc_entry_points); one table and one door (authenticated alone) new; no other function, grant or knob moved. Probe (rolled back): %. % ms.',
    v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
  drop table hunks_0593;
  drop table pre_0593;
end $m$;
