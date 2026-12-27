-- BEFORE 0550 (a job keeps itself going). A PROD CHECK: read-only, ONE statement, cheap.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/job-keeps/before-0550.sql
-- What the file leans on, read from the catalog, world_config and a few static rows: no game table is scanned, and the only functions
-- called are stable (pg_get_functiondef, to_regprocedure, public.port_has_shipyard, public.npc_known_legs, public.sea_course).
-- EXPECTED: head 20260818000547 (or the head just under 0550 once 0548 and 0549 are in: their files touch neither hunked body, see
--   hunk_plan and hunk_hire, which must stay 1); applied false; hunk_plan 1; hunk_hire 1; needs true; lisbon_yard true; lisbon_hands above 0
--   (the probe sets its own, so 0 does not fail it); far a harbour without a yard and far_yards the three nearest yards with a course to at
--   least one (else the probe's last arm waits, which it accepts); jobs_lit, sea_courses_lit as the owner left them.
begin transaction read only;
set local statement_timeout = '15s';
select
  (select max(version) from supabase_migrations.schema_migrations) as head,
  (exists (select 1 from public.world_config where key in ('job_keeps_enabled', 'job_hull_floor')) or to_regprocedure('public.job_keep(uuid)') is not null) as applied,
  (select (length(d) - length(replace(d, h, ''))) / length(h)
     from (select replace(pg_get_functiondef('public.fleet_job_plan(uuid)'::regprocedure), E'\r', '') as d,
                  E'  v_s := public.fleet_unfit(p_fleet);\n  if v_s is not null then\n    -- short of crew where none can be hired' as h) t) as hunk_plan,
  (select (length(d) - length(replace(d, h, ''))) / length(h)
     from (select replace(pg_get_functiondef('cmd.do_hire(uuid,jsonb)'::regprocedure), E'\r', '') as d,
                  E'  v_left := v_count;\n  for r in select s.id, (public.ship_base(s.id)).crew_max - s.crew as room\n' as h) t) as hunk_hire,
  (to_regprocedure('public.fleet_unfit(uuid)') is not null and to_regprocedure('public.port_hires(uuid)') is not null
   and to_regprocedure('public.fleet_crew_shortfall(uuid)') is not null and to_regprocedure('public.crew_hire_cost(uuid,integer)') is not null
   and to_regprocedure('public.fleet_repair_due(uuid,numeric)') is not null and to_regprocedure('public.fleet_repair_cost(uuid,numeric,jsonb)') is not null
   and to_regprocedure('public.port_has_shipyard(uuid)') is not null and to_regprocedure('public.fleet_job_sails(uuid,uuid,text[])') is not null
   and to_regprocedure('public.fleet_job_open(uuid,jsonb)') is not null) as needs,
  (select public.port_has_shipyard(p.id) from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR') as lisbon_yard,
  (select p.crew_pool from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR') as lisbon_hands,
  (select value from public.world_config where key = 'fleet_jobs_enabled') as jobs_lit,
  (select value from public.world_config where key = 'sea_courses_enabled') as sea_courses_lit,
  (select value from public.world_config where key = 'hire_crew_rate') as hire_crew_rate,
  (select jsonb_build_object('far', f.code, 'far_yards',
            (select jsonb_agg(jsonb_build_object('yard', y.code, 'course', public.sea_course(f.id, y.id) is not null) order by y.d, y.code)
               from (select p.id, p.code, asin(sqrt(power(sin(radians(p.lat - f.lat) / 2), 2) + cos(radians(f.lat)) * cos(radians(p.lat)) * power(sin(radians(p.lon - f.lon) / 2), 2))) as d
                       from public.ports p where p.kind = 'HARBOUR' and p.id <> f.id and public.port_has_shipyard(p.id)
                      order by 3, 2 limit 3) y))
     from (select p.id, p.code, p.lat, p.lon
             from public.ports l cross join lateral public.npc_known_legs(l.id) k join public.ports p on p.id = k.to_port and p.kind = 'HARBOUR'
            where l.code = 'LIS' and l.kind = 'HARBOUR' and not public.port_has_shipyard(k.to_port) order by k.nm, k.code limit 1) f) as probe_far;
commit;
