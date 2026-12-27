-- PORT_GOODS VACUUM STATE (0560). A PROD CHECK: read-only, ONE statement, cheap. Run the gate first; run this ONCE, not in a loop.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/port-goods-vacuum/state.sql
-- Reads ONLY the catalog (pg_class, pg_index, pg_settings), the statistics views (pg_stat_user_tables, pg_statio_user_tables,
-- pg_stat_user_indexes, pg_stat_progress_vacuum, pg_stat_activity, pg_locks, pg_prepared_xacts, pg_replication_slots) and cron.job.
-- public.port_goods itself is NOT scanned. Every function called is stable or immutable (now, age, pg_backend_pid, round, left,
-- regexp_replace, jsonb_build_object, pg_postmaster_start_time).
-- HOW TO READ IT:
--   options        the table's storage parameters. 0297's are fillfactor=30, vacuum threshold 1,000,000, analyze threshold 4,500,000;
--                  0560's are fillfactor=30, vacuum threshold 150,000, analyze threshold 4,500,000, cost delay 20, cost limit 25.
--   stat           n_dead_tup against the vacuum trigger; hot_pct = HOT updates / updates SINCE THE COUNTERS' RESET (stats_since);
--                  last_autovacuum / autovacuum_count say whether a pass has come.
--   heap           relpages (the heap's size; 14,374 at 0297), relallvisible (pages the visibility map marks; 0 = never vacuumed
--                  since the last rewrite), frozen_age (age of relfrozenxid; a freeze pass is forced at 200,000,000).
--   indexes        each index's pages and scans.
--   vacuum_now     a pass on any table, running now. locks / holders: who holds what on port_goods, and what pins the oldest row version.
begin transaction read only;
set local statement_timeout = '15s';
select jsonb_build_object(
  'at', now(),
  'up_since', pg_postmaster_start_time(),
  'options', (select c.reloptions from pg_class c where c.oid = 'public.port_goods'::regclass),
  'heap', (select jsonb_build_object('relpages', c.relpages, 'mb', round(c.relpages * 8192.0 / 1048576, 1), 'reltuples', c.reltuples,
                                     'relallvisible', c.relallvisible, 'frozen_age', age(c.relfrozenxid),
                                     'rows_a_page', round((c.reltuples / greatest(c.relpages, 1))::numeric, 1))
             from pg_class c where c.oid = 'public.port_goods'::regclass),
  'stat', (select jsonb_build_object('n_live_tup', s.n_live_tup, 'n_dead_tup', s.n_dead_tup, 'n_mod_since_analyze', s.n_mod_since_analyze,
                                     'n_ins_since_vacuum', s.n_ins_since_vacuum,
                                     'n_tup_upd', s.n_tup_upd, 'n_tup_hot_upd', s.n_tup_hot_upd, 'n_tup_newpage_upd', s.n_tup_newpage_upd,
                                     'hot_pct', round(100.0 * s.n_tup_hot_upd / greatest(s.n_tup_upd, 1), 3),
                                     'n_tup_ins', s.n_tup_ins, 'n_tup_del', s.n_tup_del,
                                     'seq_scan', s.seq_scan, 'seq_tup_read', s.seq_tup_read, 'last_seq_scan', s.last_seq_scan,
                                     'idx_scan', s.idx_scan, 'idx_tup_fetch', s.idx_tup_fetch,
                                     'last_vacuum', s.last_vacuum, 'last_autovacuum', s.last_autovacuum,
                                     'last_analyze', s.last_analyze, 'last_autoanalyze', s.last_autoanalyze,
                                     'vacuum_count', s.vacuum_count, 'autovacuum_count', s.autovacuum_count,
                                     'analyze_count', s.analyze_count, 'autoanalyze_count', s.autoanalyze_count)
             from pg_stat_user_tables s where s.relid = 'public.port_goods'::regclass),
  'stats_since', (select d.stats_reset from pg_stat_database d where d.datname = current_database()),
  'io', (select jsonb_build_object('heap_blks_read', o.heap_blks_read, 'heap_blks_hit', o.heap_blks_hit,
                                   'idx_blks_read', o.idx_blks_read, 'idx_blks_hit', o.idx_blks_hit)
           from pg_statio_user_tables o where o.relid = 'public.port_goods'::regclass),
  'indexes', (select jsonb_agg(jsonb_build_object('index', ic.relname, 'pages', ic.relpages, 'def', pg_get_indexdef(i.indexrelid),
                                                  'idx_scan', u.idx_scan, 'idx_tup_read', u.idx_tup_read, 'idx_tup_fetch', u.idx_tup_fetch,
                                                  'valid', i.indisvalid) order by ic.relname)
                from pg_index i join pg_class ic on ic.oid = i.indexrelid
                left join pg_stat_user_indexes u on u.indexrelid = i.indexrelid
               where i.indrelid = 'public.port_goods'::regclass),
  'settings', (select jsonb_object_agg(g.name, g.setting) from pg_settings g
                where g.name in ('autovacuum', 'track_counts', 'autovacuum_naptime', 'autovacuum_max_workers', 'autovacuum_vacuum_cost_delay',
                                 'autovacuum_vacuum_cost_limit', 'vacuum_cost_limit', 'autovacuum_vacuum_threshold', 'autovacuum_vacuum_scale_factor',
                                 'autovacuum_freeze_max_age', 'autovacuum_work_mem', 'maintenance_work_mem', 'old_snapshot_threshold',
                                 'idle_in_transaction_session_timeout', 'server_version')),
  'vacuum_now', (select coalesce(jsonb_agg(jsonb_build_object('table', p.relid::regclass::text, 'phase', p.phase, 'heap_blks_total', p.heap_blks_total,
                                                               'heap_blks_scanned', p.heap_blks_scanned, 'index_vacuum_count', p.index_vacuum_count)), '[]'::jsonb)
                   from pg_stat_progress_vacuum p),
  'autovacuum_workers', (select coalesce(jsonb_agg(jsonb_build_object('pid', a.pid, 'query', left(a.query, 100),
                                                                      'xact_s', round(extract(epoch from now() - a.xact_start)))), '[]'::jsonb)
                           from pg_stat_activity a where a.backend_type = 'autovacuum worker'),
  'locks', (select coalesce(jsonb_agg(jsonb_build_object('pid', l.pid, 'mode', l.mode, 'granted', l.granted, 'app', a.application_name,
                                                         'state', a.state, 'xact_s', round(extract(epoch from now() - a.xact_start)),
                                                         'query', left(regexp_replace(a.query, '\s+', ' ', 'g'), 100))), '[]'::jsonb)
              from pg_locks l left join pg_stat_activity a on a.pid = l.pid
             where l.locktype = 'relation' and l.relation = 'public.port_goods'::regclass and l.pid <> pg_backend_pid()),
  'holders', jsonb_build_object(
    'oldest_xmin_age', (select max(age(a.backend_xmin)) from pg_stat_activity a where a.backend_xmin is not null and a.pid <> pg_backend_pid()),
    'oldest_xact_s', (select round(extract(epoch from max(now() - a.xact_start))) from pg_stat_activity a
                       where a.xact_start is not null and a.pid <> pg_backend_pid()),
    'idle_in_xact', (select count(*) from pg_stat_activity a where a.state like 'idle in transaction%'),
    'prepared_xacts', (select count(*) from pg_prepared_xacts),
    'slots', (select coalesce(jsonb_agg(jsonb_build_object('slot', r.slot_name, 'active', r.active, 'xmin_age', age(r.xmin),
                                                           'catalog_xmin_age', age(r.catalog_xmin))), '[]'::jsonb) from pg_replication_slots r)),
  'cron_on_port_goods', (select coalesce(jsonb_agg(jsonb_build_object('job', j.jobname, 'schedule', j.schedule, 'active', j.active,
                                                                     'command', left(regexp_replace(j.command, '\s+', ' ', 'g'), 160)) order by j.jobname), '[]'::jsonb)
                           from cron.job j),
  'vacuumed_ever', (select jsonb_build_object('tables', count(*), 'never_autovacuumed', count(*) filter (where s.last_autovacuum is null),
                                              'vacuumed_last_hour', count(*) filter (where s.last_autovacuum > now() - interval '1 hour'))
                      from pg_stat_user_tables s)
) as r;
commit;
