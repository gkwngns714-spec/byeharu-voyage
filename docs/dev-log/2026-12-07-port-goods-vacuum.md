# 2026-12-07: `port-goods-vacuum`: why port_goods has not been autovacuumed since 11-01 (no migration; 0560 is NOT used)

**The alarm.** The gate at 02:08 UTC printed `public.port_goods` (103 MB with its indexes) at 306,096 dead rows against 159,766 live
(65.7 % dead), last autovacuum 2026-11-01 19:37, while 37 other tables had been vacuumed in the last hour. The beat stood at about
505 ms mean / 1,648 ms p95 (about 150 ms earlier in the day). The question: why does autovacuum skip this table, and is that the slowness?

**The answer.** Autovacuum does not skip it and nothing blocks it. **0297 set it that way on purpose**, and 2026-11-01 19:37 is the minute
0297 deployed. The table is healthy by every figure that matters, and the measurements below do not support it as the cause of the slow
beat. No migration is written: lowering the trigger would bring back the passes 0297 removed (21 % of all disk reads that day) and buy
nothing. No manual VACUUM is needed either.

## Measured on prod (read only; `scripts/ops/harness/port-goods-vacuum/state.sql`; gate green before each)

Five reads in all: the gate twice (02:09, 02:12) and the state three times (02:09:42, 02:13:21, 02:27:56). One more state read at 02:12
failed to connect ("Failed to create login role: connection timeout") and read nothing.

| | figure | what it says |
|---|---|---|
| storage options | `fillfactor=30, autovacuum_vacuum_scale_factor=0, autovacuum_vacuum_threshold=1000000, autovacuum_analyze_scale_factor=0, autovacuum_analyze_threshold=4500000` | 0292 + 0297, unchanged. No `autovacuum_enabled`. The vacuum trigger is 1,000,000 dead versions; the table stands at about 330,000, a third of it |
| server | `autovacuum on`, `track_counts on`, naptime 60 s, 3 workers, PostgreSQL 17.6 | the sweeper runs (36 tables vacuumed in the last hour) |
| dead versions | 306,096 → 317,039 → 315,980 → 331,704 → 337,405 → 331,739 over 20 minutes | a level, not a climb: about two old versions a live row |
| updates, 02:09:42 → 02:27:56 | 194,052 (10,640 a minute), **194,052 of them HOT (100 %)**, 0 to a new page | every update stays on its page; nothing is left for a vacuum to remove from the indexes |
| updates, all time | 3,261,501,580, HOT 98.906 %; the 35,371,058 that left their page did not grow in the window | the non-HOT ones are old (before fillfactor 30) |
| heap | **10,755 pages = 84 MB**, 14.9 rows a page, `relallvisible` 0 | the same 84 MB as on 11-14 (`daily.sql`'s note; 14,374 pages on 11-01). **No bloat in five weeks without a vacuum** |
| indexes | `port_goods_pkey` 1,942 pages, `port_goods_good_id_idx` 536, `port_goods_makes_0264` 11; all valid | 19 MB together; 84 + 19 = the gate's 103 MB |
| disk reads of the heap | 23,370 blocks in 18 min (21 a second, 0.17 MB/s) against 1.1 M cache hits | the table lives in memory |
| blockers | locks on the table: none, none, then one `AccessShareLock` of `tick_lap_starts` (1 s old). Oldest transaction 0-1 s, oldest snapshot 1-13 xids old, 0 idle in transaction, 0 prepared, 0 replication slots. No pass running, no autovacuum worker on it | nothing cancels or holds back a vacuum; none is asked for |
| counters | `autovacuum_count` 398 (all before 0297), `autoanalyze_count` 1,022, last autoanalyze 12-06 23:25 (one about every 7 h: 4.5 M changes at 10,640 a minute) | analyze works as 0297 set it |
| freeze | `age(relfrozenxid)` 22,837,019 of 200,000,000 | about 0.63 M a day: the forced freeze pass comes by itself in about 9 months, reads 84 MB once |
| the beat at 02:12 | 535 ms mean / 1,898 ms p95, 228 beats in 5 min, db 1,015 MB, 1 session waiting on the disk | slow, gate green |

Also searched in the chain: no migration sets `autovacuum_enabled`; no migration or cron body takes `LOCK TABLE` on `port_goods` outside
0292's one-off rewrite; the only options ever set on it are 0292's fillfactor and 0297's four. 0412 and 0428 left it alone on purpose.

## Why the dead share is 66 % and harmless

The drift job writes about 10,400 rows a run (one harbour in fifteen, 0420). Each update is in-page (HOT): the old version stays on the
page until the page is next touched, and that touch (the next drift, a trade, a read) prunes it on the spot. `n_dead_tup` counts the
versions waiting for that touch. It is an estimate (analyze re-seeds it from a sample, updates add, prunes subtract), it sits at about two
a row, and it cannot go far beyond: fillfactor 30 leaves room for about three versions a row, which is why every update still fits.
A VACUUM would clear the versions and the same level would be back within one drift round (15 minutes). `daily.sql` already leaves the
table out of "vacuum behind" for this reason; its note says the share used to be a 2-35 % saw, and today it is a flat ~66 %. That change
of shape is NOT explained here (some reader that used to prune the whole table every quarter of an hour seems to have stopped; the last
whole-table scan was 00:42). It moves pruning work, not the size: pages, HOT share and indexes are as before.

`slim-db/health.sql` holds `dead_under 320000` for this table and reads not-ok at today's 331,000-337,000. That bound was set under the
saw; the lead may want to raise it or drop it. Not changed here: one evening of samples is not enough to pick a new number.

## What this leaves for the slow beat

Not port_goods' vacuum. What today's other logs already say: `world.good_board` is slow in its own function work (4.7 s warm, profiled in
`2026-12-07-board-fast.md`: SQL bodies planned again at every call), and HQ has its own repair open (#950). The one fact seen here that
points at load: a connection to the database timed out at 02:12 while the gate showed 4 active sessions. To find the beat's cost, read
`db-health/waits.sql` once while it is slow.

## What is in the PR

- `scripts/ops/harness/port-goods-vacuum/state.sql`: the read above (catalog and statistics views only; the table itself is not scanned).
- `scripts/ops/harness/db-health/gate.sql`: four comment lines saying that port_goods' dead share and old last_autovacuum are 0297's
  setting, and where to look instead. No statement changes.
- This file. No migration, no proof (nothing behaves differently), no rollback (nothing to roll back).

If the owner or lead still wants a pass: `vacuum (verbose) public.port_goods;` (plain, not FULL; no blocking lock; reads 84 MB). It is
not recommended: it is undone within 15 minutes.
