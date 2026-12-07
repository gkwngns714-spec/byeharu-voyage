# 0560: her fleet's sheet says where she is and what her cargo sells for (owner row 404)

2026-12-07. No switch: one read and its face. Not deployed by the builder.

## Why
The owner: "when i press gaviota, my fleet in hq below party, i want to see what i have in ship (quantity), how much it bought, and how much it will sell. where it is and where it is heading."

Her sheet had her cargo's units and what she paid a unit (#939), and no sale under way: `world.workers` asks no quote, `world.actions` prices a run only from the harbour she lies in, and `world.good_board` prices one good at every city (seconds on prod, per good). No read priced a whole hold at the one harbour it is bound for.

## What changed
1. **The read, `world.fleet_hold(fleet)`** (0560; STABLE; her own fleet). A row a good aboard: `units`, `paid_each` and `paid` (`public.fleet_cargo_basis`, the cost `cmd.do_sell` counts), `sell_at` and `by` (where it is sold), `sale_each` and `sale` (`world.quote` there for all her units, at the harbour's price now), `tax` (`public.profit_tax`), `profit` (sale less paid less tax). A key not known is absent.
2. **Where a good is sold**, in this order: her queued SELL of it (the harbour of the last SAIL before it); her fixed job's sell harbour, for the job's good; her destination; the harbour she lies in.
3. **Her sheet on HQ** (`src/features/city/corp/HoldBills.tsx`, on the worker sheet and, for a laden idle fleet, on Assign, which is the sheet an idle fleet's press opens):
   - "At Lisbon", or "At sea Lisbon → Ceuta arrives in 7m" (world.fleets and world.workers, as before; the bar's own arrival instant);
   - "Cargo", then one bill a good aboard (`RunBill`): the whole name and units; Bought (each, total); Sell (harbour, each, total); Tax when there is one; Profit.
   - Goods that cost nothing say "Not bought". Goods of unknown cost say no Bought line and no profit. A harbour that does not trade a good says no Sell line. No dash, no zero.
4. Under way the old bill of her run (good, harbours, units aboard, paid each, no sale) is gone: the cargo's bills say all of it and the sale. In port her next run's quote stands as before. Her job is the sheet's action line, as before.

## Decided by default (the owner may reverse)
- **The sale is the harbour's price now, for all her units, by the function a sale is paid by.** It is not a forecast: the price moves before she arrives. The day's allowance and the city's purse can cut a real sale short; the read judges neither.
- **Profit is sale less paid less the profit tax.** The trip's wages and dock fee are not in it: they belong to the trip, not to one good ("A run" and "Per hour" on the same sheet say what her runs leave).
- **A good a job brings home (end store) is quoted where she is bound**, as any other good: the sheet says what it is worth there.
- **How often:** once when the sheet opens, and again only when her hold, her place or her queue changes. Never on the beat. A kept answer is good for a minute.

## Measured
- Local chain (PGlite, the cached world at 0554): 0560 applies in about 180 ms; its probe: "1 ship(s), goods baltic-amber black-coral burma-rubies; Lisbon here, the job's harbour, a queued SELL's harbour, her destination; the sale itself agrees to the coin".
- Proof 263: 7 of 7 markers (FH_NONE, FH_HERE, FH_SALE, FH_PLAN, FH_JOB, FH_SHUT, FH_DOOR). FH_SALE: `cmd.do_sell` paid the row's sale, cost and profit to the coin.
- Prod, read only, 2026-12-07 (gate green: beat 132 ms mean, 1,014 MB, no session waiting on the disk): head 20260818000555; the hunk's old text once in the register's live body; nothing of 0560 there; every function and table it calls is there; the probe's name is free; 252 harbours 150 miles or more from Lisbon with a stored course; three goods all three probe harbours trade.
- Served build (vite preview, port 4233), `tests/hq.fleetSheet.spec.ts` at 390 and 1280: green. The hold is read once for a sheet that stands (counted over 8 s of beats).

## Load
Nothing is written. One call when a fleet's sheet opens: her fleet, ships, queue, job and voyage by their keys, and one `world.quote` a good aboard (10-unit steps: 90 steps for 900 units). No cron job, no beat step, no table.

## Files
- `supabase/migrations/20260818000560_a_fleet_says_what_her_hold_sells_for.sql`, `scripts/db/proofs/263_a_fleet_says_what_her_hold_sells_for.sql`
- `scripts/ops/harness/fleet-sheet/before-0560.sql`, `after-check-0560.sql`, `rollback-0560.md`
- `src/features/city/corp/HoldBills.tsx` (new), `RunBill.tsx`, `billOf.ts`, `AssignSheet.tsx`, `workerRows.ts`; `src/live/useFleetHold.ts` (new); `src/lib/rpc/{catalog,index,types}.ts`; `src/lib/i18n/dict/corp.ts`
- `tests/hq.fleetSheet.spec.ts` (new), `tests/hq.runBill.spec.ts`, `tests/corpWorld.fixture.ts`, `tests/rpc.surface.spec.ts`
