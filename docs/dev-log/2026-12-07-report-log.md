# 0561: the Report is a voyage log (owner row 405)

2026-12-07. One new read, no switch, nothing written. Not deployed by the builder.

## The owner
"also for report, i don't want statistics, save it for statistics. I want report - like a log, where it went, when it arrived, what bought, what sold in bundle."

## What the Report showed before
HQ's Report (`world.report`, 0286) was statistics: Today / Week / All, the profit total, eight sections (Trade, Crew, Supplies, Repairs, Insurance, Invest, Ships, Other), By place, a bar a day, and a door to the money record.

## What it is now
- **HQ > Report** is the log: one entry a stop, newest first, under its day. The fleet, the harbour ("from Malaga"), the arrival by her own clock and "2 h ago". Bundled under it: Sold (good, units × price each, total, profit), Bought (good, units × price each, total), the stop's other money in one line (Profit tax, Port fee, Wages, Supplies, Repairs, a find or a loss at sea, insurance bought for the leg), and "On the way: Storm, Pirates" when the sea did something. What a fleet did where she started, before her first voyage, is a stop marked Start.
- **Stats > Me > My money** holds the statistics, whole (`src/features/stats/MyMoney.tsx`, the old Report's body moved). The door to the money record is gone from it: the record is the card above it on Me.
- The log is asked once when the Report opens. Older and Newer swap the page in place; nothing moves by itself.

## The read: `world.report_log(p_before, p_limit)`
- A stop is an ARRIVED voyage of one of her fleets. Its rows are the ledger rows that name that voyage (0284's points): never a guess by time or by name.
- Trades are BUY / SELL rows whose event is a BOUGHT / SOLD naming a good, one line a good. Profit, tax and wages are the SOLD event's own figures (TAX and WAGES rows carry no point).
- Sea days are `public.voyage_events` of the voyage that are not CLEAR, CONSORT or LANDFALL.
- 50 stops a page (1 to 100); `next_before` asks the older page. Stops with the same arrival instant (an armada) are never cut apart.

## Decided by default (the owner may reverse)
- Money with no fleet is in no stop: a ransom, a dividend, tuition, a sale from Storage. The server keeps no fleet or voyage on those rows, and the log does not guess. They stay in History and in My money.
- A stop has no total of its own: the owner asked for a log, not sums. The profit of each sale is on its line.
- The same good bought twice at one stop is one line (units and coin added, the price each their quotient).
- An ABORTED voyage is not a stop (0284 never attributes one).
- A new arrival appears the next time the Report opens, not under her eyes.

## Measured
- Prod, before the PR (`scripts/ops/harness/report-log/before-0561.sql`, 2026-12-07, gate green: beat 141 ms): the busiest company, 58 arrivals in the last day, 1 fleet: the first page's 50 stops span 7.9 hours; the read's one ledger range is 282 rows, 187 of them the page's. The hunk's anchor is in the deployed registry once; the three indexes are there.
- Local chain (PGlite): the migration's self-assert and proof 264 (4 markers) pass; the proof runs in 0.1 s.

## Not covered
- A ransom is not placed on a leg (no point on its row). If the owner wants it there, the battle's writer must pass the fleet to `public.credit`'s event: its own slice.
- Korean words: none written (docs/KOREAN_LATER.md).
