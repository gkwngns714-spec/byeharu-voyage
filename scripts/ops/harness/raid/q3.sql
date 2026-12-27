begin transaction read only;
set local statement_timeout = '15s';
select pg_get_functiondef('voyage.settle(uuid, timestamp with time zone)'::regprocedure);
rollback;
