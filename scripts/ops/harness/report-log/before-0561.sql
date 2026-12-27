-- BEFORE 0561 (the Report is a voyage log). A PROD CHECK: read-only, ONE statement, a pure SELECT (no function of ours is called).
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/report-log/before-0561.sql
-- WHAT IT ANSWERS, before the PR:
--   anchor_once   the registry's body holds 0561's hunk anchor exactly once (the migration refuses otherwise), and the read is not there yet
--   indexes       the three indexes the read is served by exist
--   busiest       for the THREE companies with the most arrivals in the last day, what world.report_log()'s first page (50 stops) would
--                 touch: her fleets, the stops found, the hours the page spans, the ledger rows in that range (the read's one range scan,
--                 by ledger_player_created) and how many of them name a stop of the page. This is the read's own selection, with the
--                 company named here instead of signed in.
-- COST: three companies; per company at most 51 voyages a fleet by voyages_fleet_ended_0249 and one range of her own ledger.
begin transaction read only;
set local statement_timeout = '15s';
with who as (
  select v.player_id, count(*) as arrivals_day
    from public.voyages v join public.players p on p.id = v.player_id
   where not p.is_npc and v.status = 'ARRIVED' and v.eta > now() - interval '1 day' and v.eta <= now()
   group by v.player_id order by count(*) desc limit 3
), cand as (
  select w.player_id, f.id as fleet_id, x.id as voyage_id, x.departed_at, x.eta as at
    from who w join public.fleets f on f.player_id = w.player_id
    cross join lateral (select v.id, v.departed_at, v.eta from public.voyages v
                         where v.fleet_id = f.id and v.status = 'ARRIVED' order by v.eta desc limit 51) x
), page as (
  select c.* from (select c.*, rank() over (partition by c.player_id order by c.at desc) as rnk from cand c) c where c.rnk <= 50
), span as (
  select p.player_id, count(*) as stops, min(p.departed_at) as lo, max(p.at) as newest from page p group by p.player_id
), scan as (
  select s.player_id, count(*) as ledger_rows_in_range,
         count(*) filter (where l.voyage_id in (select p.voyage_id from page p where p.player_id = s.player_id)) as rows_of_the_page
    from span s join public.ledger l on l.player_id = s.player_id and l.created_at >= s.lo
   group by s.player_id
)
select jsonb_build_object(
  'anchor_once', (select (length(d) - length(replace(d, $h$      ('world',       'money_feed',            'timestamptz, int'),$h$, ''))) / length($h$      ('world',       'money_feed',            'timestamptz, int'),$h$) = 1
                    from (select replace(pg_get_functiondef('public.client_rpc_entry_points()'::regprocedure), E'\r', '') as d) q),
  'read_absent', to_regprocedure('world.report_log(timestamp with time zone,integer)') is null,
  'indexes', (select count(*) = 3 from pg_indexes i where i.schemaname = 'public'
               and i.indexname in ('ledger_player_created', 'voyages_fleet_ended_0249', 'fleets_player_name_unique')),
  'busiest', (select jsonb_agg(jsonb_build_object(
                'arrivals_last_day', w.arrivals_day,
                'fleets', (select count(*) from public.fleets f where f.player_id = w.player_id),
                'stops', s.stops,
                'page_spans_hours', round((extract(epoch from now() - s.lo) / 3600)::numeric, 1),
                'ledger_rows_in_range', coalesce(c.ledger_rows_in_range, 0),
                'rows_of_the_page', coalesce(c.rows_of_the_page, 0)) order by w.arrivals_day desc)
                from who w join span s on s.player_id = w.player_id left join scan c on c.player_id = w.player_id),
  'head', (select max(version) from supabase_migrations.schema_migrations)
) as before_0561;
commit;
