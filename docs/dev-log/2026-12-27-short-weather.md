# 2026-12-27: Short weather (migration 0602)

The lead, from CI: the day's random hazard can turn a 45 second trip into a wait of 7.5 to 30 real minutes, the added days are
rolled again, so there is no greatest delay; she has no say in it and no screen tells her beforehand. "Since 0597 a storm is a real
choice; blind delay adds nothing."

## From the code

- `voyage.day_delay_hours` (0125) is the one table: a STORM day +36 sim-hours, a CALM +24 to +96, a FAIR WIND gives back at most
  what was lost. `voyage.day_delay_for` (0154) is what a day costs one voyage. `voyage.settle`'s three weather arms and
  `voyage.arrival_at` read it and nothing else; `voyage.recompute_eta` sums the recorded days; `voyage.total_days` is
  `ceil((sim-hours + delay) / 24)` and every day is rolled.
- A sim-hour is 18.75 real seconds (`time_compression` 192), so a storm day is 11 minutes 15 seconds and a calm 7.5 to 30 minutes,
  whatever the trip's length.
- A day rolls an event with the sea's `hazard_base` (0.008 in most European seas, 0.018 on the North Atlantic coast) times the leg's
  factor. On the North Atlantic coast 1.3% of one-day trips were delayed (below): about two events in three there are a storm or a calm.

## Measured: before and after

`scripts/ops/harness/short-weather/measure.mjs`: one company's Barca from Lisbon, 3,000 departures a length, the game's own predicted
arrival (`voyage.arrival_at`, which rolls every day as the settle will) read for the SAME voyage under the old rule and under the cap.

| Trip (real) | To | Delayed trips | Before: added, median / 9 in 10 / worst | After: added, most |
|---|---|---|---|---|
| 1 min (76 s) | Setubal | 1.3% | 11 min 15 s / 23 min / 29 min | 19 s |
| 5 min (263 s) | Porto | 0.9% | 11 min 15 s / 28 min / 29 min | 66 s |
| 15 min (885 s) | Oran | 1.4% | 11 min 15 s / 20 min / 29 min | 3 min 41 s |
| 60 min (3,568 s) | Tallinn | 3.5% | 11 min 15 s / 25 min / 30 min | 14 min 52 s |

The same trips are delayed (the dice are not touched); what a delay may cost is a quarter of the trip. Averaged over all trips the
weather added 10.7, 8.1, 11.7 and 29.7 seconds a trip before, and 0.2, 0.6, 3.1 and 25.5 after.

## What was decided

- **One place.** `voyage.delay_capped(voyage, hours, prior)`: a day's weather adds only the room left under
  `hazard_delay_max_share` (0.25) of the trip's own planned length (`voyage.sim_hours`), given what she has already lost. Both
  returns of `voyage.day_delay_for` go through it, so the settle, the predicted arrival, the eta and the day count follow with no
  line of theirs changed.
- **No added rolls.** A trip under 19.2 sim-hours (6 real minutes) can no longer grow a second sea-day. A longer trip grows by a
  quarter of its days at most.
- **A fair wind keeps its meaning** (it gives back at most what was lost; a gain is not cut). The storm day's other harm (hull, and
  crew and cargo where 0511 is lit) is as it was: only the hours are held.
- **Merchants, crown and pirate ships keep the old rule.** Their trips feed the prices and the load. Capping them would bring every
  delayed merchant in sooner (about 1% more arrivals) and move stock and prices for a wait no player sees. So nothing of theirs
  moves, and no load is added. The price is one players probe on a company's day that adds hours.
- **The knob:** `hazard_delay_max_share` 0.25; null, or 1000 and over, is the old rule for everyone.

## What else reads a delay

| Reader | Moves? |
|---|---|
| Stores (food and water by the sea-day), wages (owed by the sea-day) | Only down, for a company: a capped trip has no more sea-days than `ceil(1.25 x its own)` |
| The day's own rolls: pirates, navy, shoal, ship wear | Only fewer, for a company: fewer added days |
| 0600's Planned (a leg's wages by its own sea-days) | More often exact: a short leg no longer grows a day |
| `voyage.progress_nm`, `voyage.day_ends_at`, `world.board_trips` | Read the recorded delay: unmoved |
| A battle's hold (`voyage.hold`) | Not weather: not cut. It counts as delay already accrued, so weather then adds less |
| A crew short of hands (0511 `slow`) | Not weather: not cut |
| Merchants' trips, and the prices they feed | Unmoved |

## A voyage under way at the push

The days already settled keep the hours they recorded; nothing recorded is rewritten, so no eta moves at the push. A day settled
after it adds only what the cap leaves, which is nothing where the recorded delay is already over it. Proof 296 settles a first day
under the old rule (over the cap), turns the knob, and settles the rest: the recorded day is byte for byte as it was, the eta does
not move, she lands. The live-like run does the same across the migration itself.

## The self-assert on a world like production

0599 failed its own test on production because it held only on a tidy world, and then refused itself for time.
`scripts/ops/harness/live-like.mjs 0602` (the one such script now: news-ahead's, planned-net's and this slice's folded into it)
applies 0602 over a world with production's switches lit, the lists thrown off, events named, an old standing job, THIN PURSES, a
company under way with a calm already recorded and three seas whose danger has moved: the file's test passes, in about 130 ms
locally (about 3 s at production's pace; its budget is 45 s), and the voyage under way is as it was. The probe sets every figure it
leans on (the knob, `hazard_p_max`, the seas' `hazard_base`, her legs' factor, the skills switch, and the one purse its two foundings
draw on: the review found it refused itself with `E_NO_NEW_GOLD` where the purses were thin) and reads only its own two voyages:
it scans no table whole.

## The specs' wait

`tests/arrivalWait.fixture.ts`: `LANDS_WITHIN_MS` was ten voyage-days (75 minutes) because there was no greatest delay. A trip of up
to one voyage-day now lands within 1.25; the wait is a voyage-day and a half (11 minutes 15 seconds).

## Rollback

`hazard_delay_max_share` to 1000 (the old rule from the next settled day). Full: the two hunks reversed, the function dropped, the
knob deleted. No stored figure depends on it.
