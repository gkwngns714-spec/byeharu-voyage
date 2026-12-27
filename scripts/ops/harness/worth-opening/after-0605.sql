-- 0604 and 0605, AFTER the deploy. Read-only, one statement, no volatile function.
-- Expect: the three names; public.squares_beside and the two functions of 0605 there and not a client's; `delivering` 0 until a client
-- writes the word (orders that carry `deliver`), `missed` 0 (SOLD events of the last day that say job_missed); `bought` as before the
-- deploy, to the row (0604 writes no company's squares).
begin transaction read only;
set local statement_timeout = '15s';
select
  (select jsonb_object_agg(s.id, s.name) from public.map_squares s where s.id in ('N30W030', 'N15W030', 'N15W015')) as names,
  (select jsonb_build_object('squares', count(*), 'companies', count(distinct cs.player_id)) from public.company_squares cs) as bought,
  jsonb_build_object(
    'squares_beside', to_regprocedure('public.squares_beside(text,text)') is not null,
    'hold_job_at', to_regprocedure('public.hold_job_at(uuid,uuid,timestamp with time zone)') is not null,
    'do_sell_delivering', to_regprocedure('cmd.do_sell_delivering(uuid,jsonb)') is not null,
    'a_client_may_call_one', has_function_privilege('authenticated', 'cmd.do_sell_delivering(uuid,jsonb)', 'execute')
                             or has_function_privilege('authenticated', 'public.hold_job_at(uuid,uuid,timestamp with time zone)', 'execute')
                             or has_function_privilege('authenticated', 'public.squares_beside(text,text)', 'execute')) as functions,
  (select count(*) from public.orders o where o.verb = 'SELL' and o.args -> 'deliver' = 'true'::jsonb and o.issued_at > now() - interval '1 day') as delivering,
  (select count(*) from public.events e where e.kind = 'SOLD' and e.created_at > now() - interval '1 day' and e.payload ? 'job_missed') as missed;
rollback;
