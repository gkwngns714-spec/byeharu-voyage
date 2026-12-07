-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- 0556 - GROWTH IS A FAST START  (owner row 403, 2026-12-07, "Growth = Fast start". Slice `growth-fast`.)
--   AT ONCE: fleet room is sold at 20,000 -> 150,000 -> 600,000 (was 60,000 -> 1,000,000); a share pays half (works_coupon_day 0.018 -> 0.009).
--   DARK (the owner's new switch starter_fleet_enabled, false): a yard sells a company its SECOND FLEET for coin alone, 25,000: a Barca with
--   the crew she needs to sail, in a fleet of her own.
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- WHY. The play test of 2026-12-07 (docs/design/gameplay-2026-12-07/player-run.md, problem 4): "The first goal, the second ship, is a
--   trap." It took 48,553 of 59,672 coins; the hull joined the first fleet, came with no crew, made that fleet three times slower and
--   needed a fleet in port and a typed name. docs/design/gameplay-2026-12-07/systems-audit.md change 4: "Growth is walled": after 3.5
--   months and 1.47 M of wealth a company has one ship; 828,394 of it sits in shares, which pay more than a fleet earns.
--   The owner chose: second fleet room 20,000; a starter Barca for coin alone, about 25,000, launched with crew; room steps
--   20k -> 150k -> 600k; share dividends halved.
--
-- TODAY (read in the live bodies and on prod, read-only, 2026-12-07; head 0550):
--   * FLEET ROOM. public.fleet_room_caps: a company's fleets = fleet_max (2, free) + one for each Trading rung reached
--     (fleet_room_levels [3, 6]) + the steps she bought (public.house_room; public.buy_room_for sells the next unbought price of
--     fleet_room_prices [60000, 1000000]), never above fleet_hard_max (6). So the SECOND fleet's room is free today and always was; the
--     prices are what the room past 2 + her rungs costs. One company holds one bought FLEET step. All 19 companies keep one fleet.
--   * DIVIDENDS. One knob: works_coupon_day 0.018, the share of what a holder paid that a city owes her a REAL day
--     (public.coupon_day_of, the rule's one home, 0456; x public.influence_coupon_mult), paid only from the city's own profit and
--     surplus (public.city_coupons, 0312). 0.018 a day is 12.6 % a real week at the most.
--   * THE YARD. A second hull is ordered for coin (0465, lit): about 48,500 with 0472's floor, a 30-minute wait, launched with no crew
--     into a fleet lying at the yard, under a typed name.
--
-- WHAT THIS FILE CHANGES AT ONCE (two world_config rows; no function reads them a new way):
--   1. fleet_room_prices [60000, 1000000] -> [20000, 150000, 600000]. A company's next step is the next unbought price, as before: a
--      company with none bought pays 20,000; the one that bought a step keeps it and her next is 150,000 (it was 1,000,000).
--      HOW THE STEPS COMBINE, AS BUILT: free 2 + Trading 3 + Trading 6 + bought, at most 6. A new company has room for two fleets
--      already, so the 20,000 step is her THIRD fleet's room (or her fifth, past Trading 6). With both rungs reached two steps reach
--      the top of 6, so the 600,000 step is sold only to a company under Trading 6. DECIDED BY DEFAULT: the free two and the rungs are
--      not moved. Making the second room cost 20,000 would TAKE a free room from every live company, the opposite of a fast start;
--      it is one knob (fleet_max, which merchants read too) and the owner's to ask for.
--   2. works_coupon_day 0.018 -> 0.009: every day's coupon from the next one (00:37 UTC) is half, for every holder, merchant and
--      company alike (one rule). What a city already set aside (`accrued`, and an hourly pay-out in progress) is paid as it stands.
--      The coin a city no longer pays stays in its purse: none is made or lost.
--
-- WHAT IS NEW, DARK (starter_fleet_enabled false; lighting it is the owner's):
--   THE RULE       public.starter_fleet_card(player, port): the one reading of the offer. Sold ONCE to a company
--                  (players.starter_fleet_at), while she keeps fewer than two fleets and has room for one more
--                  (public.earned_caps), at a harbour with a build yard. {on, open, why, price, class, name, crew}.
--   THE DOOR       cmd.buy_starter_fleet(port) -> public.starter_fleet_for: the purse pays starter_fleet_price (25,000) to THAT
--                  CITY (public.pay_city, kind BUILD: the yard takes its timber and labour from the city, so the coin is the city's;
--                  NO COIN IS MADE). A new fleet is formed docked there (public.form_fleet; the caps trigger bites) and the hull
--                  commissioned into it through the one ship insert (public.commission_ship, crewed and flagship: the crew her class
--                  needs to sail, the founding stores, never a Poor roll, as a founding hull). Fleet and ship take the first free
--                  name of a short list: nothing is typed. No wait: she can sail at once (public.fleet_unfit is null).
--   THE READ       world.starter_fleet(port): the card for the caller, {on: false} dark.
--   DECIDED BY DEFAULT (the owner may reverse): once a company, so a 25,000 crewed hull is not a cheaper yard for ever; the price is
--     whole coin to the city and no goods leave its market (as 0465's order: a merchant's hull takes none either); no Shipbuilding
--     level and no Reputation for a hull she did not build; the class is a knob (starter_fleet_class, barca).
--   THREE KNOBS    starter_fleet_enabled false, starter_fleet_price 25000, starter_fleet_class "barca".
--   ONE COLUMN     public.players.starter_fleet_at timestamptz, null (no rewrite). A restarted company is a new row: null again.
-- THE HUNK (1, once in the live body, reverses): public.client_rpc_entry_points gains the read and the door.
-- NOT CHANGED: fleet_max, fleet_room_levels, fleet_hard_max, ship_room_prices; public.fleet_room_caps, public.buy_room_for,
--   world.house_room; the order (0465) and its floor (0472); public.city_coupons, public.coupon_day_of, the hourly pay-out (0495).
-- ALTERS LIVE PLAY (the two knobs): its own window, a 30-minute after-check
--   (scripts/ops/harness/growth-fast/after-check-0556.sql; before: before-0556.sql).
-- ROLLBACK (forward, owner only; a draft: scripts/ops/harness/growth-fast/rollback-0556.md). QUICK: the two knobs back
--   (fleet_room_prices [60000, 1000000] while nobody holds three bought steps; works_coupon_day 0.018); starter_fleet_enabled false.
--   A step bought at the new price stays bought; a fleet sold stays hers.
-- ROWS: none at rest. Lit, one press: 1 fleet + 1 ship + 1 event + 1 ledger row + the city's purse (as any BUILD) + 1 players update.
-- budget: none (no table, no job, no cron, no index, no fillfactor or autovacuum setting; no reader added to any tick).
-- retention: none (no table; one nullable column on public.players).
-- LOCKS: ALTER TABLE public.players ADD COLUMN, nullable with no default (no rewrite; ACCESS EXCLUSIVE for an instant; lock_timeout 5 s);
--   CREATE FUNCTION x5; CREATE OR REPLACE x1 by a hunk. TIME: about a second. BUDGET: statement_timeout 45 s; fails above 30 s.
-- SELF-ASSERT: the hunk once and reversing, its grants and settings unmoved; no other function moved; no world_config row moved but
--   the two named and the three new; the cores server only, the read and the door authenticated alone and registered; the read stable.
--   THE PROBE (a company of this file's own, rolled back): the room read serves 20,000 / 150,000 / 600,000 and she buys the three
--   at those prices, the next press refused E_ROOM_BY_LEVEL; a share's coupon a day is half the old rate's to the coin; DARK the read
--   is {on: false} and the door refuses E_NOT_IN_USE and writes nothing; LIT one coin short is refused with have and need and nothing
--   moves; with 40,000 she pays exactly 25,000, into no other purse, and keeps a SECOND fleet docked at Lisbon whose one ship is its
--   flagship with the crew her class needs, fit to sail; the first fleet is untouched; the offer is then closed and a second press
--   refused. Proof 259 plays the doors.
-- NEWS: this file posts its own UPDATE row (0347's law).
-- VERSION: 0556 (owner row 403's four builders hold 0556-0559; 0552-0555 are other builders' and name nothing here).
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_cut   constant text[] := array['public.client_rpc_entry_points()'];
  c_new   constant text[] := array['public.starter_fleet_on()', 'public.starter_fleet_card(uuid,uuid)',
                                   'public.starter_fleet_for(uuid,uuid,timestamp with time zone)',
                                   'world.starter_fleet(uuid)', 'cmd.buy_starter_fleet(uuid)'];
  c_knobs constant text[] := array['starter_fleet_enabled', 'starter_fleet_price', 'starter_fleet_class'];
  c_moved constant text[] := array['fleet_room_prices', 'works_coupon_day'];
  c_uid   constant uuid := '00000000-0556-4000-8000-000000000001';
  v_t0         timestamptz := clock_timestamp();
  h            record;
  v_def        text;
  v_pre        text;
  v_meta       text;
  v_n          int;
  v_fn_before  text;
  v_cfg_before text;
  v_lived      boolean := false;
  v_note       text := '';
  v_pl         uuid;
  v_f1         uuid;
  v_f2         uuid;
  v_lis        uuid;
  v_r          jsonb;
  v_card       jsonb;
  v_others     bigint;
  v_ship       record;
  v_old_day    numeric;
  v_new_day    numeric;
begin
  perform set_config('statement_timeout', '45s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if exists (select 1 from public.world_config c where c.key = any(c_knobs))
     or exists (select 1 from unnest(c_new) f where to_regprocedure(f) is not null)
     or exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = 'players' and c.column_name = 'starter_fleet_at') then
    raise exception '0556 refuses: it has been applied once';
  end if;
  if exists (select 1 from unnest(c_cut || array['public.fleet_room_caps(uuid)', 'public.earned_caps(uuid)', 'public.buy_room_for(uuid,text)', 'world.house_room()',
                                                 'public.form_fleet(uuid,text,uuid)', 'public.commission_ship(uuid,uuid,text,text,boolean,boolean,uuid)',
                                                 'public.pay_city(uuid,uuid,text,bigint,uuid)', 'public.fleet_unfit(uuid)', 'public.coupon_day_of(uuid,uuid,numeric)',
                                                 'public.current_player_id()', 'cmd.assume_identity(uuid)', 'public.news_update(text,text,text)']) f
              where to_regprocedure(f) is null) then
    raise exception '0556 refuses: fleet room (0321, 0354), the one ship insert (0276), the city''s purse (0122), the fitness rule (0500) or the coupon''s rule (0456) is not in this world';
  end if;
  if public.wc('fleet_room_prices') is distinct from '[60000, 1000000]'::jsonb or public.wc('fleet_room_levels') is distinct from '[3, 6]'::jsonb
     or public.wc('fleet_max') is distinct from '2'::jsonb or public.wc('fleet_hard_max') is distinct from '6'::jsonb then
    raise exception '0556 refuses: the fleet ladder is not the one this file was written against (free %, levels %, prices %, top %)',
      public.wc('fleet_max'), public.wc('fleet_room_levels'), public.wc('fleet_room_prices'), public.wc('fleet_hard_max');
  end if;
  if public.wc_num('works_coupon_day') is distinct from 0.018 then
    raise exception '0556 refuses: works_coupon_day is not 0.018 in this world (it reads %): this file halves it once', public.wc('works_coupon_day');
  end if;
  if not exists (select 1 from public.ship_classes c where c.code = 'barca' and c.crew_required > 0) then
    raise exception '0556 refuses: no Barca is in this world';
  end if;

  -- ── 1. BEFORE ──
  select replace(pg_get_functiondef(c_cut[1]::regprocedure), E'\r', '') into v_pre;
  select coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text
    into v_meta from pg_proc p where p.oid = c_cut[1]::regprocedure;
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p') and p.oid <> c_cut[1]::regprocedure;
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, '') || ':' || c.updated_at::text, ',' order by c.key))
    into v_cfg_before from public.world_config c where c.key <> all(c_moved);
  -- a share's coupon a day at the old rate, for the probe (the rule's one home, on a figure of this file's own)
  select p.id into v_lis from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR';
  v_old_day := 1000000 * public.wc_num('works_coupon_day');

  -- ── 2. THE TWO KNOBS THAT MOVE AT ONCE ──
  update public.world_config
     set value = '[20000, 150000, 600000]'::jsonb, updated_at = now(),
         description = description || ' MOVED [60000, 1000000] -> [20000, 150000, 600000] by 0556 (owner row 403, 2026-12-07: Growth = Fast start).'
   where key = 'fleet_room_prices' and value = '[60000, 1000000]'::jsonb;
  get diagnostics v_n = row_count;
  if v_n <> 1 then
    raise exception '0556 self-assert FAIL: % row(s) of fleet_room_prices written', v_n;
  end if;
  update public.world_config
     set value = to_jsonb(0.009), updated_at = now(),
         description = description || ' HALVED 0.018 -> 0.009 by 0556 (owner row 403, 2026-12-07: share dividends halved).'
   where key = 'works_coupon_day' and (value #>> '{}')::numeric = 0.018;
  get diagnostics v_n = row_count;
  if v_n <> 1 or public.wc_num('works_coupon_day') <> 0.009 then
    raise exception '0556 self-assert FAIL: % row(s) of works_coupon_day written, and it reads %', v_n, public.wc('works_coupon_day');
  end if;

  -- ── 3. THE STARTER FLEET, DARK: three knobs, one column ──
  insert into public.world_config (key, value, description) values
    ('starter_fleet_enabled', 'false'::jsonb,
     '0556: THE SWITCH (the owner''s). true: a harbour with a build yard sells a company her SECOND FLEET for coin alone, once (cmd.buy_starter_fleet): a hull of starter_fleet_class with the crew she needs to sail, in a new fleet docked there, for starter_fleet_price paid to that city. false: world.starter_fleet answers {on: false} and the door refuses E_NOT_IN_USE. false again is the rollback (a fleet sold stays hers).'),
    ('starter_fleet_price', '25000'::jsonb,
     '0556: what the starter fleet costs, in coin, paid whole to the city of the yard (public.pay_city, kind BUILD). Owner row 403: about 25,000.'),
    ('starter_fleet_class', '"barca"'::jsonb,
     '0556: the hull the starter fleet is (ship_classes.code). Owner row 403: a Barca.');
  alter table public.players add column starter_fleet_at timestamptz;
  comment on column public.players.starter_fleet_at is
    '0556: when this company bought her starter fleet (public.starter_fleet_for); null: not yet. It is sold once a company.';

  -- ── 4. THE NEW FUNCTIONS ──
  execute $f$
create function public.starter_fleet_on()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0556: THE SWITCH, read once: world_config starter_fleet_enabled.
  select public.wc('starter_fleet_enabled') = 'true'::jsonb
$body$
  $f$;

  execute $f$
create function public.starter_fleet_card(p_player uuid, p_port uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0556: THE ONE READING OF THE STARTER FLEET'S OFFER to a company at a harbour: {on, open, why, price, class, name, crew}. Dark:
-- {on: false}. `open`: she may buy it here now, whatever her purse holds (the door judges the purse, with have and need). `why`, when
-- shut, the first of: E_NO_HOUSE (no company, or a merchant), E_STARTER_TAKEN (sold once a company: players.starter_fleet_at),
-- E_NOT_FIRST (she keeps two fleets or more: it is her SECOND fleet), E_FLEET_MAX (no room for one more: public.earned_caps, what the
-- caps trigger enforces), E_NO_BUILDING_YARD (this harbour keeps no build yard). world.starter_fleet serves it and
-- public.starter_fleet_for refuses by it. Writes nothing. Server only.
declare
  c        public.ship_classes%rowtype;
  v_npc    boolean;
  v_taken  timestamptz;
  v_fleets int;
  v_why    text;
begin
  if not public.starter_fleet_on() then
    return '{"on": false}'::jsonb;
  end if;
  select * into c from public.ship_classes where code = public.wc('starter_fleet_class') #>> '{}';
  select p.is_npc, p.starter_fleet_at into v_npc, v_taken from public.players p where p.id = p_player;
  select count(*)::int into v_fleets from public.fleets f where f.player_id = p_player;
  v_why := case
    when c.id is null then 'E_NOT_IN_USE'
    when v_npc is null or v_npc then 'E_NO_HOUSE'
    when v_taken is not null then 'E_STARTER_TAKEN'
    when v_fleets >= 2 then 'E_NOT_FIRST'
    when v_fleets >= (public.earned_caps(p_player) ->> 'fleet_max')::int then 'E_FLEET_MAX'
    when not exists (select 1 from public.port_buildings b join public.ports p on p.id = b.port_id
                      where b.port_id = p_port and b.kind = 'building_yard' and p.kind = 'HARBOUR') then 'E_NO_BUILDING_YARD'
  end;
  return jsonb_build_object('on', true, 'open', v_why is null, 'why', v_why, 'price', public.wc_int('starter_fleet_price'),
                            'class', c.code, 'name', c.name, 'crew', c.crew_required);
end
$body$
  $f$;

  execute $f$
create function public.starter_fleet_for(p_player uuid, p_port uuid, p_at timestamptz)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $body$
-- 0556: THE ONE WAY a starter fleet is sold. The company's row is locked first (two presses cannot both buy); the offer is
-- public.starter_fleet_card's and a shut one is refused by its `why`; then the purse. The price is paid whole to this city
-- (public.pay_city, kind BUILD: no coin is made); a fleet is formed docked here (public.form_fleet) and the hull commissioned into it
-- through the one ship insert (public.commission_ship: crewed and flagship, so the crew her class needs, the founding stores and never
-- a Poor roll). Fleet and ship take the first name of the list no ship or fleet of hers bears. Refuses before anything moves. Server
-- only: cmd.buy_starter_fleet is its door.
declare
  v_purse bigint;
  v_card  jsonb;
  v_price bigint;
  v_name  text;
  v_code  text;
  v_fleet uuid;
  v_ship  uuid;
  v_after bigint;
begin
  if not public.starter_fleet_on() then
    perform cmd.refuse('E_NOT_IN_USE', 'no starter fleet is sold yet', null);
  end if;
  select p.ducats into v_purse from public.players p where p.id = p_player for update;
  if not found then
    perform cmd.refuse('E_NO_HOUSE', 'there is no such company', null);
  end if;
  v_card := public.starter_fleet_card(p_player, p_port);
  if not (v_card ->> 'open')::boolean then
    perform cmd.refuse(v_card ->> 'why', case v_card ->> 'why'
      when 'E_NO_HOUSE' then 'a merchant buys no starter fleet'
      when 'E_STARTER_TAKEN' then 'the starter fleet is sold once, and you have had yours'
      when 'E_NOT_FIRST' then 'the starter fleet is a second fleet, and you keep two already'
      when 'E_FLEET_MAX' then 'you have no room for another fleet'
      when 'E_NO_BUILDING_YARD' then 'this city keeps no build yard'
      else 'no starter fleet is sold yet' end, null);
  end if;
  v_price := (v_card ->> 'price')::bigint;
  if v_price is null or v_price <= 0 then
    raise exception 'starter_fleet_for: starter_fleet_price is not a positive figure';
  end if;
  if v_purse < v_price then
    perform cmd.refuse('E_INSUFFICIENT_FUNDS', format('This fleet costs %s 🪙 and you have %s 🪙.', v_price, v_purse), cmd.figures(v_purse, v_price, 'ducats'));
  end if;
  select k.n into v_name
    from (select x.n, x.ord::int as ord from unnest(array['Andorinha', 'Cotovia', 'Pardal', 'Melro', 'Narceja', 'Garajau']) with ordinality x(n, ord)
          union all
          select (v_card ->> 'name') || ' ' || g, 100 + g from generate_series(2, 99) g) k
   where not exists (select 1 from public.ships s where s.player_id = p_player and lower(s.name) = lower(k.n))
     and not exists (select 1 from public.fleets f where f.player_id = p_player and lower(f.name) = lower(k.n))
   order by k.ord limit 1;
  select p.code into v_code from public.ports p where p.id = p_port;

  v_fleet := public.form_fleet(p_player, v_name, p_port);   -- the room is the trigger's too: E_FLEET_MAX
  v_ship := public.commission_ship(p_player, v_fleet, v_card ->> 'class', v_name, true, true);
  update public.players set starter_fleet_at = p_at where id = p_player;
  v_after := public.pay_city(p_player, p_port, 'BUILD', v_price,
    public.emit_event(p_player, 'FLEET_BOUGHT', jsonb_build_object('fleet', v_name, 'ship', v_name, 'class', v_card ->> 'name', 'port', v_code,
                                                                  'ducats', v_price, 'crew', (v_card ->> 'crew')::int)));
  return jsonb_build_object('ok', true, 'fleet_id', v_fleet, 'fleet', v_name, 'ship', v_ship, 'class', v_card ->> 'class', 'port', v_code,
                            'price', v_price, 'crew', (v_card ->> 'crew')::int, 'purse', v_after);
end
$body$
  $f$;

  execute $f$
create function world.starter_fleet(p_port uuid)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0556: the starter fleet's offer to the caller at this harbour (public.starter_fleet_card, the one reading): {on, open, why, price,
  -- class, name, crew}. Dark: {on: false}. Whether her purse pays is the door's to say.
  select public.starter_fleet_card(public.current_player_id(), p_port)
$body$
  $f$;

  execute $f$
create function cmd.buy_starter_fleet(p_port uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $body$
-- 0556: the caller's company buys her starter fleet at this harbour's yard (public.starter_fleet_for). A refusal is the envelope.
declare
  v_player uuid := public.current_player_id();
  v_det    text;
begin
  if v_player is null then
    return jsonb_build_object('ok', false, 'error_code', 'E_NO_HOUSE', 'error_message', 'Found a house first.', 'fixes', '[]'::jsonb);
  end if;
  begin
    return public.starter_fleet_for(v_player, p_port, now());
  exception when others then
    if sqlerrm !~ '^E_[A-Z0-9_]+:' then raise; end if;
    get stacked diagnostics v_det = pg_exception_detail;
    return cmd.refused_envelope(sqlerrm, v_det);
  end;
end
$body$
  $f$;

  -- grants: the read and the door to authenticated alone; the switch, the card and the core server only (service_role too: the
  -- platform grants it execute on a new public function by default, 0459's first push)
  foreach v_def in array c_new loop
    if v_def like 'cmd.%' or v_def like 'world.%' then
      execute format('revoke all on function %s from public, anon', v_def::regprocedure);
      execute format('grant execute on function %s to authenticated', v_def::regprocedure);
    else
      execute format('revoke all on function %s from public, anon, authenticated, service_role', v_def::regprocedure);
    end if;
  end loop;

  -- ── 5. THE HUNK: public.client_rpc_entry_points gains the read and the door ──
  create temp table hunk_0556 (ord int primary key, fn text, old text, new text) on commit drop;
  insert into hunk_0556 values
  (1, c_cut[1],
$h$      ('cmd',         'launch_hull',         'uuid, text'),
$h$,
$h$      ('cmd',         'launch_hull',         'uuid, text'),
      -- 0556: the starter fleet: its offer at a harbour and the one buy. Dark: {on: false}, E_NOT_IN_USE.
      ('world',       'starter_fleet',       'uuid'),
      ('cmd',         'buy_starter_fleet',   'uuid'),
$h$);
  for h in select * from hunk_0556 order by ord loop
    v_def := replace(pg_get_functiondef(h.fn::regprocedure), E'\r', '');
    v_n := (length(v_def) - length(replace(v_def, h.old, ''))) / length(h.old);
    if v_n <> 1 then
      raise exception '0556 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', h.ord, h.fn, v_n;
    end if;
    execute replace(v_def, h.old, h.new);
    v_def := replace(pg_get_functiondef(h.fn::regprocedure), E'\r', '');
    if (length(v_def) - length(replace(v_def, h.new, ''))) / length(h.new) <> 1 or replace(v_def, h.new, h.old) <> v_pre then
      raise exception '0556 self-assert FAIL: hunk % of % is not in the new body once, or the body does not reverse to its pre-image', h.ord, h.fn;
    end if;
    if (select coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text
          from pg_proc p where p.oid = h.fn::regprocedure) <> v_meta then
      raise exception '0556 self-assert FAIL: the grants, volatility, definer, search path or owner of % moved', h.fn;
    end if;
  end loop;

  -- ── 6. THE SELF-ASSERT: the catalog ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and not exists (select 1 from unnest(c_cut || c_new) f where f::regprocedure = p.oid)) <> v_fn_before then
    raise exception '0556 self-assert FAIL: a function this file does not name moved';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, '') || ':' || c.updated_at::text, ',' order by c.key))
        from public.world_config c where c.key <> all(c_moved || c_knobs)) <> v_cfg_before
     or public.wc('starter_fleet_enabled') <> 'false'::jsonb or public.starter_fleet_on()
     or public.wc_int('starter_fleet_price') <> 25000 or public.wc('starter_fleet_class') <> '"barca"'::jsonb
     or public.wc('fleet_room_prices') <> '[20000, 150000, 600000]'::jsonb or public.wc_num('works_coupon_day') <> 0.009
     or public.wc('fleet_room_levels') <> '[3, 6]'::jsonb or public.wc_int('fleet_max') <> 2 or public.wc_int('fleet_hard_max') <> 6 then
    raise exception '0556 self-assert FAIL: a world_config row this file does not name moved, the starter fleet is not dark at 25,000 for a Barca, or the two knobs are not 20,000 / 150,000 / 600,000 and 0.009';
  end if;
  if exists (select 1 from unnest(c_new) f
              where f like 'public.%' and (has_function_privilege('authenticated', f::regprocedure, 'execute') or has_function_privilege('anon', f::regprocedure, 'execute')
                                           or has_function_privilege('service_role', f::regprocedure, 'execute')))
     or (select count(*) from public.client_rpc_entry_points() e
          where (e.schema_name, e.function_name, e.arg_types) in (('world', 'starter_fleet', 'uuid'), ('cmd', 'buy_starter_fleet', 'uuid'))
            and e.fn is not null and has_function_privilege('authenticated', e.fn, 'execute') and not has_function_privilege('anon', e.fn, 'execute')) <> 2
     or (select p.provolatile from pg_proc p where p.oid = 'world.starter_fleet(uuid)'::regprocedure) <> 's'
     or (select p.provolatile from pg_proc p where p.oid = 'public.starter_fleet_card(uuid,uuid)'::regprocedure) <> 's'
     or (select count(*) from public.client_write_grants()) <> 0 then
    raise exception '0556 self-assert FAIL: a core is reachable by a client or service_role, the read or the door is not registered to authenticated alone, or a read is not stable';
  end if;

  -- ── 7. THE PROBE: a company of this file's own, rolled back ──
  begin
    select coalesce(sum(p.ducats), 0) into v_others from public.players p;
    v_pl := public.new_house(c_uid, 'Casa da Prova 0556', 'PRT');
    select f.id into v_f1 from public.fleets f where f.player_id = v_pl;
    perform cmd.assume_identity(c_uid);
    if public.current_player_id() is distinct from v_pl or v_f1 is null or v_lis is null then
      raise exception '0556 self-assert FAIL: the probe company was not founded at Lisbon';
    end if;

    -- (a) THE ROOM STEPS: served and sold at 20,000 / 150,000 / 600,000; then by level
    update public.players set ducats = 770000 where id = v_pl;
    v_r := world.house_room();
    if (v_r -> 'fleets' ->> 'price')::bigint is distinct from 20000 or (v_r -> 'fleets' ->> 'free')::int <> 2
       or (select string_agg(s.value ->> 'price', ',' order by s.ord) from jsonb_array_elements(v_r -> 'fleets' -> 'steps') with ordinality s(value, ord)
            where s.value ->> 'how' = 'gold') is distinct from '20000,150000,600000' then
      raise exception '0556 self-assert FAIL: the room read does not serve 20,000 / 150,000 / 600,000 past the free two: %', v_r -> 'fleets';
    end if;
    for v_n in 1 .. 3 loop
      v_r := cmd.buy_room('FLEET');
      if (v_r ->> 'ok')::boolean is not true or (v_r ->> 'price')::bigint <> (array[20000, 150000, 600000])[v_n] or (v_r ->> 'fleet_max')::int <> 2 + v_n then
        raise exception '0556 self-assert FAIL: fleet step % was not sold at its price for one more fleet: %', v_n, v_r;
      end if;
    end loop;
    v_r := cmd.buy_room('FLEET');
    if v_r ->> 'error_code' is distinct from 'E_ROOM_BY_LEVEL' or (select p.ducats from public.players p where p.id = v_pl) <> 0 then
      raise exception '0556 self-assert FAIL: past the three prices the press answered %, or the three did not take exactly 770,000', v_r;
    end if;
    delete from public.house_room where player_id = v_pl;   -- her room back to the free two for what follows (her own rows, rolled back)

    -- (b) THE COUPON: a day's coupon on 1,000,000 paid, by the rule's one home, is half what the old rate gave
    v_new_day := public.coupon_day_of(v_lis, v_pl, 1000000) / public.influence_coupon_mult(v_lis, v_pl);
    if v_old_day <> 18000 or v_new_day <> 9000 then
      raise exception '0556 self-assert FAIL: a day''s coupon on 1,000,000 was % and is %, not 18,000 and 9,000', v_old_day, v_new_day;
    end if;

    -- (c) DARK: the read says off, the door refuses and writes nothing
    update public.players set ducats = 40000 where id = v_pl;
    v_r := cmd.buy_starter_fleet(v_lis);
    if world.starter_fleet(v_lis) <> '{"on": false}'::jsonb or v_r ->> 'error_code' is distinct from 'E_NOT_IN_USE'
       or (select count(*) from public.fleets f where f.player_id = v_pl) <> 1 or (select p.ducats from public.players p where p.id = v_pl) <> 40000 then
      raise exception '0556 self-assert FAIL: dark, the read or the door opened: % / %', world.starter_fleet(v_lis), v_r;
    end if;

    -- (d) LIT: the offer; one coin short; the buy; once
    update public.world_config set value = 'true'::jsonb where key = 'starter_fleet_enabled';
    v_card := world.starter_fleet(v_lis);
    if (v_card ->> 'open')::boolean is not true or (v_card ->> 'price')::bigint <> 25000 or v_card ->> 'class' <> 'barca'
       or (v_card ->> 'crew')::int <> (select c.crew_required from public.ship_classes c where c.code = 'barca') then
      raise exception '0556 self-assert FAIL: lit, the offer at Lisbon is not open at 25,000 for a crewed Barca: %', v_card;
    end if;
    if (world.starter_fleet((select p.id from public.ports p where p.kind = 'HARBOUR'
                               and not exists (select 1 from public.port_buildings b where b.port_id = p.id and b.kind = 'building_yard')
                             order by p.code limit 1)) ->> 'why') is distinct from 'E_NO_BUILDING_YARD' then
      raise exception '0556 self-assert FAIL: a harbour with no build yard offers the starter fleet';
    end if;
    update public.players set ducats = 24999 where id = v_pl;
    v_r := cmd.buy_starter_fleet(v_lis);
    if v_r ->> 'error_code' is distinct from 'E_INSUFFICIENT_FUNDS' or (v_r -> 'figures' ->> 'have')::numeric <> 24999 or (v_r -> 'figures' ->> 'need')::numeric <> 25000
       or (select count(*) from public.fleets f where f.player_id = v_pl) <> 1 or (select p.ducats from public.players p where p.id = v_pl) <> 24999 then
      raise exception '0556 self-assert FAIL: one coin short was not refused with have and need, or something moved: %', v_r;
    end if;
    update public.players set ducats = 40000 where id = v_pl;
    v_r := cmd.buy_starter_fleet(v_lis);
    v_f2 := (v_r ->> 'fleet_id')::uuid;
    select s.id, s.crew, s.is_flagship, c.code, c.crew_required, s.water_t, s.name into v_ship
      from public.ships s join public.ship_classes c on c.id = s.class_id where s.fleet_id = v_f2;
    if (v_r ->> 'ok')::boolean is not true or (v_r ->> 'price')::bigint <> 25000 or (v_r ->> 'purse')::bigint <> 15000
       or (select p.ducats from public.players p where p.id = v_pl) <> 15000
       or (select coalesce(sum(p.ducats), 0) from public.players p where p.id <> v_pl) <> v_others
       or (select count(*) from public.ledger l where l.player_id = v_pl and l.kind = 'BUILD' and l.ducats_delta = -25000) <> 1
       or (select count(*) from public.events e where e.player_id = v_pl and e.kind = 'FLEET_BOUGHT') <> 1
       or (select count(*) from public.fleets f where f.player_id = v_pl) <> 2
       or not exists (select 1 from public.fleets f where f.id = v_f2 and f.player_id = v_pl and f.status = 'DOCKED' and f.port_id = v_lis and f.name = v_ship.name)
       or (select count(*) from public.ships s where s.fleet_id = v_f2) <> 1 or (select count(*) from public.ships s where s.fleet_id = v_f1) <> 1
       or v_ship.code <> 'barca' or v_ship.crew <> v_ship.crew_required or not v_ship.is_flagship or v_ship.water_t <= 0
       or public.fleet_unfit(v_f2) is not null
       or (select p.starter_fleet_at from public.players p where p.id = v_pl) is null then
      raise exception '0556 self-assert FAIL: 40,000 did not buy, for exactly 25,000 to no other purse, a second fleet docked at Lisbon with one crewed flagship fit to sail: % / ship %', v_r, to_jsonb(v_ship);
    end if;
    v_card := world.starter_fleet(v_lis);
    v_r := cmd.buy_starter_fleet(v_lis);
    if (v_card ->> 'open')::boolean is not false or v_card ->> 'why' <> 'E_STARTER_TAKEN' or v_r ->> 'error_code' is distinct from 'E_STARTER_TAKEN'
       or (select count(*) from public.fleets f where f.player_id = v_pl) <> 2 or (select p.ducats from public.players p where p.id = v_pl) <> 15000 then
      raise exception '0556 self-assert FAIL: sold once, the offer is not shut or a second press was not refused: % / %', v_card, v_r;
    end if;
    v_note := format('the three room steps sold at 20,000, 150,000 and 600,000; a day''s coupon on 1,000,000 was %s and is %s; her second fleet "%s" at Lisbon for 25,000: a %s with %s crew, fit to sail; sold once',
      v_old_day::bigint, v_new_day::bigint, v_ship.name, v_ship.code, v_ship.crew);
    raise exception using errcode = 'ZX556', message = 'PROBE_ROLLBACK_0556';
  exception when sqlstate 'ZX556' then
    v_lived := true;
  end;
  if not v_lived or v_note not like 'the three room steps%' then
    raise exception '0556 self-assert FAIL: the probe did not run to its end';
  end if;
  if exists (select 1 from public.players p where p.auth_uid = c_uid) or exists (select 1 from public.players p where p.starter_fleet_at is not null)
     or public.wc('starter_fleet_enabled') <> 'false'::jsonb or public.current_player_id() is not null then
    raise exception '0556 self-assert FAIL: the probe left something behind';
  end if;

  -- THIS FILE'S OWN UPDATE ROW (0347's news law, tests/news.lint.spec.ts), counted by its own key; outside the rolled-back probe
  perform public.news_update('0556', 'Fleet room costs 20,000, then 150,000, then 600,000. Share dividends are halved.', 'Fleet room costs 20,000, then 150,000, then 600,000. Share dividends are halved.');
  if (select count(*) from public.world_news w where w.key = 'update:0556') <> 1 then
    raise exception '0556 self-assert FAIL: this file''s UPDATE row is not one row';
  end if;
  if clock_timestamp() - v_t0 > interval '30 seconds' then
    raise exception '0556 self-assert FAIL: the file took % (budget 30 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0556 self-assert ok: GROWTH IS A FAST START. fleet_room_prices [60000, 1000000] -> [20000, 150000, 600000]; works_coupon_day 0.018 -> 0.009; the starter fleet DARK (starter_fleet_enabled false, 25,000, barca): five functions (the switch, the card and the core server only; the read and the door authenticated), players.starter_fleet_at, one hunk once and reversing; no other function or knob moved. Probe (rolled back): %. In all % ms.',
    v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
end
$m$;
