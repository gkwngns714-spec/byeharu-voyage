-- 0608, BEFORE the deploy. Read-only, one statement, no volatile function. Names only: no company is named.
--   names      the four squares of the Western Ocean as they are named now (expect "The Western Ocean" four times).
--   taken      how many squares already bear one of the three new names (expect 0: the file refuses otherwise).
--   squares    how many squares the chart holds (expect 288).
begin transaction read only;
set local statement_timeout = '15s';
select
  (select jsonb_object_agg(s.id, s.name) from public.map_squares s where s.id in ('N45W030', 'N30W045', 'N15W045', 'N45W045')) as names,
  (select count(*) from public.map_squares s where s.name in ('The Western Approaches', 'Flores and the Horse Latitudes', 'The Trade Wind Passage')) as taken,
  (select count(*) from public.map_squares) as squares;
rollback;
