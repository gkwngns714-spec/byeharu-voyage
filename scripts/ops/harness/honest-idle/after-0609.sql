-- after-0609.sql: READ ONLY, one select inside a read-only transaction. Run AFTER the deploy of 0609: at +1 minute and at +30 minutes.
-- WANTED: head 20260818000609 or later; doors true (the two new functions, authenticated alone); knob 7; entry 2 (both among the
--   client's entry points); marks: each of the six hunked bodies carries its 0609 mark; full_stores_30m: PROVISIONED events of the
--   last 30 minutes that put more than 20 tons aboard (Make ready no longer makes one: a number here after +30 minutes is an order
--   PROVISION ... FULL of her own, typed or pressed in the Inn); no_event_rows_30m: TAX, WAGES and VOYAGE_REWARD ledger rows of
--   the last 30 minutes that name no event (0 once the deploy is a minute old); jobs: the standing jobs now (compare with
--   before-0609.sql: a job goes only by her own Send, so `standing` falls slowly, never at the deploy's instant).
-- A FAIL: scripts/ops/harness/honest-idle/rollback-0609.md. QUICK for Make ready alone: the owner sets make_ready_days to 0.
begin transaction read only;
set local statement_timeout = '15s';
select
  (select max(version) from supabase_migrations.schema_migrations) as head,
  has_function_privilege('authenticated', 'cmd.move_stored(uuid,text,integer)', 'execute') and not has_function_privilege('anon', 'cmd.move_stored(uuid,text,integer)', 'execute')
    and has_function_privilege('authenticated', 'world.away_done(timestamptz,timestamptz)', 'execute') and not has_function_privilege('anon', 'world.away_done(timestamptz,timestamptz)', 'execute') as doors,
  (select c.value from public.world_config c where c.key = 'make_ready_days') as knob,
  (select count(*) from public.client_rpc_entry_points() e where e.function_name in ('move_stored', 'away_done') and e.fn is not null) as entry,
  (select jsonb_object_agg(p.proname, p.prosrc like '%0609%') from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where (n.nspname, p.proname) in (('cmd', 'make_ready'), ('cmd', 'replace_lines'), ('world', 'first_voyages'), ('cmd', 'do_sell'), ('public', 'storage_sale_for'), ('public', 'client_rpc_entry_points'))) as marks,
  (select count(*) from public.events e where e.kind = 'PROVISIONED' and e.created_at > now() - interval '30 minutes'
      and coalesce((e.payload ->> 'water_t')::numeric, 0) + coalesce((e.payload ->> 'food_t')::numeric, 0) > 20) as full_stores_30m,
  (select count(*) from public.ledger l where l.created_at > now() - interval '30 minutes' and l.kind in ('TAX', 'WAGES', 'VOYAGE_REWARD') and l.ref_event_id is null) as no_event_rows_30m,
  (select jsonb_build_object('standing', count(*), 'waiting', count(*) filter (where j.paused_reason is null and j.next_at > now()),
                             'stopped', count(*) filter (where j.paused_reason is not null)) from public.fleet_jobs j) as jobs;
commit;
