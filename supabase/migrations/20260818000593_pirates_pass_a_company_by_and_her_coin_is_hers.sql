-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none
-- 0593 - PIRATES PASS A COMPANY BY, AND HER COIN IS HERS TO READ  (one knob moved, one switch darkened, two hunks; no table, no door, no cron job)
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER, 2026-12-21 (the day before launch), on the launch review's decisions 6 and 7: "do all the recommendations".
--
-- 6. PIRATES DO NOT ATTACK A PLAYER'S SHIP UNTIL FIGHTING COMES BACK.
--   WHY: Combat is hidden at launch (the launch list), yet a company's ship was still raided: she lost coin to a fight she cannot see.
--   TODAY: a pirate reaches a player's ship by two doors, and both already ask ONE rule, public.raid_spares (0565, "this raid passes
--     her by"): voyage.hazard_roll (a voyage day's PIRATES roll) and public.raid_target (a named pirate ship's pick, through
--     public.raid_spares_fleet). The rule spares her when the coin the asker drew, a figure in [0, 1), is under
--     world_config.raid_company_pass, while raids_softened_enabled is lit. Production 2026-12-21 (read only): raids_softened_enabled
--     true (lit by the owner), raid_company_pass 0.5: half of them still found her.
--   WHAT: raid_company_pass 0.5 -> 1. Every coin is under 1, so every PIRATES day and every named pirate passes a player's company by.
--     No body is cut: the knob is 0565's own, and 1 is inside its meaning ("the share of raids on a player's company that pass her by").
--   NPC AGAINST NPC STAYS: the rule answers false for a merchant house, a crown's cargo ship and a navy (players.is_npc; public.fleet_kind
--     COMPANY alone), so the pirates raid the world's ships as before.
--   THE WAY BACK (the owner's): set raid_company_pass to 0.5 again (half) or 0 (none pass).
--   IT BITES ONLY WHILE raids_softened_enabled IS LIT. That switch is the owner's and this file does not touch it. So that no world is
--     left with pirates at sea and a company unspared, this file REFUSES to apply where the pirates are lit (public.pirates_on) and
--     raids_softened_enabled is dark. Production has both lit. A world built from the chain has both dark: no pirate ship sails there.
--   THE THIRD DOOR, THE EARLY SIGHTING (0477; found by the review): once in a young company's life (Trading 3 and up, under Master, a
--     near trip with cargo) a weak named pirate opens a real RAID on her through public.early_sighting_open, which does NOT ask
--     public.raid_spares: the knob above never reaches it. Its switch early_sighting_enabled is LIT on production (since 2026-11-23;
--     read 2026-12-21: true, no row in public.early_sightings yet), and a launch day's new companies are exactly whom it sights.
--     WHAT: early_sighting_enabled -> false, the feature's own quick rollback (0477): a departure sets nothing, the minute's step
--     answers {} and opens nothing, world.early_sighting reads {"on": false}, so the Buy & sell sheet's "If attacked" line is not
--     drawn. A sighting already open is fought and closed by the raids' own close. THE WAY BACK (the owner's): light it again
--     when fighting comes back, with the knob.
--   NOT THIS FILE'S: a choice at sea (0486: a storm, a wreck, a strange sail; her ledger's SEA_LOSS) is not a pirate's attack. It is an
--     event she answers, with a safe default, behind its own switch sea_choices_enabled. It is left as it is.
--
-- 7a. A COMPANY'S COIN IS HERS TO READ.
--   WHY: world.money_feed (0235; STABLE, definer, executable by authenticated) read public.ledger with no owner filter: any signed-in
--     caller was served every company's name and every coin she gained or lost.
--   WHAT (one hunk): the ledger half reads the caller's own company only (player_id = public.current_player_id(); it rides the index
--     ledger_player_created). A caller with no company is served no ledger row.
--   DECIDED BY DEFAULT: the cities' book (public.treasury_flows) is still served. A city's row names the city, never a company; the
--     city purses are the world's own figures (World money, the Stats faces). The owner may close it: one more hunk.
--   THE CLIENT: its one caller (src/features/stats/moneyFeed.ts) merges whatever rows come and keeps its own "mine" by the row's `own`
--     flag: it needs no change. The Stats tab is hidden at launch (the launch list); the function was callable all the same.
--
-- 7b. THE ATTACK DOOR DOES NOT SAY WHETHER A SHIP EXISTS.
--   WHY: public.attack_for (under cmd.attack and cmd.preview_attack) refused E_NOT_FOUND for an id that is no fleet, E_HUMAN_TARGET for
--     a company's fleet and E_NOT_A_TARGET for a merchant's: three answers, so a caller could ask whether an id is a fleet and whose.
--   WHAT (one hunk): ONE refusal for every target she may not attack, whether it exists or not: E_NOT_A_TARGET, "that ship cannot be
--     attacked". The three tests become one. A target she may attack (a crown's cargo ship, a navy ship, a pirate ship: each is drawn
--     on the map for everyone) is judged on as before.
--   NO PLAYER FIGHTS A PLAYER, as before: public.attack_for still refuses a company's fleet before anything moves (now by this one
--     refusal), and public.battle_open's own E_HUMAN_TARGET, the last wall, is untouched.
--
-- NOT CHANGED: public.raid_spares, public.raid_spares_fleet, public.raid_target, voyage.hazard_roll, public.battle_open, cmd.attack,
--   cmd.preview_attack, the early sighting's five functions, every other knob (raids_softened_enabled among them), every grant,
--   table, cron job and beat step.
-- LOAD: none added. The feed's ledger half reads one company's rows by (player_id, created_at desc) instead of the whole book's tail.
-- budget: no table, no cron job, no autovacuum or fillfactor setting; two world_config rows updated.
-- LOCKS: CREATE OR REPLACE x2 (by hunks), one UPDATE of world_config; lock_timeout 5 s. TIME: under a second.
--   BUDGET: statement_timeout 60 s; fails above 45 s.
-- A VOYAGE UNDER WAY: voyage.hazard_roll reads the knob when a day is rolled, so a PIRATES day not yet settled passes her by from the
--   moment this file lands (as it did the day the owner lit raids_softened_enabled). A settled day is not re-read.
-- NO CLIENT WAITS ON THIS: no new function. The client's part is the words of the one refusal.
-- ROLLBACK (forward): raid_company_pass back to 0.5; early_sighting_enabled back to true; reverse the two hunks (their OLD texts are below verbatim).
-- SELF-ASSERT: each hunk once and reversing; no other function moved; the grants, volatility, definer, search path and owner of the two
--   cut bodies unmoved; the writers law zero; no other knob moved; the knob is 1; the early sighting dark (the switch false, a
--   departure's plan false, the minute's step {}). THE PROBE (rolled back): two new houses at Lisbon
--   and, where the world has one, a merchant's fleet. With raids_softened_enabled lit in the probe: the rule spares the company at
--   every coin and her fleet from a named pirate, never a merchant's; with the knob at 0 it spares her at none (the knob is what does
--   it). The feed, read as the first house, serves each of her own ledger rows, none of the second house's (who has rows), and no
--   ledger row to a caller with no company. The attack door, lit in the probe, gives the same refusal, to the letter, for an id that
--   is no fleet, the other house's fleet, her own fleet and a merchant's fleet, by the core, the press and the dry run.
-- VERSION: 0593 is a PLACEHOLDER while five builders work side by side; at its deploy the file is renumbered to the head + 1.
--   This file leans on 0235 (the feed), 0327 (the attack) and 0565 (the rule and its knob).
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['world.money_feed(timestamp with time zone,integer)',
                                    'public.attack_for(uuid,uuid,uuid,integer,timestamp with time zone)'];
  c_knob   constant text := 'raid_company_pass';
  c_sight  constant text := 'early_sighting_enabled';   -- the third door's own switch (0477)
  c_a      constant uuid := '00000000-0593-4000-8000-0000000000a1';
  c_b      constant uuid := '00000000-0593-4000-8000-0000000000b1';
  c_no     constant text := 'E_NOT_A_TARGET: that ship cannot be attacked';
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
  v_was        jsonb;
  v_sight_was  jsonb;
  v_sight_rows int;
  v_soft       boolean;
  v_lived      boolean := false;
  v_a          uuid;
  v_b          uuid;
  v_fa         uuid;
  v_fb         uuid;
  v_m          uuid;
  v_mp         uuid;
  v_r          jsonb;
  v_mine       int;
  v_hers       int;
  v_tg         uuid;
  v_err        text;
  v_env        jsonb;
  v_env0       jsonb;
  v_note       text;
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if exists (select 1 from unnest(c_hunked || array['public.raid_spares(uuid,uuid,timestamp with time zone,numeric)',
                                                    'public.raid_spares_fleet(uuid,uuid,timestamp with time zone)',
                                                    'public.raids_soft_on()', 'public.pirates_on()', 'public.attack_on()',
                                                    'cmd.attack(uuid,uuid,integer)', 'cmd.preview_attack(uuid,uuid)',
                                                    'public.client_executable_writers()', 'cmd.assume_identity(uuid)',
                                                    'public.current_player_id()',
                                                    'public.early_sighting_plan(uuid,timestamp with time zone)',
                                                    'public.early_sighting_step(timestamp with time zone)']) f
              where to_regprocedure(f) is null) then
    raise exception '0593 refuses: the feed (0235), the attack (0327), the early sighting (0477) or the rule of a spared raid (0565) is not in this world';
  end if;
  select c.value into v_was from public.world_config c where c.key = c_knob;
  if v_was is null then
    raise exception '0593 refuses: the knob raid_company_pass (0565) is not in this world';
  end if;
  select c.value into v_sight_was from public.world_config c where c.key = c_sight;
  if v_sight_was is null or to_regclass('public.early_sightings') is null then
    raise exception '0593 refuses: the switch early_sighting_enabled or its table (0477) is not in this world';
  end if;
  if exists (select 1 from public.world_config c where c.key = c_knob and c.description like '0593:%') then
    raise exception '0593 refuses: it has been applied once';
  end if;
  v_soft := public.raids_soft_on();
  if public.pirates_on() and not v_soft then
    raise exception '0593 refuses: the pirates are lit and raids_softened_enabled is dark in this world, so the knob would spare nobody. Light raids_softened_enabled (the owner''s switch) first.';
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
    into v_cfg_before from public.world_config c where c.key not in (c_knob, c_sight);

  -- ── 2. THE KNOB (decision 6) ──
  update public.world_config c
     set value = '1'::jsonb,
         description = '0593: 1 (launch, 2026-12-22): EVERY raid on a player''s company passes her by, a voyage day''s PIRATES roll and a named pirate''s pick alike, until fighting comes back (the owner, 2026-12-21). 0565: the share of raids on a player''s company that pass her by (0.5: raid odds halved; 0: none pass). public.raid_spares is the one reading. Read only while raids_softened_enabled: with that switch dark this knob spares nobody. NPC against NPC is not this knob''s.'
   where c.key = c_knob;
  -- THE THIRD DOOR: the early sighting (0477) opens a real RAID on a young company and does not ask public.raid_spares; its own switch, dark
  update public.world_config c
     set value = 'false'::jsonb,
         description = '0593: false (launch, 2026-12-22): no weak pirate sights a young company until fighting comes back (the owner, 2026-12-21); light it again with raid_company_pass when it does. ' || coalesce(c.description, '')
   where c.key = c_sight;

  -- ── 3. THE HUNKS (each occurs exactly once in the live body, and reverses) ──
  create temp table hunks_0593 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0593 values
  ('world.money_feed(timestamp with time zone,integer)', 1,
$h$        from public.ledger l
       where (p_after is null or l.created_at > p_after)
         and l.ducats_delta <> 0 and l.kind <> 'NPC_CARRIED'$h$,
$h$        from public.ledger l
       where l.player_id = (select me from a)   -- 0593: a company's coin is hers to read: the caller's own moves and no other company's (no company: none). The cities' book below is the world's.
         and (p_after is null or l.created_at > p_after)
         and l.ducats_delta <> 0 and l.kind <> 'NPC_CARRIED'$h$),
  ('public.attack_for(uuid,uuid,uuid,integer,timestamp with time zone)', 1,
$h$  if v_kind is null then
    perform cmd.refuse('E_NOT_FOUND', 'there is no such ship');
  end if;
  if v_kind = 'COMPANY' then
    perform cmd.refuse('E_HUMAN_TARGET', 'no player attacks another player');
  end if;
  if v_kind not in ('CARGO_SHIP', 'NAVY', 'PIRATE') then   -- 0333: owner: players may attack navy ships; 0339: and pirate ships (docs/WORLD_POWERS.md 7.3)
    perform cmd.refuse('E_NOT_A_TARGET', 'merchants are not attacked');
  end if;$h$,
$h$  -- 0593: ONE refusal for every target she may not attack, whether it exists or not (no such fleet, a company's, a merchant's), so the door does not
  -- say that an id is a fleet or whose. No player attacks another player: a company's fleet is refused here, before anything moves.
  if v_kind is null or v_kind not in ('CARGO_SHIP', 'NAVY', 'PIRATE') then   -- 0333: owner: players may attack navy ships; 0339: and pirate ships (docs/WORLD_POWERS.md 7.3)
    perform cmd.refuse('E_NOT_A_TARGET', 'that ship cannot be attacked');
  end if;$h$);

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
  comment on function world.money_feed(timestamptz, int) is
    '0235 / 0593: the money moves after p_after, newest first, at most p_limit (1 to 200): the CALLER''S OWN company''s ledger rows (no other company''s name or coin; no company: none) and the cities'' book (treasury_flows: a city''s name, never a company''s). Each row: who, holder, own, kind, word and side (stats_flow_words), signed delta.';

  -- ── 4. THE PROBE (rolled back): two new houses at Lisbon and, where there is one, a merchant's fleet ──
  begin
    v_a := public.new_house(c_a, 'Casa Guardada 0593', 'PRT');
    v_b := public.new_house(c_b, 'Casa Vizinha 0593', 'PRT');
    select f.id into v_fa from public.fleets f where f.player_id = v_a;
    select f.id into v_fb from public.fleets f where f.player_id = v_b;
    select nf.fleet_id, f.player_id into v_m, v_mp from public.npc_fleets nf join public.fleets f on f.id = nf.fleet_id order by nf.fleet_id limit 1;
    if v_fa is null or v_fb is null then
      raise exception '0593 self-assert FAIL: the probe houses were not founded with a fleet each';
    end if;

    -- DECISION 6: with the softening lit, the rule spares a player's company at every coin; never a merchant's; the knob is what does it
    update public.world_config set value = 'true'::jsonb where key = 'raids_softened_enabled';
    if not public.raid_spares(v_a, null, now(), 0) or not public.raid_spares(v_a, null, now(), 0.5) or not public.raid_spares(v_a, null, now(), 0.999999999)
       or not public.raid_spares_fleet(v_fa, gen_random_uuid(), now()) then
      raise exception '0593 self-assert FAIL: with the knob at 1 a raid still finds a player''s company (a day''s roll at coin 0, 0.5 or 0.999999999, or a named pirate)';
    end if;
    if v_m is not null and (public.raid_spares(v_mp, null, now(), 0) or public.raid_spares_fleet(v_m, gen_random_uuid(), now())) then
      raise exception '0593 self-assert FAIL: a merchant''s fleet is spared: NPC against NPC must stay';
    end if;
    update public.world_config set value = '0'::jsonb where key = c_knob;
    if public.raid_spares(v_a, null, now(), 0) or public.raid_spares(v_a, null, now(), 0.999999999) then
      raise exception '0593 self-assert FAIL: with the knob at 0 a player''s company is still spared: the knob is not what spares her';
    end if;
    update public.world_config set value = '1'::jsonb where key = c_knob;

    -- DECISION 7a: the feed serves her own ledger rows, none of the other house's, and none to a caller with no company
    select count(*) into v_mine from public.ledger l where l.player_id = v_a and l.ducats_delta <> 0 and l.kind <> 'NPC_CARRIED';
    select count(*) into v_hers from public.ledger l where l.player_id = v_b and l.ducats_delta <> 0 and l.kind <> 'NPC_CARRIED';
    if v_mine < 1 or v_hers < 1 or v_mine > 200 then
      raise exception '0593 self-assert FAIL: the probe houses have % and % ledger rows: the feed would be judged on nothing', v_mine, v_hers;
    end if;
    perform cmd.assume_identity(c_a);
    if public.current_player_id() is distinct from v_a then
      raise exception '0593 self-assert FAIL: the probe is not read as the first house';
    end if;
    v_r := world.money_feed(null, 200);
    if (select count(*) from jsonb_array_elements(v_r -> 'moves') e where e ->> 'key' like 'L%') <> v_mine
       or exists (select 1 from jsonb_array_elements(v_r -> 'moves') e
                   where e ->> 'key' like 'L%'
                     and ((e ->> 'own')::boolean is not true or e ->> 'who' is distinct from 'Casa Guardada 0593' or e ->> 'holder' <> 'company'
                          or not exists (select 1 from public.ledger l where l.player_id = v_a and 'L' || l.id::text = e ->> 'key')))
       or exists (select 1 from jsonb_array_elements(v_r -> 'moves') e where e ->> 'who' = 'Casa Vizinha 0593')
       or exists (select 1 from jsonb_array_elements(v_r -> 'moves') e where e ->> 'key' not like 'L%' and e ->> 'holder' <> 'city') then
      raise exception '0593 self-assert FAIL: the feed read as the first house is not her own % ledger row(s) and the cities'' alone: %', v_mine, left(v_r::text, 600);
    end if;
    perform cmd.assume_identity(null);
    if public.current_player_id() is not null
       or exists (select 1 from jsonb_array_elements(world.money_feed(null, 200) -> 'moves') e where e ->> 'key' like 'L%') then
      raise exception '0593 self-assert FAIL: a caller with no company is served a ledger row';
    end if;

    -- DECISION 7b: one refusal, to the letter, for a target she may not attack, whether it exists or not
    update public.world_config set value = 'true'::jsonb where key = 'attack_enabled';
    if not public.attack_on() then
      raise exception '0593 self-assert FAIL: the attack door is not open in the probe, so its refusals would prove nothing';
    end if;
    perform cmd.assume_identity(c_a);
    v_env0 := null;
    v_n := 0;
    foreach v_tg in array array[gen_random_uuid(), v_fb, v_fa, v_m] loop
      continue when v_tg is null;   -- a world with no merchant: three targets
      v_err := null;
      begin
        perform public.attack_for(v_a, v_fa, v_tg, null, now());
      exception when others then
        v_err := sqlerrm;
      end;
      v_env := jsonb_build_array(cmd.attack(v_fa, v_tg), cmd.preview_attack(v_fa, v_tg));
      v_env0 := coalesce(v_env0, v_env);
      if v_err is distinct from c_no or v_env is distinct from v_env0
         or v_env -> 0 ->> 'error_code' is distinct from 'E_NOT_A_TARGET' or v_env -> 1 ->> 'error_code' is distinct from 'E_NOT_A_TARGET'
         or (v_env -> 0 ->> 'ok')::boolean is not false then
        raise exception '0593 self-assert FAIL: target % of the four (no fleet, the other house''s, her own, a merchant''s) is not refused as the first: % / %', v_n + 1, v_err, v_env;
      end if;
      v_n := v_n + 1;
    end loop;
    if exists (select 1 from public.battle_sides bs where bs.fleet_id in (v_fa, v_fb)) then
      raise exception '0593 self-assert FAIL: a refused attack opened a battle';
    end if;
    v_note := format('the rule spares the probe company at coin 0, 0.5 and 0.999999999 and from a named pirate, %s, and at no coin with the knob at 0; the feed served her %s ledger row(s), none of the other house''s %s, none to nobody; %s target(s) refused to the letter alike',
                     case when v_m is null then 'no merchant in this world to judge' else 'never the merchant' end, v_mine, v_hers, v_n);
    raise exception using errcode = 'ZX593', message = 'PROBE_ROLLBACK_0593';
  exception when sqlstate 'ZX593' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.players p where p.company_name in ('Casa Guardada 0593', 'Casa Vizinha 0593'))
     or public.current_player_id() is not null then
    raise exception '0593 self-assert FAIL: the probe did not run to its end, or left something behind';
  end if;

  -- ── 5. THE SELF-ASSERT: the catalog, the grants, the law, the knobs ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_fn_before then
    raise exception '0593 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0593 self-assert FAIL: the grants, volatility, definer, search path or owner of a cut body moved';
  end if;
  if (select count(*) from public.client_executable_writers()) <> 0 then
    raise exception '0593 self-assert FAIL: a client role can execute a writer that is not a declared entry point';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c where c.key not in (c_knob, c_sight)) <> v_cfg_before
     or public.wc_num(c_knob) is distinct from 1 or public.raids_soft_on() is distinct from v_soft then
    raise exception '0593 self-assert FAIL: another knob moved, or raid_company_pass is not 1';
  end if;

  -- the third door is shut: the switch reads false, a departure's plan answers false (one knob read) and the minute's step answers {} at once
  if public.wc(c_sight) is distinct from 'false'::jsonb
     or public.early_sighting_plan(gen_random_uuid(), now()) is distinct from false
     or public.early_sighting_step(now()) is distinct from '{}'::jsonb then
    raise exception '0593 self-assert FAIL: the early sighting is not dark (switch %, a plan or the step still answers)', public.wc(c_sight);
  end if;
  select count(*) into v_sight_rows from public.early_sightings e where e.state in ('due', 'open');

  if clock_timestamp() - v_t0 > interval '45 seconds' then
    raise exception '0593 self-assert FAIL: the file took % (budget 45 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0593 self-assert ok: PIRATES PASS A COMPANY BY, AND HER COIN IS HERS TO READ. raid_company_pass % -> 1 (raids_softened_enabled is % in this world, the pirates %); early_sighting_enabled % -> false (% sighting row(s) due or open, left to the raids'' own close); two hunks once and reversing (world.money_feed, public.attack_for); grants and volatility unmoved; no other function and no other knob moved. Probe (rolled back): %; % ms.',
    v_was, v_soft, case when public.pirates_on() then 'lit' else 'dark' end, v_sight_was, v_sight_rows, v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
  drop table hunks_0593;
  drop table pre_0593;
end $m$;
