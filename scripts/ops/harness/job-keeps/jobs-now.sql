-- JOB KEEPS (0550): the standing jobs now, and why any does not run. A PROD CHECK: read-only, ONE statement, cheap.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/job-keeps/jobs-now.sql
-- It reads public.fleet_jobs whole (one row a fleet with a job: tens of rows), each job's fleet and house by primary key, her ships by their
-- fleet index, and three knobs. No function but stable ones (now, count, jsonb_*). Nothing is written.
begin transaction read only;
set local statement_timeout = '15s';
with j as (
  select j.kind, j.paused_reason, j.last->>'wait' as wait, j.last->>'sentence' as sentence, j.next_at, j.runs, f.status,
         pl.is_npc,
         (select min(s.durability / nullif((select sb.durability from public.ship_base(s.id) sb), 0)) from public.ships s where s.fleet_id = j.fleet_id) as hull,
         (select coalesce(sum(greatest(0, c.crew_required - s.crew)), 0) from public.ships s join public.ship_classes c on c.id = s.class_id where s.fleet_id = j.fleet_id) as short
    from public.fleet_jobs j join public.fleets f on f.id = j.fleet_id join public.players pl on pl.id = j.player_id
)
select
  (select max(version) from supabase_migrations.schema_migrations) as head,
  (select value from public.world_config where key = 'fleet_jobs_enabled') as jobs_lit,
  (select value from public.world_config where key = 'run_guard_enabled') as run_guard_lit,
  (select value from public.world_config where key = 'passive_settings_enabled') as settings_lit,
  (select count(*) from j) as jobs,
  (select count(*) from j where is_npc) as jobs_of_houses,
  (select coalesce(jsonb_object_agg(k.kind, k.n), '{}'::jsonb) from (select kind, count(*) as n from j group by kind) k) as by_kind,
  (select count(*) from j where paused_reason is not null) as stopped,
  (select coalesce(jsonb_object_agg(k.paused_reason, k.n), '{}'::jsonb) from (select paused_reason, count(*) as n from j where paused_reason is not null group by paused_reason) k) as stopped_by_reason,
  (select count(*) from j where paused_reason is null and wait is not null and next_at > now()) as waiting,
  (select coalesce(jsonb_object_agg(k.wait, k.n), '{}'::jsonb) from (select wait, count(*) as n from j where paused_reason is null and wait is not null and next_at > now() group by wait) k) as waiting_by_reason,
  (select coalesce(jsonb_object_agg(k.status, k.n), '{}'::jsonb) from (select status, count(*) as n from j group by status) k) as by_fleet_status,
  (select count(*) from j where short > 0) as short_of_crew,
  (select count(*) from j where hull < 0.4) as hull_under_40,
  (select count(*) from j where hull <= 0) as hull_at_0,
  (select coalesce(sum(runs), 0) from j) as runs_of_these_jobs,
  (select coalesce(jsonb_agg(jsonb_build_object('kind', kind, 'stop', paused_reason, 'wait', wait, 'sentence', sentence, 'status', status, 'hull', round(hull, 2), 'short', short, 'runs', runs)), '[]'::jsonb)
     from (select * from j order by runs desc limit 12) t) as the_jobs;
commit;
