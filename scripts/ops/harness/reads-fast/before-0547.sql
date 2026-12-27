-- 0547 BEFORE (read only; one statement): prod is at 0546 and each OLD text of 0547's four hunks is in its live body once (generated from the migration).
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/reads-fast/before-0547.sql
-- Expected: head 20260818000546, every hunk 1.
begin transaction read only;
set local statement_timeout = '15s';
select (select max(version) from supabase_migrations.schema_migrations) as head, jsonb_build_object(
  'public.crew_pct#1', (select (length(d) - length(replace(d, $t$                and (exists (select 1 from public.captain_active ca
                               join public.trait_effects te on te.trait = ca.trait and te.effect = p_effect
                              where ca.player_officer_id = po.id)
                     or exists (select 1 from public.captain_job j
                                  join public.trait_effects te on te.trait = j.job and te.effect = p_effect
                                 where j.officer_id = po.officer_id))) then
$t$, ''))) / length($t$                and (exists (select 1 from public.captain_active ca
                               join public.trait_effects te on te.trait = ca.trait and te.effect = p_effect
                              where ca.player_officer_id = po.id)
                     or exists (select 1 from public.captain_job j
                                  join public.trait_effects te on te.trait = j.job and te.effect = p_effect
                                 where j.officer_id = po.officer_id))) then
$t$)
     from (select replace(pg_get_functiondef('public.crew_pct(uuid,uuid,text,uuid,timestamp with time zone)'::regprocedure), E'\r', '') d) q),
  'world.board_sell_memo#1', (select (length(d) - length(replace(d, $t$  v_purser  numeric := world.spread_purser(p_fleet, p_good);
$t$, ''))) / length($t$  v_purser  numeric := world.spread_purser(p_fleet, p_good);
$t$)
     from (select replace(pg_get_functiondef('world.board_sell_memo(uuid,uuid,jsonb,jsonb)'::regprocedure), E'\r', '') d) q),
  'world.board_sell_memo#2', (select (length(d) - length(replace(d, $t$  o_memo := v_memo || jsonb_build_object('q', (v_memo->'q') || (v_new->'q'), 'f', (v_memo->'f') || (v_new->'f'), 't', (v_memo->'t') || (v_new->'t'));
$t$, ''))) / length($t$  o_memo := v_memo || jsonb_build_object('q', (v_memo->'q') || (v_new->'q'), 'f', (v_memo->'f') || (v_new->'f'), 't', (v_memo->'t') || (v_new->'t'));
$t$)
     from (select replace(pg_get_functiondef('world.board_sell_memo(uuid,uuid,jsonb,jsonb)'::regprocedure), E'\r', '') d) q),
  'world.crew_bonuses#1', (select (length(d) - length(replace(d, $t$    'totals', (select coalesce(jsonb_agg(jsonb_build_object(
                 'effect', ce.code, 'pct', round(public.crew_pct(p_fleet, null, ce.code) * 100, 2),
                 'line', public.trait_effect_words(ce.words, public.crew_pct(p_fleet, null, ce.code) * 100, null))
                 order by ce.ord), '[]'::jsonb)
                from public.crew_effects ce
               where ce.scope = 'fleet' and ce.code in (select x.effect from public.crew_terms(p_fleet) x where x.value_pct > 0)))
$t$, ''))) / length($t$    'totals', (select coalesce(jsonb_agg(jsonb_build_object(
                 'effect', ce.code, 'pct', round(public.crew_pct(p_fleet, null, ce.code) * 100, 2),
                 'line', public.trait_effect_words(ce.words, public.crew_pct(p_fleet, null, ce.code) * 100, null))
                 order by ce.ord), '[]'::jsonb)
                from public.crew_effects ce
               where ce.scope = 'fleet' and ce.code in (select x.effect from public.crew_terms(p_fleet) x where x.value_pct > 0)))
$t$)
     from (select replace(pg_get_functiondef('world.crew_bonuses(uuid)'::regprocedure), E'\r', '') d) q)) as hunks;
rollback;
