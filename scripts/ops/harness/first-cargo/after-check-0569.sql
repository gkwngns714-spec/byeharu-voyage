-- AFTER 0569 (a new company sails with her first cargo), at +1 minute after the push, and at +1 and +30 minutes after the switch
-- first_cargo_enabled is lit. A PROD CHECK: read-only, ONE statement, cheap: world_config by key, the catalog, one pass over
-- public.players (about 1,470 rows), and for the companies with a record their own fleet's cargo, ledger BUY rows and Lisbon flows by
-- player. No volatile function.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/first-cargo/after-check-0569.sql
-- EXPECTED after the push: head 20260818000569; functions all true; in_registry 1; in_door 2 (its comment and its call); switch false; share 0.5; max_seconds 180;
--   column true; probe_left 0; records 0.
-- EXPECTED once lit (each sign-up since): records counts them; every row of `loads` has a good (or a `why`: E_NO_GAIN when no sale from
--   her capital paid inside 3 minutes, another E_ code when the buy was refused: read it); for a good: aboard = units until she sells,
--   paid > 0 and at most half her start, ledger_buy = -paid on her first BUY, city_buy = paid while the city purses are lit (her coin went
--   to the city; none made or lost). purse_ok true (her purse is her start less what she paid, until she trades again).
--   THE SIGN TO TURN THE SWITCH OFF (rollback-0569.md): a sign-up refused at the door (found_house answering ok false where it did not
--   before), a `why` other than E_NO_GAIN on more than one row, city_buy not equal to paid with the purses lit, or a record on a merchant.
begin transaction read only;
set local statement_timeout = '15s';
select jsonb_build_object(
  'head', (select max(version) from supabase_migrations.schema_migrations),
  'functions', (select jsonb_object_agg(f, to_regprocedure(f) is not null)
                  from unnest(array['public.first_cargo_on()', 'public.first_cargo_pick(uuid)', 'public.first_cargo_load(uuid)', 'world.first_cargo()']) f),
  'in_registry', (select (length(d) - length(replace(d, 'first_cargo', ''))) / length('first_cargo')
                    from (select pg_get_functiondef('public.client_rpc_entry_points()'::regprocedure) as d) t),
  'in_door', (select (length(d) - length(replace(d, 'first_cargo_load', ''))) / length('first_cargo_load')
                from (select pg_get_functiondef('cmd.found_house(text,text)'::regprocedure) as d) t),
  'switch', (select value from public.world_config where key = 'first_cargo_enabled'),
  'share', (select value from public.world_config where key = 'first_cargo_purse_share'),
  'max_seconds', (select value from public.world_config where key = 'first_cargo_max_seconds'),
  'purses_lit', (select value from public.world_config where key = 'city_treasury_enabled'),
  'column', exists (select 1 from information_schema.columns c
                     where c.table_schema = 'public' and c.table_name = 'players' and c.column_name = 'first_cargo'),
  'probe_left', (select count(*) from public.players p where p.company_name in ('Casa Vazia Seis', 'Casa Carga Seis')),
  'records', (select count(*) from public.players p where p.first_cargo is not null),
  'on_merchants', (select count(*) from public.players p where p.is_npc and p.first_cargo is not null),
  'loads', (select coalesce(jsonb_agg(jsonb_build_object(
              'company', p.company_name, 'at', p.first_cargo ->> 'at', 'good', p.first_cargo ->> 'good', 'why', p.first_cargo ->> 'why',
              'units', p.first_cargo -> 'units', 'paid', p.first_cargo -> 'paid', 'sell_at', p.first_cargo ->> 'sell_at',
              'seconds', p.first_cargo -> 'seconds', 'profit', p.first_cargo -> 'profit',
              'aboard', (select coalesce(sum((s.cargo ->> (p.first_cargo ->> 'good'))::numeric), 0) from public.ships s
                          where s.fleet_id = (p.first_cargo ->> 'fleet')::uuid),
              'ledger_buy', (select l.ducats_delta from public.ledger l where l.player_id = p.id and l.kind = 'BUY' order by l.created_at limit 1),
              'city_buy', (select coalesce(sum(t.ducats), 0) from public.treasury_flows t
                            where t.player_id = p.id and t.kind = 'BUY' and t.port_id = (select pt.id from public.ports pt where pt.code = p.first_cargo ->> 'port' and pt.kind = 'HARBOUR')),
              'purse', p.ducats,
              'purse_ok', p.ducats = (select (c.value #>> '{}')::bigint from public.world_config c where c.key = 'starting_ducats')
                                     - coalesce((p.first_cargo ->> 'paid')::bigint, 0))
              order by p.first_cargo ->> 'at'), '[]'::jsonb)
              from public.players p where p.first_cargo is not null)
) as first_cargo_after;
commit;
