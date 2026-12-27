-- 0546 BEFORE (read only; one statement): prod is at 0545 and each OLD text of 0546's four hunks is in its live body once.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/reads-fast/before.sql
-- Expected: head 20260818000545, reach_hunks 1/1, hq_hunks 1/1.
begin transaction read only;
set local statement_timeout = '15s';
select (select max(version) from supabase_migrations.schema_migrations) as head,
       (select (length(d) - length(replace(d, $t$    v_title := public.title_level(p_player);
    v_wave  := public.fleet_wave(p_fleet);
    v_closed := public.sea_closed(p_player, p_fleet);$t$, ''))) / length($t$    v_title := public.title_level(p_player);
    v_wave  := public.fleet_wave(p_fleet);
    v_closed := public.sea_closed(p_player, p_fleet);$t$)
          || '/' || (length(d) - length(replace(d, $t$    v_beyond := public.sea_beyond(p_player, p_fleet, v_closed);   -- 0513$t$, ''))) / length($t$    v_beyond := public.sea_beyond(p_player, p_fleet, v_closed);   -- 0513$t$)
          from (select replace(pg_get_functiondef('voyage.reach_passage(uuid,uuid,uuid,numeric)'::regprocedure), E'\r', '') d) q) as reach_hunks,
       (select (length(d) - length(replace(d, $t$    v_pass := world.board_passages(p_player, f.id, f.port_id, (select sr.cap_nm from public.supply_reach(f.id) sr));$t$, ''))) / length($t$    v_pass := world.board_passages(p_player, f.id, f.port_id, (select sr.cap_nm from public.supply_reach(f.id) sr));$t$)
          || '/' || (length(d) - length(replace(d, $t$    loop
      v_dear := greatest(v_dear, coalesce((s.e->>'cost')::numeric, 0));$t$, ''))) / length($t$    loop
      v_dear := greatest(v_dear, coalesce((s.e->>'cost')::numeric, 0));$t$)
          from (select replace(pg_get_functiondef('public.hq_board_for(uuid)'::regprocedure), E'\r', '') d) q) as hq_hunks;
rollback;
