-- rollback-0599.sql: THE FORWARD ROLLBACK OF 0599, A DRAFT. The first rollback is the switches (world_events_enabled false,
-- week_rumour_enabled false). This file puts the bodies, knobs and kinds of before 0599 back: the four bodies 0599 replaced whole (as
-- they stood at 0598), its twelve hunks reversed, the knobs, the two magnitudes and blurbs, the seven functions, the column and the
-- three news kinds removed.
-- LOCAL ONLY while it carries the guard line below: strip it, number the file prod head + 1 and give it a self-assert before it is
-- ever a migration. Events named under 0599 (source 'event:at:...') are left to run out.
do $$ begin if inet_server_addr() is not null then raise exception 'local PGlite world only: this scene writes'; end if; end $$;

CREATE OR REPLACE FUNCTION public.tick_world_events(p_at timestamp with time zone DEFAULT now())
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
-- 0469: THE ONE writer of the world events. Called at the end of public.tick_buff_calendar (the buff-calendar job every 10 minutes, and
-- the reads that wind it). Dark: null at once, nothing read or written. Lit: once a slot, a draw; under the most-at-once, one kind and one
-- harbour drawn from the slot, named an hour ahead, with its news. Events ended more than world_event_keep_hours ago are deleted.
declare
  v_slot  bigint;
  v_key   text;
  v_u     numeric;
  v_n     int;
  v_gone  int := 0;
  v_marks int := 0;
  v_kind  public.buff_kinds%rowtype;
  v_port  uuid;
  v_start timestamptz;
  v_end   timestamptz;
  v_id    uuid;
  r       record;
begin
  if not public.world_events_on() then
    return null;
  end if;
  v_slot := floor(extract(epoch from p_at) / public.wc_num('world_event_slot_seconds'))::bigint;
  v_key  := 'event:' || v_slot;
  v_u    := ((('x' || substr(md5('world-event:' || v_slot), 1, 12))::bit(48)::bigint)::numeric / 281474976710656);
  if v_u >= public.wc_num('world_event_chance') then
    return jsonb_build_object('slot', v_slot, 'named', false, 'why', 'draw');
  end if;
  if exists (select 1 from public.active_buffs ab where ab.source = v_key) then
    return jsonb_build_object('slot', v_slot, 'named', false, 'why', 'held');
  end if;
  -- the most at once is read before any lock: a full world costs each caller one small count and nothing else
  select count(*)::int into v_n
    from public.active_buffs ab join public.buff_kinds k on k.code = ab.kind_code
   where k.season_seconds is null and ab.source like 'event:%' and ab.ends_at > p_at;
  if v_n >= public.wc_int('world_event_max') then
    return jsonb_build_object('slot', v_slot, 'named', false, 'why', 'full');
  end if;
  -- two callers in one slot (the job and a read) name one event: the second does not wait, it leaves it to the first
  if not pg_try_advisory_xact_lock(hashtext('byeharu-voyage:world-events')) then
    return jsonb_build_object('slot', v_slot, 'named', false, 'why', 'busy');
  end if;
  if exists (select 1 from public.active_buffs ab where ab.source = v_key) then
    return jsonb_build_object('slot', v_slot, 'named', false, 'why', 'held');
  end if;

  delete from public.active_buffs ab
   using public.buff_kinds k
   where k.code = ab.kind_code and k.season_seconds is null and ab.source like 'event:%'
     and ab.ends_at < p_at - make_interval(hours => public.wc_int('world_event_keep_hours'));
  get diagnostics v_gone = row_count;

  select * into v_kind from public.buff_kinds k
   where k.season_seconds is null and k.subject_kind = 'PORT' and k.effect in ('WANT', 'TOLL')
   order by md5(v_slot || ':kind:' || k.code), k.code
   limit 1;
  if not found then
    return jsonb_build_object('slot', v_slot, 'named', false, 'why', 'no kind', 'deleted', v_gone);
  end if;

  -- the harbour: in the slot's own order, the first that holds no event and, for a WANT, whose quay shows at least three of its goods
  -- (so the Trade cards carry the want); walked one harbour at a time and stopped at the first, so the usual cost is a few harbours
  for r in select p.id from public.ports p
            where p.kind = 'HARBOUR'
              and not exists (select 1 from public.active_buffs ab join public.buff_kinds k on k.code = ab.kind_code
                               where k.season_seconds is null and ab.subject_id = p.id and ab.source like 'event:%' and ab.ends_at > p_at)
            order by md5(v_slot || ':port:' || p.id::text), p.code
  loop
    if v_kind.effect <> 'WANT'
       or (select count(*) from (select 1 from public.port_goods pg join public.goods g on g.id = pg.good_id
                                  where pg.port_id = r.id and g.category = any (v_kind.categories) and public.quay_shows(pg.port_id, pg.good_id)
                                  limit 3) z) >= 3 then
      v_port := r.id;
      exit;
    end if;
  end loop;
  if v_port is null then
    return jsonb_build_object('slot', v_slot, 'named', false, 'why', 'no harbour', 'deleted', v_gone);
  end if;

  v_start := p_at + make_interval(secs => public.wc_num('world_event_lead_seconds'));
  v_end   := v_start + make_interval(secs => v_kind.duration_seconds);
  insert into public.active_buffs (kind_code, subject_id, season, starts_at, ends_at, source)
  values (v_kind.code, v_port, null, v_start, v_end, v_key)
  returning id into v_id;

  if v_kind.effect = 'WANT' then
    -- the quote walk asks world.want_left only on a row that carries the marker (0255): set it where it was never set
    update public.port_goods pg set want_period = public.want_period(v_start)
      from public.goods g
     where pg.port_id = v_port and g.id = pg.good_id and g.category = any (v_kind.categories) and pg.want_period is null;
    get diagnostics v_marks = row_count;
  end if;

  perform public.news_post('EVENT_' || v_kind.code, v_port, null, null, null, 'world-event:' || v_id::text,
                           jsonb_build_object('words', jsonb_build_object('city', public.news_place(v_port)),
                                              'event', v_kind.code, 'starts_at', v_start, 'ends_at', v_end));

  return jsonb_build_object('slot', v_slot, 'named', true, 'kind', v_kind.code, 'port_id', v_port, 'starts_at', v_start, 'ends_at', v_end,
                            'marked', v_marks, 'deleted', v_gone);
end
$function$;

CREATE OR REPLACE FUNCTION world.world_events()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
-- 0469: THE WORLD EVENTS, served: every event running or announced, soonest first. A row says the kind, its effect and what it is worth
-- (a WANT's multiple, a TOLL's points), the goods it is for, the harbour, its start and end, and whether it is on now. Nothing about who
-- trades there. Dark: {"on": false}.
declare
  v_now timestamptz := now();
begin
  if not public.world_events_on() then
    return jsonb_build_object('on', false);
  end if;
  return jsonb_build_object(
    'on', true,
    'now', v_now,
    'events', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', ab.id, 'code', k.code, 'effect', k.effect,
               'mult', case when k.effect = 'WANT' then public.want_mult_of(k.magnitude_pct) end,
               'toll_pct', case when k.effect = 'TOLL' then k.magnitude_pct end,
               'categories', coalesce(to_jsonb(k.categories), '[]'::jsonb),
               'port_id', p.id, 'port_code', p.code, 'port_name', p.name,
               'starts_at', ab.starts_at, 'ends_at', ab.ends_at, 'live', ab.starts_at <= v_now)
             order by ab.starts_at, p.code), '[]'::jsonb)
        from public.active_buffs ab
        join public.buff_kinds k on k.code = ab.kind_code
        join public.ports p on p.id = ab.subject_id
       where k.season_seconds is null and ab.source like 'event:%' and ab.ends_at > v_now));
end
$function$;

CREATE OR REPLACE FUNCTION world.week_news()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  -- 0576: THE WEEK'S NEWS: the WEEK_UP / WEEK_DOWN lines the turn posted (public.week_turn, 0572) for the list standing now, in the one shape of a
  -- news item, and only those in an open square within the cap (the writer's own two tests, asked again: a square can shut later). {on (the weekly list is lit), week (the list's week, null with none), items (at most two, the bigger rise first)}.
  -- Dark, or no list standing, or the first list (no previous one to move from): items []. Reads; writes nothing.
  select jsonb_build_object('on', public.week_prices_on(), 'week', w.week_start, 'items', coalesce(w.items, '[]'::jsonb))
    from (select 1) o
    left join lateral (
      select pw.week_start,
             (select jsonb_agg(public.news_item(n) order by n.id)
                from public.world_news n
               where n.kind in ('WEEK_UP', 'WEEK_DOWN', 'WEEK_PRICE') and n.id in (select e::bigint from jsonb_array_elements_text(pw.news) e)
                 and not public.square_shut(public.harbour_square(n.port_id))
                 and abs(coalesce((n.detail ->> 'pct')::numeric, 0)) <= public.wc_num('week_news_cap_pct')) as items
        from public.price_weeks pw
       where pw.ended_at is null and public.week_prices_on()
       order by pw.week_start desc limit 1) w on true
$function$;

CREATE OR REPLACE FUNCTION public.event_want(p_port uuid, p_good uuid)
 RETURNS TABLE(mult numeric, cap numeric)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
#variable_conflict use_column
begin
  -- 0487: plpgsql so its plan is kept for the session (PostgreSQL 17 plans a SQL body again at every call); the body is its SQL body, word for word
  return query
  -- 0469: a world event's want for this good at this harbour NOW: the multiple (the strongest running WANT whose categories hold the
  -- good) and the units a want-period it buys at it. No row dark, in an open economy (the city pays from its purse, as 0255's wants),
  -- or when no such event is running. Read only by world.want_left, THE one reader of a want.
  select public.want_mult_of(max(k.magnitude_pct)), round(public.wc_num('world_event_want_cap_pct') * max(pg.stock_target), 2)
    from public.active_buffs ab
    join public.buff_kinds k on k.code = ab.kind_code
    join public.goods g on g.id = p_good
    join public.port_goods pg on pg.port_id = p_port and pg.good_id = p_good
   where public.world_events_on() and coalesce(public.economy_closed(), false)
     and ab.subject_id = p_port and ab.starts_at <= now() and ab.ends_at > now()
     and k.subject_kind = 'PORT' and k.effect = 'WANT' and g.category = any (k.categories)
  having count(*) > 0

  ;
end
$function$;

do $r$
declare
  v_def text;
  h record;
  k record;
begin
  create temp table back_0599 (fn text, ord int, new text, old text) on commit drop;
  insert into back_0599 values
  ('cmd.do_sell(uuid,jsonb)', 1,
$h$  if g.id is null then raise exception 'E_NO_SUCH_GOOD: unknown good' using errcode = 'P0001'; end if;
  perform public.event_seller(f.player_id);   -- 0599 (dark: nothing): a world event's price is the companies'; a merchant house is served no event want$h$,
$h$  if g.id is null then raise exception 'E_NO_SUCH_GOOD: unknown good' using errcode = 'P0001'; end if;$h$),
  ('cmd.do_sell(uuid,jsonb)', 2,
$h$    -- 0599: A SHORT PURSE PAYS WHAT IT CAN OF A WORLD EVENT'S PRICE: the units it can bear at that price, the rest at the plain one
    -- (public.event_part_fit leaves that count in byeharu.event_part; cleared after the tally below). It dropped the event's price for
    -- the whole lot, while half the lot sold first was paid it in full.
    if round(q.total / v_haul) > v_bal then
      perform public.event_part_fit(f.port_id, g.id, v_qty, nullif((p_args->>'limit'), '')::numeric, p_fleet, v_bal * v_haul);
      if coalesce(current_setting('byeharu.event_part', true), '') <> '' then
        select * into q from world.quote(f.port_id, g.id, v_qty, 'sell',
                                         nullif((p_args->>'limit'), '')::numeric, p_fleet);
      end if;
    end if;
    -- 0263 (E6b fix, §4b): a short city drops its want premium FIRST — the whole lot re-priced at the normal price$h$,
$h$    -- 0263 (E6b fix, §4b): a short city drops its want premium FIRST — the whole lot re-priced at the normal price$h$),
  ('cmd.do_sell(uuid,jsonb)', 3,
$h$  if current_setting('byeharu.want_off', true) = 'on' then   -- 0263: the premium was dropped for this sale only
    perform set_config('byeharu.want_off', '', true);
  end if;
  if current_setting('byeharu.event_off', true) = 'on' then   -- 0599: the seller was set aside for this sale only
    perform set_config('byeharu.event_off', '', true);
  end if;
  if coalesce(current_setting('byeharu.event_part', true), '') <> '' then   -- 0599: the purse's part was for this sale only
    perform set_config('byeharu.event_part', '', true);
  end if;$h$,
$h$  if current_setting('byeharu.want_off', true) = 'on' then   -- 0263: the premium was dropped for this sale only
    perform set_config('byeharu.want_off', '', true);
  end if;$h$),
  ('public.storage_sale_for(uuid,uuid,uuid,numeric)', 1,
$h$    if public.economy_closed() then v_haul := 1; end if;
    -- 0599: a short purse pays what it can of a world event's price, the rest plain (public.event_part_fit, as cmd.do_sell asks it)
    if round(q.total / v_haul) > v_bal then
      perform public.event_part_fit(p_port, g.id, v_qty, null, null, v_bal * v_haul);
      if coalesce(current_setting('byeharu.event_part', true), '') <> '' then
        select * into q from world.quote(p_port, g.id, v_qty, 'sell', null, null);
      end if;
    end if;
    if round(q.total / v_haul) > v_bal
       and exists (select 1 from world.want_left(p_port, g.id) w where w.left_units > 0) then$h$,
$h$    if public.economy_closed() then v_haul := 1; end if;
    if round(q.total / v_haul) > v_bal
       and exists (select 1 from world.want_left(p_port, g.id) w where w.left_units > 0) then$h$),
  ('public.storage_sale_for(uuid,uuid,uuid,numeric)', 2,
$h$  if current_setting('byeharu.want_off', true) = 'on' then
    perform set_config('byeharu.want_off', '', true);
  end if;
  if coalesce(current_setting('byeharu.event_part', true), '') <> '' then   -- 0599: the purse's part was for this sale only
    perform set_config('byeharu.event_part', '', true);
  end if;

  -- 0174: the townsfolk's premium, as cmd.do_sell posts it$h$,
$h$  if current_setting('byeharu.want_off', true) = 'on' then
    perform set_config('byeharu.want_off', '', true);
  end if;

  -- 0174: the townsfolk's premium, as cmd.do_sell posts it$h$),
  ('public.npc_leg_lines(uuid,uuid,uuid,numeric,integer,numeric)', 1,
$h$  select * into sr from public.standing_routes where id = p_route;
  -- 0599 (dark: nothing): a merchant house plans with the price it will be paid: no world event's want is served to anything this
  -- leg is ranked, sized or priced with. Cleared at the one way out below; a failure takes the setting back with the step that failed.
  perform public.event_seller(sr.player_id, true);
  select * into h from public.npc_houses where player_id = sr.player_id;$h$,
$h$  select * into sr from public.standing_routes where id = p_route;
  select * into h from public.npc_houses where player_id = sr.player_id;$h$),
  ('public.npc_leg_lines(uuid,uuid,uuid,numeric,integer,numeric)', 2,
$h$  perform public.event_seller(null);   -- 0599: the leg is priced: the next reader is nobody's plan
  -- 0406: `cost` is what the kept parcels cost her at p_from: her cargo at cost when she makes p_to, the value public.npc_plan asks the dock fee for$h$,
$h$  -- 0406: `cost` is what the kept parcels cost her at p_from: her cargo at cost when she makes p_to, the value public.npc_plan asks the dock fee for$h$),
  ('world.sale_totals(uuid,jsonb)', 1,
$h$        -- 0599: a world event's price counts only if she ARRIVES while it runs: `in_s`, the real seconds from now to her arrival at this
        -- stop as her plan knows it (absent: now). It priced every stop as of now: an event over before she lands, or not begun.
        select q.total into v_all
          from public.quote_span(v_port, v_good, v_u0 + v_units,
                 v_now + make_interval(secs => least(greatest(case when jsonb_typeof(e.v -> 'in_s') = 'number' then (e.v ->> 'in_s')::numeric else 0 end, 0), 2592000)::double precision),
                 v_now + make_interval(secs => least(greatest(case when jsonb_typeof(e.v -> 'in_s') = 'number' then (e.v ->> 'in_s')::numeric else 0 end, 0), 2592000)::double precision),
                 p_fleet) q;$h$,
$h$        select q.total into v_all from world.quote(v_port, v_good, v_u0 + v_units, 'sell', null, p_fleet) q;$h$),
  ('world.contracts(uuid)', 1,
$h$
                                                    -- 0599: a world event's price is in it only if the event runs from now to the offer's end (she may land any time between)
                                                    from public.quote_span(c.port_id, c.good_id, floor(c.premium_ducats / c.premium_per_unit), now(), public.clock_start('game_day', c.expires_day)) qs) end,$h$,
$h$
                                                    from world.quote(c.port_id, c.good_id, floor(c.premium_ducats / c.premium_per_unit), 'sell') qs) end,$h$),
  ('world.contracts(uuid)', 2,
$h$(select qs.total from public.quote_span(c.port_id, c.good_id, floor(c.premium_ducats / c.premium_per_unit), now(), public.clock_start('game_day', c.expires_day)) qs) end,$h$,
$h$(select qs.total from world.quote(c.port_id, c.good_id, floor(c.premium_ducats / c.premium_per_unit), 'sell') qs) end,$h$),
  ('public.week_turn(timestamp with time zone)', 1,
$h$  if exists (select 1 from public.price_weeks w where w.ended_at is null and w.week_start >= v_week) then
    return public.week_rumour(p_now);   -- 0599: nothing to turn: Saturday's rumour, told once a week at its hour (dark, or not its hour: null)
  end if;
  if not pg_try_advisory_xact_lock(hashtext('byeharu-voyage:week-turn')) then$h$,
$h$  if exists (select 1 from public.price_weeks w where w.ended_at is null and w.week_start >= v_week) then
    return null;
  end if;
  if not pg_try_advisory_xact_lock(hashtext('byeharu-voyage:week-turn')) then$h$),
  ('public.week_turn(timestamp with time zone)', 2,
$h$  perform public.week_rumour_close(v_week);   -- 0599: whether last week's rumours held, against the list just written (dark: nothing)
  return jsonb_build_object('turned', true, 'week', v_week, 'rows', v_n, 'news', v_news);$h$,
$h$  return jsonb_build_object('turned', true, 'week', v_week, 'rows', v_n, 'news', v_news);$h$);
  for h in select distinct b.fn from back_0599 b loop
    v_def := replace(pg_get_functiondef(h.fn::regprocedure), E'\r', '');
    for k in select b.new, b.old from back_0599 b where b.fn = h.fn order by b.ord desc loop
      v_def := replace(v_def, k.new, k.old);
    end loop;
    if exists (select 1 from back_0599 b where b.fn = h.fn and position(b.new in v_def) > 0) then
      raise exception 'rollback 0599: a hunk of % is still in the body', h.fn;
    end if;
    execute v_def;
  end loop;
end $r$;
update public.world_config set value = '3600'::jsonb,
       description = '0469: how long before it starts an event is named (in the news, on the map, on Trade).'
 where key = 'world_event_lead_seconds';
update public.world_config set value = '0.25'::jsonb,
       description = '0469: the units a city buys at a famine''s or a festival''s price per want-period, as a fraction of its stock target of that good.'
 where key = 'world_event_want_cap_pct';
update public.buff_kinds set magnitude_pct = 100.00,
       blurb = 'The harvest failed and the granaries are bare. The city pays double for food and grain brought in, for as long as it lasts.'
 where code = 'FAMINE';
update public.buff_kinds set magnitude_pct = 75.00,
       blurb = 'The city keeps its feast days. Wine, fine things and jewels sell high while the streets are full.'
 where code = 'FESTIVAL';
insert into public.world_config (key, value, description) values
  ('world_event_slot_seconds', '3600'::jsonb, '0469: how often the server may name a world event, in real seconds (one draw a slot).'),
  ('world_event_chance', '0.5'::jsonb, '0469: the chance a slot names an event (when fewer than world_event_max are running or announced).');
delete from public.world_config where key in ('world_event_hours', 'world_event_kinds', 'world_event_houses', 'world_event_want_min_units',
                                              'week_rumour_enabled', 'week_rumour_hours', 'week_rumour_strong_pct', 'week_rumour_result_hours');
drop function public.event_seller(uuid, boolean);
drop function public.event_part_fit(uuid, uuid, numeric, numeric, uuid, numeric);
drop function public.quote_span(uuid, uuid, numeric, timestamptz, timestamptz, uuid);
drop function public.week_rumour(timestamptz);
drop function public.week_rumour_close(timestamptz);
drop function public.week_rumour_at(timestamptz);
drop function public.week_rumour_on();
alter table public.price_weeks drop column rumours;
-- the three news kinds stay if a WEEK_RUMOUR row was ever posted (world_news names its kind); else:
delete from public.news_kinds k where k.kind like 'WEEK_RUMOUR%' and not exists (select 1 from public.world_news n where n.kind = k.kind);
select jsonb_build_object('rolled back', true,
  'whole', md5(replace(pg_get_functiondef('public.event_want(uuid,uuid)'::regprocedure), E'\r', '')) = '5b3516b5382f3c77b03ac3d75d7810c6'
       and md5(replace(pg_get_functiondef('public.tick_world_events(timestamp with time zone)'::regprocedure), E'\r', '')) = '12a63e632d4143660ba1bc2e59d24887'
       and md5(replace(pg_get_functiondef('world.world_events()'::regprocedure), E'\r', '')) = 'aad4712a5a1322d2f8c52599b3eb9546'
       and md5(replace(pg_get_functiondef('world.week_news()'::regprocedure), E'\r', '')) = '122a2de793fc741a7aa24dbe62ba963d',
  'do_sell', md5(replace(pg_get_functiondef('cmd.do_sell(uuid,jsonb)'::regprocedure), E'\r', '')) = 'c4bb24706bd2d055f35563e9b9e13a86') as done;
