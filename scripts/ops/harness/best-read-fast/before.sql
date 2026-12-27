-- 0543 BEFORE (read only; one statement): the live bodies hold each old text of 0543's hunks once; the two captain-level functions are the 2-argument ones.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/best-read-fast/before.sql
begin transaction read only;
set local statement_timeout = '15s';
select (select max(version) from supabase_migrations.schema_migrations) as head,
       (select (length(d) - length(replace(d, $t$world.quote(f.port_id, p_good, v_qty, 'buy', null, p_fleet)$t$, ''))) / length($t$world.quote(f.port_id, p_good, v_qty, 'buy', null, p_fleet)$t$)
          || '/' || (length(d) - length(replace(d, $t$world.quote(f.port_id, p_good, v_try, 'buy', null, p_fleet)$t$, ''))) / length($t$world.quote(f.port_id, p_good, v_try, 'buy', null, p_fleet)$t$)
          from (select replace(pg_get_functiondef('public.fleet_buy_capacity(uuid,uuid)'::regprocedure), E'\r', '') d) q) as max_hunks,
       (select (length(d) - length(replace(d, $t$world.quote((select id from src), p_good, f.n, 'buy', null, p_fleet) qb$t$, ''))) / length($t$world.quote((select id from src), p_good, f.n, 'buy', null, p_fleet) qb$t$)
          from (select replace(pg_get_functiondef('world.board_sell_memo(uuid,uuid,jsonb,jsonb)'::regprocedure), E'\r', '') d) q) as buys_hunk,
       (select (length(d) - length(replace(d, 'captain_level_mult(po.id, jt.focus)', ''))) / length('captain_level_mult(po.id, jt.focus)')
          || '/' || (length(d) - length(replace(d, 'captain_level_mult(po.id, t.focus)', ''))) / length('captain_level_mult(po.id, t.focus)')
          from (select replace(pg_get_functiondef('public.crew_terms(uuid,timestamp with time zone)'::regprocedure), E'\r', '') d) q) as crew_hunks,
       to_regprocedure('public.captain_level(uuid,text)') is not null and to_regprocedure('public.captain_level(uuid,text,jsonb)') is null as captain_level_2arg;
rollback;
