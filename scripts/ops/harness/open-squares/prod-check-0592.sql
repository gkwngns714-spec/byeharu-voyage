-- 0592 PROD CHECK (read only). Run before the push and after it. One statement; it calls no function but pg_get_functiondef, to_reg*,
--   has_function_privilege and two STABLE readings (public.fleet_wave, public.harbour_zone with public.harbour_square).
--   before: head 20260818000591; new_fns 0; open_to_others 0; h_shut 1, h_shut_close 1, h_use 1, h_offer 1 (each hunk's old text is in
--           the live body once: a figure other than 1 means the file refuses itself and nothing is applied); offer_hull 0;
--           shut_is_delegate 0; use_is_delegate 0; offer_auth true; probe_left 0.
--   after:  head 20260818000592; new_fns 4; open_to_others 0 (no client role and not service_role); h_shut 0, h_shut_close 0, h_use 0,
--           h_offer 0 (the old text is gone from the one-argument bodies and the offer); moved_shut 1, moved_use 1 (0591's bodies stand
--           under the two-argument names with the new text once); offer_hull 1; shut_is_delegate 1; use_is_delegate 1; offer_auth true;
--           probe_left 0.
--   Read, not judged (the same before and after): best_wave_sold (15 on the local world), canaries_asks (the wave each sea of the
--           Canaries' square asks: 10 on the local world), companies and companies_short (companies of people, and those whose best
--           fleet is under the lowest of canaries_asks: these read "Your ships cannot sail here yet" on that square after the push).
begin transaction read only;
set local statement_timeout = '15s';
with d as (
  select replace(pg_get_functiondef('public.company_seas_shut(uuid)'::regprocedure), E'\r', '') as shut,
         replace(pg_get_functiondef('public.squares_use(uuid)'::regprocedure), E'\r', '') as use,
         replace(pg_get_functiondef('world.square_offer(text)'::regprocedure), E'\r', '') as offer,
         coalesce(replace(pg_get_functiondef(to_regprocedure('public.company_seas_shut(uuid,numeric)')), E'\r', ''), '') as shut2,
         coalesce(replace(pg_get_functiondef(to_regprocedure('public.squares_use(uuid,numeric)')), E'\r', ''), '') as use2),
n as (select array['public.company_wave(uuid)', 'public.company_seas_shut(uuid,numeric)', 'public.squares_use(uuid,numeric)', 'public.square_hull_short(uuid,text)'] as fns),
z as (select array(select distinct s.wave_min from public.ports p join public.sea_zones s on s.code = public.harbour_zone(p.id)
                    where p.kind = 'HARBOUR' and public.harbour_square(p.id) = 'N15W030' order by 1) as asks),
w as (select p.id, (select max(public.fleet_wave(f.id)) from public.fleets f where f.player_id = p.id) as wave
        from public.players p where not p.is_npc and p.retired_at is null)
select (select max(version) from supabase_migrations.schema_migrations) as head,
       (select count(*) from unnest(n.fns) q where to_regprocedure(q) is not null) as new_fns,
       (select count(*) from unnest(n.fns) q, unnest(array['anon', 'authenticated', 'service_role']) r
         where to_regprocedure(q) is not null and has_function_privilege(r, to_regprocedure(q), 'execute')) as open_to_others,
       (length(d.shut) - length(replace(d.shut, 'select greatest((select max(public.fleet_wave(f.id)) from public.fleets f where f.player_id = p_player),', '')))
         / length('select greatest((select max(public.fleet_wave(f.id)) from public.fleets f where f.player_id = p_player),') as h_shut,
       (length(d.shut) - length(replace(d.shut, 'where public.hull_shut(p_player, c.code) is null))::numeric as wave', '')))
         / length('where public.hull_shut(p_player, c.code) is null))::numeric as wave') as h_shut_close,
       (length(d.use) - length(replace(d.use, 'select public.company_seas_shut(p_player) as shut,', ''))) / length('select public.company_seas_shut(p_player) as shut,') as h_use,
       (length(d.offer) - length(replace(d.offer, E'    ''use'', u.use,\n    ''refusal'', public.square_open_refusal(v_id, s.id));', '')))
         / length(E'    ''use'', u.use,\n    ''refusal'', public.square_open_refusal(v_id, s.id));') as h_offer,
       (length(d.shut2) - length(replace(d.shut2, 'greatest(public.company_wave(p_player),', ''))) / length('greatest(public.company_wave(p_player),') as moved_shut,
       (length(d.use2) - length(replace(d.use2, 'select public.company_seas_shut(p_player, p_wave)', ''))) / length('select public.company_seas_shut(p_player, p_wave)') as moved_use,
       (length(d.offer) - length(replace(d.offer, 'public.square_hull_short(v_id, s.id)', ''))) / length('public.square_hull_short(v_id, s.id)') as offer_hull,
       (length(d.shut) - length(replace(d.shut, 'select public.company_seas_shut(p_player, null::numeric)', ''))) / length('select public.company_seas_shut(p_player, null::numeric)') as shut_is_delegate,
       (length(d.use) - length(replace(d.use, 'from public.squares_use(p_player, null::numeric) u', ''))) / length('from public.squares_use(p_player, null::numeric) u') as use_is_delegate,
       has_function_privilege('authenticated', 'world.square_offer(text)', 'execute') as offer_auth,
       (select max(c.wave) from public.ship_classes c where c.tier <= (select (x.value #>> '{}')::int from public.world_config x where x.key = 'player_hull_tier_max')) as best_wave_sold,
       z.asks as canaries_asks,
       (select count(*) from w) as companies,
       (select count(*) from w where coalesce(w.wave, 0) < z.asks[1]) as companies_short,
       (select count(*) from public.players p where p.company_name in ('Casa do Casco 0592', 'Mercador 0592')) as probe_left
  from d, n, z;
rollback;
