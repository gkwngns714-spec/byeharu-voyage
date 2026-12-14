-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none
-- 0575 - A PLAYER CAN REPORT A PROBLEM  (one table, one door, one sanctioned anon door; no switch, no knob, no cron job)
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER, 2026-12-14 (launch blockers for friends, launch 22 Dec): "REPORT A PROBLEM: in Menu and on the sign-in screen, a short form
--   (text + optional email/name for signed-out) saved to a new server table through one cmd door; rate-limited per user/IP sensibly; RLS so
--   players cannot read others' reports. A read script under scripts/ops/ for agents to list new reports." There is no email sender, so a
--   forgotten password is a report too: the sign-in screen says so, and the owner resets it by hand.
-- WHAT:
--   public.problem_reports  one row a report: when, who (auth_uid and company when signed in), the text, an optional name and email, the
--     sender's key (the account, or a hash of the address when signed out), handled_at (null = new). No client role can touch it (RLS on,
--     no policy, every grant revoked); the server and the owner's read script alone.
--   cmd.report_problem(p_text, p_name, p_email)  THE DOOR, for a signed-in captain AND for a signed-out visitor (the sign-in screen).
--     {ok: true} or a refusal: E_REPORT_EMPTY (under 5 characters), E_REPORT_LONG (over 2,000), E_REPORT_EMAIL (no @), E_REPORT_SLOW (the
--     rate limit). THE RATE LIMIT, one rule in the door: signed in, 5 an hour and 20 a day for the account; signed out, 3 an hour and 6 a
--     day for the address (PostgREST's x-forwarded-for, hashed; no address known = one shared key), and 60 an hour in all for every
--     signed-out sender together (an address can be forged, the total cannot).
-- THE ONE ANON EXCEPTION (decided by default; the owner's order needs it): until now anon could execute NOTHING that writes (0018's law,
--   proof 03). This door is the single sanctioned exception: `grant usage on schema cmd to anon` (every other cmd definer stays
--   revoked from anon, asserted below by count; the two pure text helpers cmd.fold and cmd.parse_number were always open to all) and public.client_executable_writers() (the law's one reading) names it as sanctioned
--   for anon, so the law still reads "zero rows" and a second anon door would still be a red.
-- NOT CHANGED: any other function, knob, table or grant.
-- LOAD: one insert and two counts by key (problem_reports_sender_created) a press. A press of a person; NEVER ON THE BEAT.
-- budget: one table (public.problem_reports), one index on it; no cron job, no autovacuum or fillfactor setting; no reader added to any tick.
-- retention: problem_reports, none, bounded by the rate limit above (at most 20 a day an account, 6 a day an address, 60 an hour for all
--   signed-out senders; a few rows a day in practice); the owner closes a report with handled_at and may delete old ones by hand.
-- LOCKS: CREATE TABLE and CREATE INDEX on a new table, CREATE FUNCTION, CREATE OR REPLACE x2 by hunks, GRANT USAGE on schema cmd (a catalog
--   write); lock_timeout 5 s. TIME: a second (the probe). BUDGET: statement_timeout 60 s; fails above 45 s.
-- THIS NEEDS A db push BEFORE ITS CLIENT IS MERGED (a client that asks a world without the door is answered E_NO_SUCH_RPC).
-- ROLLBACK (forward): a migration reversing the two hunks, `revoke usage on schema cmd from anon`, and dropping the door and the table.
-- SELF-ASSERT: each hunk once and reversing; no other function moved; the door executable by anon and authenticated, no other cmd
--   function by anon, client_executable_writers() empty, the table closed to every client role. THE PROBE (rolled back): a signed-in
--   report is kept with her account and company; the refusals; the 6th report in an hour refused; a signed-out report is kept with no
--   account; only the probe's own rows are read.
-- VERSION: 0575 (0574 is the route in the quest chain; this file leans on nothing of it).
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['public.client_rpc_entry_points()', 'public.client_executable_writers()'];
  c_new    constant text[] := array['cmd.report_problem(text,text,text)'];
  c_door   constant text := 'cmd.report_problem(text,text,text)';
  c_a      constant uuid := '00000000-0575-4000-8000-0000000000a1';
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
  v_a          uuid;
  v_r          jsonb;
  v_i          int;
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if to_regprocedure('public.client_rpc_entry_points()') is null or to_regprocedure('public.client_executable_writers()') is null
     or to_regprocedure('cmd.assume_identity(uuid)') is null
     or to_regprocedure('public.current_player_id()') is null then
    raise exception '0575 refuses: the registry, the writers law, the identity door or the founding is not in this world';
  end if;
  if to_regclass('public.problem_reports') is not null or to_regprocedure('cmd.report_problem(text,text,text)') is not null then
    raise exception '0575 refuses: its table or its door is already here';
  end if;

  -- ── 1. THE PRE-IMAGES ──
  create temp table pre_0575 (fn text primary key, def text) on commit drop;
  insert into pre_0575 select f, replace(pg_get_functiondef(f::regprocedure), E'\r', '') from unnest(c_hunked) f;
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
  -- retention: problem_reports, none, bounded by the door's rate limit (a few rows a day; the owner deletes old ones by hand)
  create table public.problem_reports (
    id          bigint generated always as identity primary key,
    created_at  timestamptz not null default now(),
    auth_uid    uuid,
    company     text,
    sender_key  text not null,
    body        text not null check (char_length(body) between 5 and 2000),
    name        text check (char_length(name) <= 60),
    email       text check (char_length(email) <= 120),
    handled_at  timestamptz
  );
  create index problem_reports_sender_created on public.problem_reports (sender_key, created_at);
  alter table public.problem_reports enable row level security;
  revoke all on table public.problem_reports from public, anon, authenticated;
  comment on table public.problem_reports is
    '0575: what players report (cmd.report_problem). auth_uid and company when signed in; sender_key = the account, or a hash of the address when signed out. handled_at null = new. No client role reads or writes it: the owner''s read script (scripts/ops/reports) lists the new ones.';

  -- ── 3. THE DOOR ──
  execute $f$
create function cmd.report_problem(p_text text, p_name text default null, p_email text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $body$
-- 0575: A PLAYER REPORTS A PROBLEM (signed in, or signed out from the sign-in screen). One door, one rate limit. {ok: true} or a refusal
-- envelope (E_REPORT_EMPTY / E_REPORT_LONG / E_REPORT_EMAIL / E_REPORT_SLOW). The text is trimmed; an empty name or email is none.
declare
  v_uid    uuid := auth.uid();
  v_text   text := btrim(coalesce(p_text, ''));
  v_name   text := nullif(btrim(coalesce(p_name, '')), '');
  v_email  text := nullif(btrim(coalesce(p_email, '')), '');
  v_head   jsonb := nullif(current_setting('request.headers', true), '')::jsonb;
  v_ip     text := nullif(btrim(split_part(coalesce(v_head ->> 'x-forwarded-for', ''), ',', 1)), '');
  v_key    text;
  v_hour   int;
  v_day    int;
  v_all    int;
  v_company text;
  v_slow   constant jsonb := jsonb_build_object('ok', false, 'error_code', 'E_REPORT_SLOW',
             'error_message', 'Too many reports just now. Try again later.', 'fixes', '[]'::jsonb);
begin
  if char_length(v_text) < 5 then
    return jsonb_build_object('ok', false, 'error_code', 'E_REPORT_EMPTY', 'error_message', 'Write a few words.', 'fixes', '[]'::jsonb);
  end if;
  if char_length(v_text) > 2000 then
    return jsonb_build_object('ok', false, 'error_code', 'E_REPORT_LONG', 'error_message', 'Keep it under 2,000 characters.', 'fixes', '[]'::jsonb);
  end if;
  if v_email is not null and (v_email !~ '^[^@\s]+@[^@\s]+$' or char_length(v_email) > 120) then
    return jsonb_build_object('ok', false, 'error_code', 'E_REPORT_EMAIL', 'error_message', 'That email does not look right.', 'fixes', '[]'::jsonb);
  end if;
  v_name := left(v_name, 60);
  v_key := case when v_uid is not null then v_uid::text else 'ip:' || md5(coalesce(v_ip, 'none')) end;
  select count(*) filter (where r.created_at > now() - interval '1 hour'), count(*)
    into v_hour, v_day
    from public.problem_reports r where r.sender_key = v_key and r.created_at > now() - interval '1 day';
  if v_uid is not null then
    if v_hour >= 5 or v_day >= 20 then return v_slow; end if;
    select p.company_name into v_company from public.players p where p.auth_uid = v_uid;
  else
    if v_hour >= 3 or v_day >= 6 then return v_slow; end if;
    select count(*) into v_all from public.problem_reports r where r.auth_uid is null and r.created_at > now() - interval '1 hour';
    if v_all >= 60 then return v_slow; end if;
  end if;
  insert into public.problem_reports (auth_uid, company, sender_key, body, name, email)
  values (v_uid, v_company, v_key, v_text, v_name, v_email);
  return jsonb_build_object('ok', true);
end
$body$
  $f$;

  execute format('revoke all on function %s from public, anon, authenticated, service_role', 'cmd.report_problem(text,text,text)'::regprocedure);
  execute format('grant execute on function %s to anon, authenticated', 'cmd.report_problem(text,text,text)'::regprocedure);
  grant usage on schema cmd to anon;
  comment on function cmd.report_problem(text, text, text) is
    '0575: a player reports a problem, signed in or out (the sign-in screen): text, optional name and email. {ok} or E_REPORT_EMPTY / LONG / EMAIL / SLOW. Rate-limited in the door. The ONE function anon may execute (public.client_executable_writers() names it).';

  -- ── 4. THE HUNKS ──
  create temp table hunks_0575 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0575 values
  ('public.client_rpc_entry_points()', 1,
$h$      ('cmd',         'hide_quests',           'boolean'),$h$,
$h$      ('cmd',         'hide_quests',           'boolean'),
      -- 0575: a player reports a problem (signed in, or signed out from the sign-in screen)
      ('cmd',         'report_problem',        'text, text, text'),$h$),
  ('public.client_executable_writers()', 1,
$h$              and p.oid in (select e.fn::oid from public.client_rpc_entry_points() e
                             where e.fn is not null))$h$,
$h$              and p.oid in (select e.fn::oid from public.client_rpc_entry_points() e
                             where e.fn is not null))
     -- 0575: the ONE door anon may execute (the sign-in screen's report); a second one is still a red
     and not (g.role_name = 'anon' and p.oid = 'cmd.report_problem(text,text,text)'::regprocedure)$h$);

  for x in select distinct h.fn from hunks_0575 h loop
    v_pre := (select p.def from pre_0575 p where p.fn = x.fn);
    v_def := v_pre;
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0575 h where h.fn = x.fn order by h.ord loop
      if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
        raise exception '0575 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', v_n, x.fn,
          (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
      end if;
      v_def := replace(v_def, v_old, v_new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(x.fn::regprocedure), E'\r', '');
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0575 h where h.fn = x.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, v_new, ''))) / length(v_new) <> 1 then
        raise exception '0575 self-assert FAIL: hunk % of % is not in the new body once', v_n, x.fn;
      end if;
      v_def := replace(v_def, v_new, v_old);
    end loop;
    if v_def <> v_pre then
      raise exception '0575 self-assert FAIL: % does not reverse to its pre-image', x.fn;
    end if;
  end loop;

  -- ── 5. THE PROBE (rolled back): a signed-in report, the refusals, the rate limit, a signed-out report ──
  begin
    v_a := public.new_house(c_a, 'Casa Aviso 0575', 'PRT');
    perform cmd.assume_identity(c_a);
    v_r := cmd.report_problem('  The map will not open.  ', ' Ana ', ' ana@example.com ');
    if (v_r ->> 'ok')::boolean is not true
       or (select count(*) from public.problem_reports r where r.auth_uid = c_a and r.company = 'Casa Aviso 0575'
              and r.body = 'The map will not open.' and r.name = 'Ana' and r.email = 'ana@example.com' and r.sender_key = c_a::text and r.handled_at is null) <> 1 then
      raise exception '0575 self-assert FAIL: a signed-in report is not kept trimmed with her account and company: %', v_r;
    end if;
    if cmd.report_problem('hi')->>'error_code' is distinct from 'E_REPORT_EMPTY'
       or cmd.report_problem(null)->>'error_code' is distinct from 'E_REPORT_EMPTY'
       or cmd.report_problem(repeat('x', 2001))->>'error_code' is distinct from 'E_REPORT_LONG'
       or cmd.report_problem('A real problem here.', null, 'not an email')->>'error_code' is distinct from 'E_REPORT_EMAIL' then
      raise exception '0575 self-assert FAIL: a refusal is not the one it should be';
    end if;
    for v_i in 2..5 loop
      if (cmd.report_problem('Another problem ' || v_i)->>'ok')::boolean is not true then
        raise exception '0575 self-assert FAIL: report % of an hour is refused', v_i;
      end if;
    end loop;
    if cmd.report_problem('One too many for the hour')->>'error_code' is distinct from 'E_REPORT_SLOW' then
      raise exception '0575 self-assert FAIL: the 6th report of an hour is not refused';
    end if;
    -- signed out: no account in the claim; the key is the address (none here: one shared key)
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '{}', true);   -- Supabase's auth.uid() reads this too
    v_r := cmd.report_problem('I forgot my password.', 'Ben', 'ben@example.com');
    if (v_r ->> 'ok')::boolean is not true
       or (select count(*) from public.problem_reports r where r.auth_uid is null and r.company is null and r.body = 'I forgot my password.'
              and r.sender_key = 'ip:' || md5('none') and r.email = 'ben@example.com') <> 1 then
      raise exception '0575 self-assert FAIL: a signed-out report is not kept with no account: %', v_r;
    end if;
    raise exception using errcode = 'ZX575', message = 'PROBE_ROLLBACK_0575';
  exception when sqlstate 'ZX575' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.players p where p.company_name = 'Casa Aviso 0575')
     or exists (select 1 from public.problem_reports r where r.body in ('I forgot my password.', 'The map will not open.')) then
    raise exception '0575 self-assert FAIL: the probe did not run to its end, or left something behind';
  end if;

  -- ── 6. THE SELF-ASSERT: the catalog, the grants, the walls, the knobs ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_new) u(q)))) <> v_fn_before then
    raise exception '0575 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0575 self-assert FAIL: the grants, volatility, definer, search path or owner of a cut body moved';
  end if;
  if not has_function_privilege('anon', c_door, 'execute') or not has_function_privilege('authenticated', c_door, 'execute')
     or has_function_privilege('service_role', c_door, 'execute')
     or not has_schema_privilege('anon', 'cmd', 'usage')
     or (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          where n.nspname = 'cmd' and p.prosecdef and has_function_privilege('anon', p.oid, 'execute')) <> 1 then
    raise exception '0575 self-assert FAIL: the door is not executable by anon and authenticated, or anon can execute another definer in cmd';
  end if;
  if (select p.provolatile from pg_proc p where p.oid = c_door::regprocedure) <> 'v' or not (select p.prosecdef from pg_proc p where p.oid = c_door::regprocedure) then
    raise exception '0575 self-assert FAIL: the door is not a volatile definer';
  end if;
  if (select count(*) from public.client_executable_writers()) <> 0 then
    raise exception '0575 self-assert FAIL: a client role can still execute a writer that is not a declared entry point';
  end if;
  if (select count(*) from public.client_rpc_entry_points() e where e.schema_name = 'cmd' and e.function_name = 'report_problem' and e.fn is not null) <> 1 then
    raise exception '0575 self-assert FAIL: the door is not a client entry point';
  end if;
  if has_table_privilege('anon', 'public.problem_reports', 'select') or has_table_privilege('authenticated', 'public.problem_reports', 'select')
     or has_table_privilege('anon', 'public.problem_reports', 'insert') or has_table_privilege('authenticated', 'public.problem_reports', 'insert')
     or not (select c.relrowsecurity from pg_class c where c.oid = 'public.problem_reports'::regclass) then
    raise exception '0575 self-assert FAIL: the reports table is not closed to every client role';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) <> v_cfg_before then
    raise exception '0575 self-assert FAIL: a knob moved';
  end if;
  if clock_timestamp() - v_t0 > interval '45 seconds' then
    raise exception '0575 self-assert FAIL: the file took % (budget 45 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0575 self-assert ok: A PLAYER CAN REPORT A PROBLEM. Two hunks once and reversing (client_rpc_entry_points, client_executable_writers); one table and one door new; no other function, grant or knob moved. % ms.',
    round(extract(epoch from clock_timestamp() - v_t0) * 1000);
  drop table hunks_0575;
  drop table pre_0575;
end $m$;
