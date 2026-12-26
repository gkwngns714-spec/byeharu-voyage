# 2026-12-27: the week is a race (migration 0594)

**Owner:** "make this game a game". The week's end only repeated a figure the player had already seen.

**What she gets:** under "This week" on HQ, her place among the trading houses and the gap to the house just ahead
("412 of 874" / "3,200 behind Casa X"). "Last week" opens on her final place, how it moved from the week before, and the top three.
A company that has sold nothing reads "Sell a cargo to race 874 houses", not the last place.

**The trap:** the houses' board (0467) counted cash in less cash out over a UTC week; HQ's Earned (0583, 0584) is the sum of her
sales' trip profit over the Korean week. A place ranked by one beside an Earned told by the other is two figures that disagree.

**What was decided:** the board has ONE measure now, for the houses as for her: `public.week_profit` (the sum of a house's sales'
`trip_net`) over `public.week_start`'s week. Asked, not copied.

- A merchant's ledger and events live only `npc_retention_hours`, so a week of them cannot be read at its end. The history job
  (minutes 12, 27, 42, 57; not the beat) already settled the board on each run. `public.houses_week_settle` now adds the profit
  of the sales in the ledger window it has not counted yet, and no longer recounts cash.
- `public.history_mark` got three columns: `houses_through` (counted up to here), `houses_since` (the count unbroken since here)
  and `houses_whole` (the weeks that ended counted whole).
- A run that finds its mark older than a merchant's rows live starts the count again and says so in `houses_since`. A week that
  starts before `houses_since` was not counted whole: `world.houses_week` then serves `since` and no place, and HQ says
  "Ranking starts next week". No two figures that disagree are ever shown.
- A week that ENDED counted whole is stamped in `houses_whole` when the count passes its end. A later restart of the count takes
  this week's place away and leaves last week's result standing.
- Just after a turn, until the job's count has reached the new week (about 12 minutes), no row of the week exists. The read then
  serves `starting`, no place and no board, and HQ says "New week. Places in a few minutes": never "1 of 1".
- `world.houses_week` (same door, same keys): her figure is `week_profit` over this week, counted in the read, so it is the sum of
  the Earned HQ prints. New keys: `since`, `next`, `starting`, and `last` (last week's top three, her final place, the house ahead, `before`).
- Three weeks of `public.houses_week` are kept (was two), about 880 rows a week.

**Load:** fewer writes than before. The settle wrote every house whose cash moved in the window (about 800 rows a run); it now
writes only the houses that sold in it, plus one row a house once a week. No table, no index, no cron job.

**The first week:** the count starts at the first job run after the push, from `npc_retention_hours` before it. Pushed within that
time after a Monday 00:00 Korean time turn, the week is whole at once. Pushed later, the place is first told after the next turn.

**Client:** `src/live/useHousesWeek.ts` (the one ask; Rank's Week board uses it too), `src/features/city/route/WeekRace.tsx`
(the place line and the head of the Last week tray; the podium is Rank's own `Podium`). HQ asks when her Earned moves and once a
minute, never on the beat.

**Proofs:** 288 (the job's count, her figure = Earned, a company with no sale, the restart, the weeks kept, the turn, last week, last week kept through a restart). 170, 176
and 177 were on the cash measure: 170 keeps the switch and who is on the board, 176 keeps the jobs (its live-week part is 288's),
177's Week part now holds the sale's `trip_net`.

**Measured locally (PGlite, 849 houses on the board):** a settle of a window with two sales 3 ms (proof 288's notice); the migration's
own file with its probe under 5 s. Production's figure is the job's receipt (`history_runs`, phase `houses`): the prod check reads it.

**Prod check:** `scripts/ops/harness/week-race/prod-check-0594.sql` (before, after, and after the next history run).

**Rollback:** `houses_board_enabled` false (HQ prints no place). Full: a new migration re-creating 0474's two bodies.
