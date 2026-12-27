-- 0608, AFTER the deploy. Read-only, one statement, no volatile function.
--   names      the four squares, each with its own name: N45W030 "The Western Approaches", N30W045 "Flores and the Horse Latitudes",
--              N15W045 "The Trade Wind Passage", N45W045 "The Western Ocean".
--   sea        the sea keeps its name (expect "The Western Ocean").
begin transaction read only;
set local statement_timeout = '15s';
select
  (select jsonb_object_agg(s.id, s.name) from public.map_squares s where s.id in ('N45W030', 'N30W045', 'N15W045', 'N45W045')) as names,
  (select z.name from public.sea_zones z where z.code = 'NOR-MID') as sea;
rollback;
