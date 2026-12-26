# Tomorrow's news and Saturday's rumour (migration 0599; worthy plan 2026-12-27, slices 3 and 5)

**State: built, not deployed. The world events are lit on production, so the events half changes live play at the deploy. The rumour
is dark behind a new switch, `week_rumour_enabled`.**

## What a player gets

- **One line on HQ's week paper** (two rows on a phone), named about 20 hours ahead:
  `Famine in Seville · Tomorrow 12:00 · 6h` / `Food, Grain it does not sell: ×1.25`.
  While it runs: `Famine in Seville · 4h 12m left` / `Food, Grain it does not sell: ×1.25`. A festival pays ×1.15.
- The same event as Trade's one status line when the city is within two hours' sail, and a ring on the Map (dashed while it is only
  named, whole while it is on).
- Only cities she can reach: the server draws harbours in squares open to the world, and serves her the events in squares open to the
  world or to her company.
- Two a day, at 12:00 and 21:00 Korean time. The 12:00 one is named at 16:00 the day before, the 21:00 one at 01:00 the same day. So an
  evening player reads "Tomorrow 12:00" and a lunch-time player reads "Today 21:00".
- From Saturday 12:00 Korean time (lit): `Rumour: Plum may be dear in Portsmouth next week`. On Monday: `Rumour held: Plum +41% in
  Portsmouth` or `Rumour failed: Plum +6% in Portsmouth`, for 48 hours.
- No line says where to buy or what is best (owner row 411).

## What the plan said, and what the chain's world said

The plan (docs/design/worthy-2026-12-27.md) was written without running a world. Each claim was played on the chain's world (PGlite, head
0595, the switches lit as production's: squares, weekly list, week's fall, world events, closed economy).

| The plan | Found | Done |
|---|---|---|
| "Tomorrow 21:00" with a 20-hour lead | A 21:00 start with a 20-hour lead is named at 01:00 the **same** day. | The line prints the real day on her own clock: "Today 21:00", "Tomorrow 12:00". |
| "Buy grain and store it in Seville" | **A printer.** 0469 drew a famine only where the city SELLS three foods, and paid ×2 for every food. Measured at Seville: 72 sardines bought at the quay for 7,110 sold straight back in the famine for 13,128. No ship moved. | The event pays only for goods the city does **not** sell itself (`public.event_want`). Proof 293: 40 almonds bought at the famine's own quay for 3,978 sell back for 3,811. |
| "Sell from Storage in one press from anywhere" | True. Every harbour keeps Storage (0070: 300, 450 or 750 tons in the 91 open harbours), `cmd.do_store` asks only a docked fleet, `cmd.sell_stored` asks no fleet. | Kept. Proof 293: 60 anchovies stored before the famine, sold with her fleet in another harbour for 5,192 against 4,153 plain. |
| The event's price reaches a sale under the weekly list and the week's fall | True (measured at ×2, before the review: 72 cabbage at Seville plain 1,350, famine 2,700 at half share 1; 1,222 and 2,444 at half share 0.2). Past the want's cap the rest is paid plain. | Nothing to change. |
| "The 870 houses also sell into a famine ... That is the point" | A house's one sale of 72 took 72 of the 134 units Seville wanted of that food, at double, out of the city's purse. With 845 houses a company finds the want eaten. | A house is paid the plain price and fills none of the want (`public.event_seller`, knob `world_event_houses` false). |
| "The line must show what is left" | A figure for the whole kind sums a hundred goods (some a culture refuses) and hardly moves. | No figure on the lines. A good's own market row says it is wanted, as before. |
| "It draws from all 254 harbours" | True: 163 of the 254 lie in shut squares. | The draw takes the 91 in open squares. Ten simulated days: 21 events at 19 harbours, all open. |
| Blockade "off at first" | | Not named any more (knob `world_event_kinds`). |

## The coin, and what an event is worth

An event mints nothing. A sale at the event's price is `public.city_pays`: the city's purse down, her purse up, the same figure (proof
293: her purse +4,503, the city's −4,503; the city's tax on her profit never left it).

**The review (2026-12-27) found the first build paid five to seven plain trips**, and the cap refilled every two hours. Decided: an
event is worth two to three plain trips. Three changes:

- A famine pays ×1.25 (it was ×2) and a festival ×1.15 (it was ×1.75). Only the events read these two magnitudes; a blockade's is a
  toll's and is not moved.
- A good's want is **one cap for the whole event**: a tenth of the row's depth, never under 80 units (a starting ship's hold of one good
  fits whole). What was sold in an earlier want-period still counts.
- A festival at ×1.2 measured 2.9 to 3.4 plain trips, so it is ×1.15.

Measured on the chain's world, Antwerp to Middelburg, a festival. The company buys the four goods of the kind Antwerp sells and
Middelburg does not, in lots of 24, best lot first, until her coin is spent or no lot pays. No hold, day's allowance or Storage limit
is counted: everything her coin buys is taken to be at Middelburg while the festival runs, carried in or stored up before. So this is
the most an event is worth to that coin.

| her coin | a plain trip | the festival, before the review (×1.75) | the festival now (×1.15, one cap) | now, in plain trips |
|---|---|---|---|---|
| 40,000 | +3,764 | +35,724 | +9,166 | 2.4 |
| 300,000 | +24,284 | +266,800 | +67,736 | 2.8 |
| 2,000,000 | +34,312 (the market takes 681,317 of it) | +494,822 | +90,552 | 2.6 |

A famine from Amsterdam (the nearest harbour that sells two foods Middelburg does not: smoked eel and spelt): the plain trip pays
+452 at any coin (food hardly pays plain), the famine at ×1.25 pays +3,819 at any coin (it was +27,515 at ×2). In coin that is one
plain trip of a starting company; against its own plain food trip it is eight, because that trip pays almost nothing.

A company with 2,000,000 gains 90,552 from a festival she prepared for with everything she has: she cannot live on events (the review's worry was squares of 1.5 M and 4 M falling in days).

**A short purse.** A city whose purse covers the plain sale but not the sale at the event's price pays the units it can bear at the
event's price and the rest plain, in the one press (proof 293: 60 bacalhau, plain 5,189, at the famine's price 6,486, a purse of 5,837
pays 5,622: 20 units at the famine's price). It paid the plain 5,189 for all 60, while half the lot sold first was paid in full.

**Planned.** The Send tray's Planned figure counts an event only if she arrives while it runs: the tray sends her arrival at each stop
(whole minutes from now, from the legs it already has) and `world.sale_totals` prices that instant (proof 293: 40 units planned at
1,686 landed now, 1,349 landed an hour after the famine ends; a festival two hours off: 1,195 now, 1,433 three hours on). A ship
job's pay carries an event only when it runs from now to the end of the offer.

**The merchant houses.** A house is paid the plain price and now also plans with it: `public.npc_leg_lines` sets the same flag for the
leg it prices (the review found 43 of 125 plans changed by a price the house was never paid). Proof 293: a leg from Safi into a
famine is planned as if no event stood (0 of profit kept, against 7,432 with the event's price). The flag costs 0.03 ms a leg.

## The rumour, and how sure it is

The rumour is the hidden market's own figure on Saturday (the expression the next list is taken from) against the standing list. It
names **one strong pair** (25 to 60 % above its list) and **one weak pair** (10 to 25 %), in an order and in words that say neither which
is which nor how much. Both are true readings. A weak one needs a small move to fail. On Monday each is judged against the two lists:
held when the list rose 10 % or more.

Measured on the chain's world, with only the market's own drift and restock moving prices (no ship trades: the world has no clock),
545 recorded pairs in open squares, a list turned on Monday, drifted to Saturday 12:00, then to the next Monday:

- Saturday's gap to the list: median 0.0 %, 90th percentile 4.7 %, 99th 10.6 %. Drift alone makes no strong pair and 9 weak ones.
- From Saturday to Monday a hidden price moves a median 0.6 %, 90th percentile 8.9 %.
- Of the 9 weak pairs, **none** still stood 10 % above the list on Monday. 0.7 % of all pairs did.

So the two cases the brief feared are both real, at different ends. A gap made by drift alone is noise by Monday (the drift forgets in
about ten slots). A gap made by trade (stock bought down) lasts as long as the trade does: restock mends 15 % of it a game day, so a
single buy-out is gone in 36 hours and a steady flow of houses is not. The chain's world cannot say which production has more of.

Decided by default: the switch is founded **false** and stays dark. `scripts/ops/harness/news-ahead/rumour-hold.sql` replays the rule
over every whole week of the hourly price record up to last week and answers the hold rate of strong and weak pairs. Production holds
no whole week of live hourly prices yet (and since the weekly list was lit a recorded price is the list, flat all week), so it cannot
be answered today: the read takes its end from the clock, to be run later. Wanted: strong about 0.6 to 0.8, weak under it. The knobs to move it: `week_rumour_hours` (tell it later for
surer, earlier for less sure), `week_rumour_strong_pct`, `week_news_cap_pct`. After lighting, `after.sql` lists HELD against FAILED week
by week.

## Knobs

| knob | before | after |
|---|---|---|
| `world_event_lead_seconds` | 3600 | 72000 |
| `world_event_slot_seconds` | 3600 | deleted (no reader) |
| `world_event_chance` | 0.5 | deleted (no reader) |
| `world_event_want_cap_pct` | 0.25 (a want-period) | 0.1 (the whole event) |
| `world_event_want_min_units` | | 80 |
| `buff_kinds` FAMINE magnitude | 100 | 25 |
| `buff_kinds` FESTIVAL magnitude | 75 | 15 |
| `world_event_hours` | | [12, 21] (Korean time) |
| `world_event_kinds` | | ["FAMINE", "FESTIVAL"] |
| `world_event_houses` | | false |
| `week_rumour_enabled` | | false (the switch) |
| `week_rumour_hours` | | 36 (Saturday 12:00 Korean time) |
| `week_rumour_strong_pct` | | 25 |
| `week_rumour_result_hours` | | 48 |

Unchanged: `world_events_enabled`, `world_event_max` 3, `world_event_keep_hours` 24.

## The week paper on a phone

The paper keeps the room of three rows from its first frame. At most one event (two rows: the one that is on, else the next named) and
one rumour. The week's two news lines fill what is left: both with nothing above them (as before), one beside an event or a rumour,
none beside both. A line that gives way on HQ still stands on Trade at its own city.

## Load

No cron job, nothing on the arrivals beat, no table.

- Writes: two events a day instead of up to twelve (each one `active_buffs` row, one `world_news` row, at most about 130 want markers).
  The rumour, lit: one scan of the recorded pairs in open squares a week (the weekly turn already does the same scan), two news rows on
  Saturday and two on Monday.
- `public.tick_world_events` rides the ten-minute buff-calendar job and the reads that wind it, as before. Its usual path is now a series
  of at most four candidate starts with one probe of `active_buffs` each (it was one md5 and one probe).
- `public.week_rumour`: one look at one row of `price_weeks` a drift run.
- Production reads from clients. Before: `world.world_events` was asked by nobody (the part was hidden). After: once when the game opens,
  every 5 minutes while HQ, Trade or the Map is open (the hook's 60 seconds became 300), and once at each start or end it served.
  `world.week_news`: as before, and once more just after Saturday 12:00. `world.sale_totals`: as before (one more key in what is asked).

## Not done, and risks

- **Nothing was read on production.** The md5 guards refuse the file if a replaced body there is not the one it was written over.
  `before.sql` reads that first.
- **Events already named at the deploy stay** and run out under the new want rule and the new price (within seven hours). The first new one is named at the
  next 01:00 or 16:00 Korean time.
- **A famine against its own plain trip** is many trips, because food hardly pays plain (above). In coin it is small.
- **The arrival Send sends** is the sum of the legs' sailing times: time in port at a stop is not in it.
- **0263's rule for the drawn wants** (a short purse drops the want for the whole lot) is as it was; only a world event's price is paid in part.
- **The wording carries the rule**: "it does not sell" is five words on a phone row. Without them the line would promise the event's price on the few
  foods the city sells itself.
- **The Map's ring has no words.** HQ's line names the city; a press on the city opens its tray as before.
- **The rumour can be made.** A company that buys a pair's stock down on Saturday morning raises its hidden price and may see it named.
  It gains nothing by that alone. The weekly list itself is taken from the hidden market at the turn (0572), so the same hand could move
  Monday's list: that is 0572's, not changed here.
- **Other screens' worlds.** Specs that light `world_events_enabled` now get an event named at boot and a line on HQ.
- `price_weeks` is readable by a signed-in client (as `port_goods` is), so the two figures of a rumour can be read outside the game.

## Rollback

Quick: `world_events_enabled` false (nothing named, served or paid) and `week_rumour_enabled` false. To hide only the screens:
`events: false` in `src/app/launchList.ts`. Full: `scripts/ops/harness/news-ahead/rollback-0599.sql` (a draft: the old bodies, the hunks
reversed, the knobs back; played on the chain's world).

## Files

- `supabase/migrations/20260818000599_the_news_comes_a_day_ahead.sql`, proof 293; proofs 172, 190 and 276 follow the new rules.
- `scripts/ops/harness/news-ahead/`: `before.sql`, `after.sql`, `rumour-hold.sql` (production reads, one statement each);
  `rollback-0599.sql`; `run.mjs`, `facts.sql`, `measure1.sql`, `measure2.sql`, `measure3.sql` (local only; `measure3.sql` is the table above).
- Client: `src/features/city/route/WeekPaperLines.tsx`, `src/live/worldEventWords.ts`, `src/live/WeekNewsLine.tsx`,
  `src/live/useWeek.ts`, `src/app/launchList.ts` (`events: true`), `src/app/SendBody.tsx` (the arrival with each planned sale);
  `tests/news.ahead.spec.ts`.
