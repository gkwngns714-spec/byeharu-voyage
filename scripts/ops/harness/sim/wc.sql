begin transaction read only;
set local statement_timeout = '15s';
select json_object_agg(key, value) from world_config;
rollback;
