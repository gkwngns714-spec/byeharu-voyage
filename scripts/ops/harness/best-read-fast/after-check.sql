-- 0543 AFTER, at +1, +10 and +30 minutes (read only; one statement): the players' Best and fixed jobs not waiting on "slow"; the beat as before.
-- Wanted: readers_definer false; slow_waits 0 (a job may still wait 'nothing', 'low' or 'purse': prices, not the clock); beat avg under 2,000 ms.
begin transaction read only;
set local statement_timeout = '15s';
select now() as read_at,
       (select bool_or(p.prosecdef) from pg_proc p where p.oid in ('public.sea_open_rung(boolean)'::regprocedure, 'public.seas_judged()'::regprocedure)) as readers_definer,
       (select jsonb_agg(jsonb_build_object('kind', j.kind, 'runs', j.runs, 'paused', j.paused_reason, 'last', j.last)) from public.fleet_jobs j join public.players p on p.id = j.player_id and not p.is_npc) as jobs,
       (select count(*) from public.fleet_jobs j where j.last->>'wait' = 'slow') as slow_waits,
       (select jsonb_build_object('n', count(*), 'avg_ms', round(avg(b.ms)::numeric, 1), 'errors', count(*) filter (where b.error is not null))
          from public.arrivals_beats b where b.at >= now() - interval '30 minutes') as beats;
rollback;
