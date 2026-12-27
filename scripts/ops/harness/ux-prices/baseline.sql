-- THE BASELINE for read-cost-0563.sql (read only; one statement): what a call costs with no work in it (the CLI, the login, the wire).
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/ux-prices/baseline.sql
begin transaction read only;
set local statement_timeout = '15s';
select 1 as r;
rollback;
