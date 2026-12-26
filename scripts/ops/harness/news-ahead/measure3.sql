-- measure3.sql (LOCAL ONLY, run with --apply): WHAT ONE EVENT IS WORTH against a plain trip, by the coin a company brings.
-- A festival, then a famine, at Middelburg; the company buys at Antwerp the goods of the event's kinds that Antwerp sells and Middelburg does not,
-- in lots of 24 units, each time the lot that pays best for its cost, until her coin is spent or no lot pays. The same plan is made
-- twice: at the plain price and with the festival on. Every figure is world.quote's (the week's list, the week's fall). No hold, no
-- day's allowance and no Storage limit is counted: all she can pay for is taken to be at Middelburg when the festival runs (carried
-- in or stored up before), so this is the MOST an event can be worth to that much coin.
do $$ begin if inet_server_addr() is not null then raise exception 'local PGlite world only: this scene writes'; end if; end $$;
update public.world_config set value = 'true'::jsonb where key in ('map_squares_on', 'world_events_enabled', 'week_prices_enabled', 'economy_closed', 'price_fall_enabled');
update public.world_config set value = '100000'::jsonb where key = 'daily_cap_fraction';
select public.week_turn(now());
do $s$
declare
  v_a uuid := (select p.id from public.ports p where p.name = 'Antwerp' and p.kind = 'HARBOUR');
  v_b uuid := (select p.id from public.ports p where p.name = 'Middelburg' and p.kind = 'HARBOUR');
  v_set record; v_coin numeric; v_mode text; v_left numeric; v_bg uuid; v_bcost numeric; v_bgain numeric; v_broi numeric; g record; v_profit numeric; v_units numeric; v_goods int; v_out text; v_spent numeric;
  v_cats text[]; v_sell0 numeric; v_sell1 numeric; v_buy0 numeric; v_buy1 numeric;
begin
  if v_a is null or v_b is null then raise exception 'Antwerp or Middelburg is not in this world'; end if;
  update public.port_goods pg set want_period = coalesce(pg.want_period, public.want_period(now())) where pg.port_id = v_b;
  create temp table m3 (good_id uuid primary key, code text, n numeric) on commit drop;
  for v_set in select * from (values ('FESTIVAL x1.15, cap 0.1 of depth and at least 80', 'FESTIVAL', 15, 0.1, 80), ('FESTIVAL x1.2, the same cap', 'FESTIVAL', 20, 0.1, 80),
                                     ('FAMINE x1.25, the same cap', 'FAMINE', 25, 0.1, 80), ('FAMINE x1.2, the same cap', 'FAMINE', 20, 0.1, 80),
                                     ('FAMINE x1.15, the same cap', 'FAMINE', 15, 0.1, 80),
                                     ('before the review: FESTIVAL x1.75, cap 0.25 of depth', 'FESTIVAL', 75, 0.25, 0), ('before the review: FAMINE x2, cap 0.25 of depth', 'FAMINE', 100, 0.25, 0)) t(name, kind, mag, pct, minu) loop
    delete from public.active_buffs where source = 'event:at:measure3';
    insert into public.active_buffs (kind_code, subject_id, season, starts_at, ends_at, source)
      values (v_set.kind, v_b, null, now() - interval '1 minute', now() + interval '4 hours', 'event:at:measure3');
    v_cats := (select k.categories from public.buff_kinds k where k.code = v_set.kind);
    -- the source: Antwerp when it sells goods of the kind that Middelburg does not; else the nearest open harbour that sells the most of them
    v_a := (select p.id from public.ports p
             where p.kind = 'HARBOUR' and p.id <> v_b and not public.square_shut(public.harbour_square(p.id))
               and (select count(*) from public.port_goods pa join public.goods gd on gd.id = pa.good_id
                     where pa.port_id = p.id and gd.category = any (v_cats) and public.port_offers(p.id, pa.good_id) and not public.port_offers(v_b, pa.good_id) and pa.stock > 0) >= 2
             order by (p.name = 'Antwerp') desc, (select r.nm from voyage.reach_from(p.id) r where r.port_id = v_b) nulls last limit 1);
    raise notice '% goods % sells and Middelburg does not: %', v_set.kind, (select p.name from public.ports p where p.id = v_a), (select string_agg(gd.code || ' (depth ' || pb.stock_target || ')', ', ')
       from public.port_goods pa join public.goods gd on gd.id = pa.good_id join public.port_goods pb on pb.port_id = v_b and pb.good_id = pa.good_id
      where pa.port_id = v_a and gd.category = any (v_cats) and public.port_offers(v_a, pa.good_id) and not public.port_offers(v_b, pa.good_id) and pa.stock > 0);
    update public.buff_kinds set magnitude_pct = v_set.mag where code = v_set.kind;
    update public.world_config set value = to_jsonb(v_set.pct) where key = 'world_event_want_cap_pct';
    update public.world_config set value = to_jsonb(v_set.minu) where key = 'world_event_want_min_units';
    foreach v_coin in array array[40000, 300000, 2000000] loop
      v_out := '';
      foreach v_mode in array array['plain', 'event'] loop
        perform set_config('byeharu.want_off', case when v_mode = 'plain' then 'on' else '' end, true);
        truncate m3;
        insert into m3 select pa.good_id, gd.code, 0 from public.port_goods pa join public.goods gd on gd.id = pa.good_id
         where pa.port_id = v_a and gd.category = any (v_cats) and public.port_offers(v_a, pa.good_id) and not public.port_offers(v_b, pa.good_id) and pa.stock > 0;
        v_left := v_coin; v_profit := 0;
        loop
          v_bg := null; v_broi := null;
          for g in select m.good_id, m.n from m3 m loop
            select coalesce((select q.total from world.quote(v_b, g.good_id, g.n, 'sell', null, null) q where g.n > 0), 0),
                   (select q.total from world.quote(v_b, g.good_id, g.n + 24, 'sell', null, null) q),
                   coalesce((select q.total from world.quote(v_a, g.good_id, g.n, 'buy', null, null) q where g.n > 0), 0),
                   (select q.total from world.quote(v_a, g.good_id, g.n + 24, 'buy', null, null) q where q.units >= g.n + 24)
              into v_sell0, v_sell1, v_buy0, v_buy1;
            continue when v_buy1 is null or v_sell1 is null or v_buy1 - v_buy0 > v_left or (v_sell1 - v_sell0) <= (v_buy1 - v_buy0);
            if v_bg is null or ((v_sell1 - v_sell0) - (v_buy1 - v_buy0)) / (v_buy1 - v_buy0) > v_broi then
              v_bg := g.good_id; v_bcost := v_buy1 - v_buy0; v_bgain := (v_sell1 - v_sell0) - (v_buy1 - v_buy0); v_broi := v_bgain / v_bcost;
            end if;
          end loop;
          exit when v_bg is null;
          update m3 set n = n + 24 where good_id = v_bg;
          v_left := v_left - v_bcost; v_profit := v_profit + v_bgain;
        end loop;
        select sum(n), count(*) filter (where n > 0) into v_units, v_goods from m3;
        v_out := v_out || format(' %s: +%s (%s units of %s goods, %s spent);', v_mode, round(v_profit), v_units, v_goods, round(v_coin - v_left));
      end loop;
      perform set_config('byeharu.want_off', '', true);
      raise notice '[%] coin %:%', v_set.name, v_coin, v_out;
    end loop;
  end loop;
end $s$;
select 1 as done;
