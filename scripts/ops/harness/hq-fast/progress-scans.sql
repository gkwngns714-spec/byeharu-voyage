-- HQ-FAST: public.player_progress' FIVE scans of the owner's company against the TWO scans 0559 makes of them, timed in one statement
-- (each form run twice: the second run of each is the warm one), and their figures compared. A PROD CHECK: read-only, ONE statement, pure
-- SELECTs of her own rows (events and ledger by player, the indexes the function reads by). Run with the gate green.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/hq-fast/progress-scans.sql
-- `old_ms` / `new_ms`: [first run, second run]. `same`: the two forms' figures are equal. `fn_ms`: one call of the live function.
begin transaction read only;
set local statement_timeout = '15s';
with who as materialized (
  select p.id, (public.levels_bite_on() and not p.is_npc) as lit, clock_timestamp() as t from public.players p where p.id = 'c85b31cb-8274-4801-999d-6c40f57ddf74'
), o1 as materialized (
  select who.id, who.lit, who.t as t0,
         (select coalesce(sum(abs(l.ducats_delta)), 0) from public.ledger l join public.events e on e.id = l.ref_event_id
           where l.player_id = who.id and e.kind in ('BOUGHT', 'SOLD')) as turnover,
         (select count(distinct e.payload->>'to') from public.events e where e.player_id = who.id and e.kind = 'VOYAGE_REPORT' and e.payload ? 'to') as ports,
         (select jsonb_build_array(coalesce(sum((e.payload->>'total_nm')::numeric), 0),
                                   coalesce(sum(case when who.lit and e.payload ? 'voyage_id' then
                                     (select sum(public.fight_points(ve.payload->>'outcome')) from public.voyage_events ve
                                       where ve.voyage_id = (e.payload->>'voyage_id')::uuid and ve.kind = 'PIRATES') end), 0))
            from public.events e where e.player_id = who.id and e.kind = 'VOYAGE_REPORT' and e.payload ? 'total_nm') as nm,
         (select coalesce(sum(abs(l.ducats_delta)), 0) from public.ledger l join public.events e on e.id = l.ref_event_id
           where l.player_id = who.id and e.kind in ('INVESTED', 'DONATED')) as given,
         (select count(*) from public.events e where e.player_id = who.id and e.kind = 'MAYOR_DAY') as mdays
    from who
), o1t as materialized (select o1.*, clock_timestamp() as t1 from o1
), n1 as materialized (
  select o1t.id, o1t.lit,
         (select jsonb_build_array(coalesce(sum(abs(l.ducats_delta)) filter (where e.kind in ('BOUGHT', 'SOLD')), 0),
                                   coalesce(sum(abs(l.ducats_delta)) filter (where e.kind in ('INVESTED', 'DONATED')), 0))
            from public.ledger l join public.events e on e.id = l.ref_event_id
           where l.player_id = o1t.id and e.kind in ('BOUGHT', 'SOLD', 'INVESTED', 'DONATED')) as coin,
         (select jsonb_build_array(count(distinct e.payload->>'to') filter (where e.kind = 'VOYAGE_REPORT' and e.payload ? 'to'),
                                   coalesce(sum((e.payload->>'total_nm')::numeric) filter (where e.kind = 'VOYAGE_REPORT' and e.payload ? 'total_nm'), 0),
                                   coalesce(sum(case when o1t.lit and e.payload ? 'voyage_id' then
                                     (select sum(public.fight_points(ve.payload->>'outcome')) from public.voyage_events ve
                                       where ve.voyage_id = (e.payload->>'voyage_id')::uuid and ve.kind = 'PIRATES') end)
                                     filter (where e.kind = 'VOYAGE_REPORT' and e.payload ? 'total_nm'), 0),
                                   count(*) filter (where e.kind = 'MAYOR_DAY'))
            from public.events e where e.player_id = o1t.id and e.kind in ('VOYAGE_REPORT', 'MAYOR_DAY')) as ev
    from o1t
), n1t as materialized (select n1.*, clock_timestamp() as t2 from n1
), o2 as materialized (
  select n1t.id, n1t.lit,
         (select coalesce(sum(abs(l.ducats_delta)), 0) from public.ledger l join public.events e on e.id = l.ref_event_id
           where l.player_id = n1t.id and e.kind in ('BOUGHT', 'SOLD')) as turnover,
         (select count(distinct e.payload->>'to') from public.events e where e.player_id = n1t.id and e.kind = 'VOYAGE_REPORT' and e.payload ? 'to') as ports,
         (select jsonb_build_array(coalesce(sum((e.payload->>'total_nm')::numeric), 0),
                                   coalesce(sum(case when n1t.lit and e.payload ? 'voyage_id' then
                                     (select sum(public.fight_points(ve.payload->>'outcome')) from public.voyage_events ve
                                       where ve.voyage_id = (e.payload->>'voyage_id')::uuid and ve.kind = 'PIRATES') end), 0))
            from public.events e where e.player_id = n1t.id and e.kind = 'VOYAGE_REPORT' and e.payload ? 'total_nm') as nm,
         (select coalesce(sum(abs(l.ducats_delta)), 0) from public.ledger l join public.events e on e.id = l.ref_event_id
           where l.player_id = n1t.id and e.kind in ('INVESTED', 'DONATED')) as given,
         (select count(*) from public.events e where e.player_id = n1t.id and e.kind = 'MAYOR_DAY') as mdays
    from n1t
), o2t as materialized (select o2.id, o2.lit, clock_timestamp() as t3 from o2
), n2 as materialized (
  select o2t.id,
         (select jsonb_build_array(coalesce(sum(abs(l.ducats_delta)) filter (where e.kind in ('BOUGHT', 'SOLD')), 0),
                                   coalesce(sum(abs(l.ducats_delta)) filter (where e.kind in ('INVESTED', 'DONATED')), 0))
            from public.ledger l join public.events e on e.id = l.ref_event_id
           where l.player_id = o2t.id and e.kind in ('BOUGHT', 'SOLD', 'INVESTED', 'DONATED')) as coin,
         (select jsonb_build_array(count(distinct e.payload->>'to') filter (where e.kind = 'VOYAGE_REPORT' and e.payload ? 'to'),
                                   coalesce(sum((e.payload->>'total_nm')::numeric) filter (where e.kind = 'VOYAGE_REPORT' and e.payload ? 'total_nm'), 0),
                                   coalesce(sum(case when o2t.lit and e.payload ? 'voyage_id' then
                                     (select sum(public.fight_points(ve.payload->>'outcome')) from public.voyage_events ve
                                       where ve.voyage_id = (e.payload->>'voyage_id')::uuid and ve.kind = 'PIRATES') end)
                                     filter (where e.kind = 'VOYAGE_REPORT' and e.payload ? 'total_nm'), 0),
                                   count(*) filter (where e.kind = 'MAYOR_DAY'))
            from public.events e where e.player_id = o2t.id and e.kind in ('VOYAGE_REPORT', 'MAYOR_DAY')) as ev
    from o2t
), n2t as materialized (select n2.id, clock_timestamp() as t4 from n2
), fn as materialized (select public.player_progress(n2t.id) as r, n2t.t4 from n2t
), fnt as materialized (select fn.r, fn.t4, clock_timestamp() as t5 from fn)
select jsonb_build_object(
  'old_ms', jsonb_build_array((select round((extract(epoch from t1 - t0) * 1000)::numeric, 1) from o1t), (select round((extract(epoch from o2t.t3 - n1t.t2) * 1000)::numeric, 1) from o2t, n1t)),
  'new_ms', jsonb_build_array((select round((extract(epoch from n1t.t2 - o1t.t1) * 1000)::numeric, 1) from n1t, o1t), (select round((extract(epoch from n2t.t4 - o2t.t3) * 1000)::numeric, 1) from n2t, o2t)),
  'fn_ms', (select round((extract(epoch from t5 - t4) * 1000)::numeric, 1) from fnt),
  'same', (select n1.coin = jsonb_build_array(o1.turnover, o1.given) and n1.ev = jsonb_build_array(o1.ports, o1.nm->0, o1.nm->1, o1.mdays) from n1, o1),
  'figures', (select jsonb_build_object('coin', n1.coin, 'ev', n1.ev) from n1),
  'beat_ms', (select round(avg(b.ms)) from public.arrivals_beats b where b.at > now() - interval '5 minutes')) as r;
rollback;
