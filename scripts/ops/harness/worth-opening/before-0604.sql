-- 0604 and 0605, BEFORE the deploy. Read-only, one statement, no volatile function. COUNTS ONLY: no company is named.
--   bought        public.company_squares: how many squares companies have opened for coin, and by how many companies.
--   bought_empty  of those, the squares that hold no harbour, each with how many companies bought it and what they paid in all.
--                 0604 takes nothing from them: a square bought stays hers and open. If any stands here, the owner decides on a refund.
--   names         the three squares 0604 renames, as they are named now (expect "Macaronesia and the Canary Current" three times).
--   anchors       a line of each hunk of 0604 and 0605 occurs ONCE in its live body (the files refuse to apply otherwise): every
--                 figure is 1. They hold with 0603 applied before, or without it.
begin transaction read only;
set local statement_timeout = '15s';
select
  (select jsonb_build_object('squares', count(*), 'companies', count(distinct cs.player_id)) from public.company_squares cs) as bought,
  (select coalesce(jsonb_agg(jsonb_build_object('square', x.square_id, 'name', x.name, 'companies', x.n, 'paid', x.paid) order by x.square_id), '[]'::jsonb)
     from (select cs.square_id, s.name, count(distinct cs.player_id) as n, sum(cs.price) as paid
             from public.company_squares cs join public.map_squares s on s.id = cs.square_id
            where not exists (select 1 from public.ports p where p.kind = 'HARBOUR' and public.harbour_square(p.id) = cs.square_id)
            group by cs.square_id, s.name) x) as bought_empty,
  (select jsonb_object_agg(s.id, s.name) from public.map_squares s where s.id in ('N30W030', 'N15W030', 'N15W015')) as names,
  jsonb_build_object(
    'squares_use_step', (select (length(d) - length(replace(d, 'exists (select 1 from way w where w.step[1] = s.id) then ''step''', ''))) / length('exists (select 1 from way w where w.step[1] = s.id) then ''step''')
                           from (select replace(pg_get_functiondef('public.squares_use(uuid,numeric)'::regprocedure), E'\r', '') as d) x),
    'parse_tail',       (select (length(d) - length(replace(d, 'if v_tok in (''AT'', ''<='', ''>='', ''FOR'', ''FROM'') then i := i + 1; continue; end if;', ''))) / length('if v_tok in (''AT'', ''<='', ''>='', ''FOR'', ''FROM'') then i := i + 1; continue; end if;')
                           from (select replace(pg_get_functiondef('cmd.parse(uuid,uuid,text)'::regprocedure), E'\r', '') as d) x),
    'answering_first',  (select (length(d) - length(replace(d, 'if p_lap is null or p_args->>''qty'' is not null then', ''))) / length('if p_lap is null or p_args->>''qty'' is not null then')
                           from (select replace(pg_get_functiondef('cmd.do_sell_answering(uuid,jsonb,uuid)'::regprocedure), E'\r', '') as d) x),
    'sell_bonus_line',  (select (length(d) - length(replace(d, '|| case when v_bonus is not null then jsonb_build_object(''bonus'', v_bonus) else ''{}''::jsonb end));', ''))) / length('|| case when v_bonus is not null then jsonb_build_object(''bonus'', v_bonus) else ''{}''::jsonb end));')
                           from (select replace(pg_get_functiondef('cmd.do_sell(uuid,jsonb)'::regprocedure), E'\r', '') as d) x),
    'nets_declare',     (select (length(d) - length(replace(d, E'  v_net    bigint;\nbegin', ''))) / length(E'  v_net    bigint;\nbegin')
                           from (select replace(pg_get_functiondef('public.plan_nets(uuid,uuid,jsonb,jsonb)'::regprocedure), E'\r', '') as d) x),
    'nets_trip',        (select (length(d) - length(replace(d, 'public.trip_net_of(v_profit, v_tax, v_due, v_dock, null, null);', ''))) / length('public.trip_net_of(v_profit, v_tax, v_due, v_dock, null, null);')
                           from (select replace(pg_get_functiondef('public.plan_nets(uuid,uuid,jsonb,jsonb)'::regprocedure), E'\r', '') as d) x),
    'nets_row',         (select (length(d) - length(replace(d, 'v_out := v_out || jsonb_build_array(e.s || jsonb_build_object(''net'', v_net));', ''))) / length('v_out := v_out || jsonb_build_array(e.s || jsonb_build_object(''net'', v_net));')
                           from (select replace(pg_get_functiondef('public.plan_nets(uuid,uuid,jsonb,jsonb)'::regprocedure), E'\r', '') as d) x)) as anchors;
rollback;
