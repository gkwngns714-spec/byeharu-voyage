-- 0542 BEFORE (read only; one statement): 0541 is there as 0542 expects: the hunk's text once in public.sea_refusal, the two readers still SECURITY DEFINER.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/boundary-fast/before.sql
begin transaction read only;
set local statement_timeout = '15s';
select (select max(version) from supabase_migrations.schema_migrations) as head,
       (length(d) - length(replace(d, 'or ((p_open is null or public.sea_conditions_on())', ''))) / length('or ((p_open is null or public.sea_conditions_on())') as hunk_found,
       (select bool_and(p.prosecdef) from pg_proc p where p.oid in ('public.sea_open_rung(boolean)'::regprocedure, 'public.seas_judged()'::regprocedure)) as readers_definer
  from (select replace(pg_get_functiondef('public.sea_refusal(integer,numeric,text[],jsonb,integer)'::regprocedure), E'\r', '') as d) q;
rollback;
