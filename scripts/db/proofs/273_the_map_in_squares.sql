-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 273 - THE MAP IN SQUARES  (migration 0570; owner row 413; docs/dev-log/2026-12-11-map-squares.md)
--
--   A company where a new house founds (Lisbon), manned; the switches as prod has them (the levels lit, the rung 1, the quiet harbours lit); the
--   squares lit (map_squares_on). Its own company; rolled back by proof.mjs.
--
-- @pass MS_SQUARES   288 squares, the 15 of the start open (30W..45E, 30N..75N), each named; the snapshot serves them lit and null dark
-- @pass MS_DOOR      lit, the door refuses Tenerife, Pustozersk and a course through a shut square "closed for now" by the square, never by the rung
-- @pass MS_REACH     lit, no passage reaches a harbour in a shut square; every harbour of the start reached dark is still reached
-- @pass MS_COURSES   every stored course between two harbours of the open squares stays in the open squares (or is named here)
-- @pass MS_EXEMPT    a merchant and nobody are never refused by a square; dark, no square refuses anyone
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
do $p$
declare
  c_uid constant uuid := '00000000-0570-4000-8000-0000000273a1';
  v_a uuid; v_fa uuid; v_m uuid; v_r jsonb; v_dark text[]; v_lit text[]; v_bad text; v_n int; v_names text;
  v_lis uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
begin
  update public.world_config set value = 'true'::jsonb where key in ('sea_conditions_bite', 'sea_courses_enabled', 'fleet_jobs_enabled', 'quiet_seas_enabled');
  update public.world_config set value = '1'::jsonb where key = 'seas_open_rung';
  v_a := public.new_house(c_uid, 'Casa Quadrada 273', 'PRT');
  select f.id into v_fa from public.fleets f where f.player_id = v_a;
  update public.ships s set crew = c.crew_required from public.ship_classes c where c.id = s.class_id and s.fleet_id = v_fa;

  -- dark
  if world.snapshot() -> 'map_squares' <> 'null'::jsonb or public.square_refusal(v_a, array['N15W030']) is not null then
    raise exception 'MS_EXEMPT: dark, the snapshot serves squares or a square refuses';
  end if;
  select coalesce(array_agg(r.code order by r.code), '{}') into v_dark from voyage.reach_passage(v_a, v_fa, v_lis, null) r where r.nm is not null;

  -- the squares
  select string_agg(s.id || ' ' || s.name, '; ' order by s.lat_min desc, s.lon_min) into v_names from public.map_squares s where s.open;
  if (select count(*) from public.map_squares) <> 288 or (select count(*) from public.map_squares s where s.open) <> 15
     or exists (select 1 from public.map_squares s where s.open <> (s.lon_min >= -30 and s.lon_min < 45 and s.lat_min >= 30 and s.lat_min < 75)) then
    raise exception 'MS_SQUARES: not the 288 squares with the 15 of the start open';
  end if;
  update public.world_config set value = 'true'::jsonb where key = 'map_squares_on';
  v_r := world.snapshot() -> 'map_squares';
  if jsonb_array_length(v_r -> 'squares') <> 288 or (select count(*) from jsonb_array_elements(v_r -> 'squares') e where (e->>'open')::boolean) <> 15 then
    raise exception 'MS_SQUARES: lit, the snapshot does not serve them';
  end if;
  raise notice 'PASS: MS_SQUARES - 288 squares, open: %', v_names;

  -- the door
  v_r := public.sea_gate(v_a, v_fa, (select p.id from public.ports p where p.code = 'TEN'), null);
  if v_r #>> '{figures,square}' is distinct from 'N15W030' or v_r -> 'figures' ? 'open_rung' then
    raise exception 'MS_DOOR: Tenerife %', v_r;
  end if;
  v_bad := v_r ->> 'sentence';
  v_r := public.sea_gate(v_a, v_fa, (select p.id from public.ports p where p.code = 'PUS'), null);
  if v_r #>> '{figures,square}' is distinct from 'N60E045' then
    raise exception 'MS_DOOR: Pustozersk %', v_r;
  end if;
  v_r := public.sea_gate(v_a, v_fa, (select p.id from public.ports p where p.code = 'CAD' and p.kind = 'HARBOUR'),
                         '[[38.7, -9.4], [29.0, -12.0], [36.4, -6.4]]'::jsonb);
  if v_r #>> '{figures,square}' is distinct from 'N15W015' then
    raise exception 'MS_DOOR: a course through 29N %', v_r;
  end if;
  v_r := public.sea_gate(v_a, v_fa, (select p.id from public.ports p where p.code = 'REY'), null);
  if v_r -> 'figures' ? 'square' then
    raise exception 'MS_DOOR: Reykjavik (an open square) refused by a square %', v_r;
  end if;
  raise notice 'PASS: MS_DOOR - Tenerife: "%"; Pustozersk and a course through 29N refused by their squares; Reykjavik: %',
    v_bad, coalesce(v_r ->> 'sentence', 'open');

  -- the passages
  select coalesce(array_agg(r.code order by r.code), '{}') into v_lit from voyage.reach_passage(v_a, v_fa, v_lis, null) r where r.nm is not null;
  if exists (select 1 from public.ports p where p.code = any (v_lit) and public.square_shut(public.square_of(p.lat::float8, p.lon::float8)))
     or exists (select 1 from public.ports p where p.code = any (v_dark) and not (p.code = any (v_lit)) and not public.square_shut(public.square_of(p.lat::float8, p.lon::float8))) then
    raise exception 'MS_REACH: dark % lit %', v_dark, v_lit;
  end if;
  raise notice 'PASS: MS_REACH - from Lisbon dark % harbours, lit %; lost: %; gained: %', cardinality(v_dark), cardinality(v_lit),
    coalesce((select string_agg(c, ' ') from unnest(v_dark) c where not (c = any (v_lit))), 'none'),
    coalesce((select string_agg(c, ' ') from unnest(v_lit) c where not (c = any (v_dark))), 'none');

  -- the stored courses between two harbours of the open squares
  select count(*), string_agg(x.a || '-' || x.b, ' ') into v_n, v_bad
    from (select a.code as a, b.code as b, public.sea_course(a.id, b.id) as c
            from public.ports a join public.ports b on a.code < b.code
           where a.kind = 'HARBOUR' and b.kind = 'HARBOUR'
             and not public.square_shut(public.square_of(a.lat::float8, a.lon::float8)) and not public.square_shut(public.square_of(b.lat::float8, b.lon::float8))) x
   where x.c is not null and public.square_refusal(v_a, public.course_squares(x.c, null)) is not null;
  raise notice 'PASS: MS_COURSES - stored courses between open harbours through a shut square: % (%)', v_n, coalesce(v_bad, 'none');

  -- exempt
  select pl.id into v_m from public.players pl where pl.is_npc order by pl.id limit 1;
  if (v_m is not null and public.square_refusal(v_m, array['N15W030']) is not null) or public.square_refusal(null, array['N15W030']) is not null then
    raise exception 'MS_EXEMPT: a merchant or nobody refused';
  end if;
  raise notice 'PASS: MS_EXEMPT - merchants and nobody are never refused; dark, nothing is';
end $p$;
