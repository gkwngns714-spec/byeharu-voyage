-- READS-FAST 5: prod's switches and number knobs, to set a local chain as prod's for measuring. A PROD CHECK: read-only, ONE statement, world_config only.
begin transaction read only;
set local statement_timeout = '15s';
select jsonb_object_agg(c.key, c.value) as r from public.world_config c where jsonb_typeof(c.value) in ('number', 'boolean');
rollback;
