begin transaction read only;
set local statement_timeout = '15s';
select json_agg(version order by version) from supabase_migrations.schema_migrations where version > '20260818000198';
rollback;
