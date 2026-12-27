# 2026-12-28: A wreck is dived (migration 0613, proof 307; dark behind `wreck_dive_enabled`)

The play-test of 2026-12-27 (`playtest2-shots/steplog.txt`): "Both at sea, 3 to 5 minutes with nothing to decide" and "Both ships
out for 15 minutes, nothing to press". A storm (0597) is answered before she sails. Nothing at sea rewarded being there.

## What she gets

- **Sighted.** On some trips her fleet's row at sea (Fleets, and HQ's route row: where Storm ahead stands) shows a strip:
  `Wreck · until 4:10`, `Pile empty`, then `Dive 85%: +2 Felt Hats · 15%: 5% damage`, and two presses, **Dive** and **Take it**.
- **Dive.** Each press answers at once. Up: the goods join the pile (`Pile 2 Felt Hats`) and the row prints the next dive
  (`Dive 75%: +2 Felt Hats · 25%: lose pile, 5% damage`). Failed: `Lost 4 Felt Hats`, `5% damage`, and the wreck is over.
- **Take it**, at any time: `On board: 4 Felt Hats`. The goods are in her hold.
- **The arrival card** says it in one line (`Wreck · On board: 4 Felt Hats`, or `Wreck · Lost 4 Felt Hats · 5% damage`), and History
  has the same line (`Gaivota: Wreck · On board: 4 Felt Hats`).
- **Nobody there loses nothing.** A wreck nobody presses passes at her arrival: no line, no event, nothing moved. A pile found and
  not taken is put aboard at her arrival, before her sale runs.
- The strip is four rows whatever its state, and a wreck taken or lost stays on her row, its presses unlit, until she lands: a
  press changes the words and never the place of a press. No word says which press is wise.

## The rule

| | |
|---|---|
| Who | A company past her first sales (`public.storm_ready`: 0597's own rule, `sea_choices_after_sales` 6). A merchant never. |
| Which trip | A leg from a harbour to another harbour of `wreck_trip_min_s` (180) real seconds or more, with **no storm met on it** (the storm is judged first, on the same departure), that does not follow a leg turned back at the quay. |
| How often | The trip's draw under `wreck_chance` (0.25): one such trip in four. At most `wreck_day_max` (8) a company a UTC day. |
| When shown | From `wreck_appear_at` (0.10) of the trip, until her arrival. |
| The goods | The good she carries most of (at cost). So it sells where her cargo sells, and its worth is in her own figures. |
| A dive brings | `greatest(1, round(g x base))` units; `base = wreck_stake_pct (0.01) x cargo at cost (to wreck_stake_max 5,000 coins) / a unit's cost`. Whole units, at least one. |
| Too small | A cargo whose base is under `wreck_unit_min` (0.5 of a unit: under about 50 units' worth) sights nothing. An empty hold sights nothing. |
| Room | What does not fit in her free hold beside the pile is not offered. No room for the first dive: nothing is sighted. |
| The dives (`wreck_steps`) | 1: 85%, weight 1 · 2: 75%, 1 · 3: 65%, 1.5 · 4: 55%, 2 · 5: 45%, 3. After the fifth there is nothing deeper. |
| A failure | Loses the pile; takes `wreck_hull_pct` (0.05) of her flagship's best hull; ends the wreck. |
| Never disabled | A dive is refused (`Too damaged`) when a failure would take her flagship under `wreck_hull_floor` (0.5) of her best. Ten failures in a row take a new hull to the floor and no further (proof 307). `public.fleet_unfit` asks for a hull above 0. |
| Never touched | Her bought cargo, her coin, her other ships, her trip's time. |
| Cost basis | 0. The pile blends into her line of that good (`public.fleet_load`, `public.blend_basis`). |
| Kept | `public.wrecks`, one row a sighted wreck. A closed wreck is deleted at her next departure once it is `wreck_keep_days` (3) old. |

**The odds shown are the odds drawn.** `public.wreck_next` is the one reading of the next dive (number, chance, units, what a failure
takes). The read (`world.wrecks`) serves it and the door (`cmd.wreck_dive`) draws by it.

**The draw is made at the press**, by `random()`, under the wreck's row lock. Nothing of it exists before the press, so a read, a
reload or a second tab cannot learn it or replay it. The press names the dive it means (`p_n`): a second press of the same dive,
or the same press from another tab, draws nothing and answers what stands (`again: true`). The client also sends one press at a
time. Proof 307: the same wreck dived 200 times from the same state at 0.5 came up 99 times; the same dive pressed twice drew once.

**No standing answer, no Repeat, no job.** The two doors are pressed by no function (the migration asserts it), no cron job names
them, and the client keeps no setting for them. A fleet on Repeat sights wrecks like any other; nobody there, they pass.

## The money stays honest

The pile goes aboard at a unit cost of 0 and blends into the line she bought. So **what her cargo cost is unmoved** (probe: 100
units at 500, 10 found: 110 aboard, cargo at cost still 50,000). Every figure downstream is then the arithmetic it always was:

- the sale's `cost` is what she paid, its `profit` is the sale less that (so the find is profit, taxed as profit);
- `trip_net` = profit − tax − wages − dock fee − sea (proof 307 reads the SOLD event);
- the arrival card's Profit, the week's Earned and the race are sums of `trip_net`: the browser spec holds Earned to the card's
  Profit on a trip with a wreck;
- Send's Planned is the plan's own figure and is not moved. Earned is over it by the find, and the card's wreck line says why;
- a storm's stake (cargo at cost) is not raised by found goods.

No coin is minted: the goods are sold to a city at its price, out of its purse, like any cargo. (The goods themselves are new in
the world: about 1.5% of a cargo on one trip in four.)

## The arithmetic (`node scripts/ops/harness/wreck-dive/sim.mjs`)

In units of `base` (no rounding):

| stop after | pile if it holds | chance it holds | average pile | the next dive risks / for / at | change in the average |
|---|---|---|---|---|---|
| 1 | 1.0 | 0.850 | 0.850 | 1.0 / 1 / 0.75 | +0.500 |
| 2 | 2.0 | 0.637 | 1.275 | 2.0 / 1.5 / 0.65 | +0.275 |
| 3 | 3.5 | 0.414 | 1.450 | 3.5 / 2 / 0.55 | −0.475 |
| 4 | 5.5 | 0.228 | 1.253 | 5.5 / 3 / 0.45 | −1.675 |
| 5 | 8.5 | 0.103 | 0.872 | nothing deeper | |

Stopping at two keeps a pile 64 times in 100; going to three is worth a seventh more on average and keeps it 41 times in 100;
four is a little worse on average than two and pays 5.5 when it holds. So stopping early and going on are both reasonable, and
five is for the story. 200,000 random wrecks a policy agree with the table to the third figure.

With whole units (a one-good cargo of Q units; average pile as a share of the cargo):

| Q | base | dives bring | stop 1 | stop 2 | stop 3 | stop 4 | stop 5 |
|---|---|---|---|---|---|---|---|
| 40 | 0.4 | no wreck (under `wreck_unit_min`) | | | | | |
| 50 | 0.5 | 1, 1, 1, 1, 2 | 1.70% | 2.55% | 2.49% | 1.82% | 1.23% |
| 60 | 0.6 | 1, 1, 1, 1, 2 | 1.42% | 2.13% | 2.07% | 1.52% | 1.03% |
| 80 | 0.8 | 1, 1, 1, 2, 2 | 1.06% | 1.59% | 1.55% | 1.42% | 0.90% |
| 100 | 1.0 | 1, 1, 2, 2, 3 | 0.85% | 1.27% | 1.66% | 1.37% | 0.92% |
| 150 | 1.5 | 2, 2, 2, 3, 5 | 1.13% | 1.70% | 1.66% | 1.37% | 0.96% |
| 195 | 1.9 | 2, 2, 3, 4, 6 | 0.87% | 1.31% | 1.49% | 1.29% | 0.89% |
| 400 | 4.0 | 4, 4, 6, 8, 12 | 0.85% | 1.27% | 1.45% | 1.25% | 0.87% |

Against a trip. 0597 measured a trip's profit at 8.7% of its cargo's cost (quartiles 2.7 / 7.1 / 10.4%; one Barca, a world with no
other trader). A found unit sells with the cargo, so it is worth 1.087 of a unit's cost before tax:

| Q | a wreck, as a share of that trip's profit (stop 1 / 2 / 3 / 4) | over all trips, at one in four |
|---|---|---|
| 50 | 21 / 32 / 31 / 23% | +8.0% at most |
| 60 | 18 / 27 / 26 / 19% | +6.6% |
| 100 | 11 / 16 / 21 / 17% | +5.2% |
| 195 | 11 / 16 / 19 / 16% | +4.6% |
| 400 | 11 / 16 / 18 / 16% | +4.5% |

So 16 to 21% of an ordinary trip's profit at the best stopping point for a cargo of 100 units or more: inside the brief's 10 to
25%. A cargo of 50 to 80 units is over it (up to 32%), because a dive cannot bring up less than one unit; under 50 units' worth
nothing is sighted. `wreck_unit_min` is the knob (1.0 would hold every cargo to 21% and shut out cargoes under 100 units).

**It cannot out-earn trading.** A wreck's average is a sixth of the profit of the trip it is on. A loaded hop sailed only for
wrecks earns 0.36% of the cargo a hop on average against 8.7% for trading the same hop (24 times less), and pays the same wages,
stores and dock fee. No trip under 3 minutes sights one. And a company sights at most 8 a day: at the best stop that is 12.6% of
one cargo's cost a day (1.4 trips' profit), however many trips she sails.

**The hull.** A Barca's best hull is about 400 points; 5% is 20 points, about 40 coins to mend (`repair_rate_per_point` 10 x
`running_cost_level` 0.2). Against a pile it is small: the pile is the stake, the hull is what stops a player diving for ever on a
hurt ship (ten failures from new and the row says `Too damaged` until she repairs).

## What differs from the brief, and why

1. **The old wreck is not reused.** 0486's row is one answer settled at her arrival by a draw seeded with the voyage. This needs
   many presses, each drawn at the press. `public.wrecks` is a new small table. One wreck in the world is held by the switch
   itself: `public.wreck_dive_on()` is false while `sea_choices_storm_only` is false. Strange sails stay off; nothing of 0486,
   0554 or 0597 is hunked.
2. **The goods are her own cargo's good**, not a good of the wreck's own. It sells wherever she meant to sell, her plan's "sell
   all" takes it with the rest, and no leftover of a good her next harbour does not trade is left in her hold.
3. **Scaled to her cargo at cost** (as the storm's stake is), so **a fleet sailing empty sights nothing**, and a small cargo of dear
   goods (under 50 units' worth) sights nothing.
4. **A full hold sights nothing.** The brief's rule (what does not fit is not offered) is kept to the letter, and it bites: the
   play-test pressed Max on most trips ("Max 195: the hold is full"), and such a trip has no room (the log also has trips at 29 / 196, 70 / 180 and 121 / 196, which have). This is the main thing to watch after the light (below). It was not
   softened here because the brief names the rule; the ways to soften it are the owner's: let the pile go into Storage at the
   harbour she makes, or say on Send how much room a wreck wants.
5. **A failure ends the wreck.** The brief did not say whether she may dive again after one; she may not.
6. **A dive is refused on a hurt flagship** rather than made free: with her hull at the floor a failure would cost only the pile.
7. **The flagship alone is hurt**, not every ship: the amount is the same whatever the fleet's size, and fitness to sail is the
   flagship's.
8. **The line is written at her arrival**, also when she took the pile earlier: the arrival card reads the events of the arrival,
   and one event tells one wreck. A wreck that passed undived writes no event (a fleet nobody watches would fill History).
9. **The frequency is flat** (one trip in four from 3 minutes), not by trip length as the storm's is: the day's limit and the
   shortest trip do what the length did for storms, and a wreck must be long enough to dive.
10. **The wreck is served from her departure** with the instant it is shown from, so her screen asks nothing more to show it. A
    player reading the wire could know 18 seconds early that a wreck is coming; the door refuses a dive before then.
11. **The strip grows her row when it appears**, as Storm ahead does. From then on nothing moves: four rows in every state, held
    until she lands (the browser spec compares the strip's and both presses' boxes before and after a dive, Take it and a
    failure).

## Load

No cron job, no beat step, no scan. Dark: a company's departure makes one index probe and two knob reads; her arrival one
primary-key probe. Lit: a departure also reads her last voyage, her day's count, her cargo and hold on one trip in four of those
long enough, and writes one row; a press is one row update (a take: her ships' cargo too); 19 ms a press on the local world, the proof's own resets included; her
arrival writes at most one event. At 6 companies and about 100 trips each a week: some 150 rows a week in all.
The client asks `world.wrecks()` when one of her fleets acts, after a press, and once a minute while a trip of hers is under way
(dark: once a minute at most, two knob reads).

## Proofs and checks

- **The migration's own probe** (rolled back, its own two companies): dark and in her first sales nothing is sighted; the read's
  next dive is the door's; a dive brings up what was printed; the same press draws once; Take it puts 10 units aboard and her
  cargo's cost is unmoved; a failed dive loses the pile and the printed hull alone; a pile not taken is hers at her arrival; an
  unanswered wreck passes untold; a hurt flagship, a full hold, the day's limit and a storm on the trip sight nothing; a stranger
  is refused. `node scripts/ops/harness/live-like.mjs 0613`: applied in 571 ms over the untidy world.
- **Proof 307** (nine markers): each dive 500 times through the door against the chance printed: 414 / 387 / 316 / 289 / 217 came
  up, against 425 / 375 / 325 / 275 / 225 at the table's 0.85 / 0.75 / 0.65 / 0.55 / 0.45 (it fails outside 0.075); what a dive brought and what a failure took are the figures
  printed; one draw a press; the room cut (5, then 2, then not offered); ten failures to the floor and no further; the sale's
  cost and trip figure; nobody there; a leg turned back; one wreck system, no caller of the doors, no cron job, the day's limit.
- **`tests/wreck.dive.spec.ts`**: the row's words (pure), and at 390 x 844 and 1440 x 900 on a served build: sighted, dived, taken
  (390) or failed (1440), the arrival card's line, Earned equal to the card's Profit, and (390) passed at arrival. Presses 44 px
  or more, no word cut, no overflow, the strip's and the presses' boxes unmoved by a press.

## Not checked

- **Nothing was read on production.** `before-0613.sql` has not been run: whether the three hunks' anchors occur once in
  production's bodies is known only from the chain.
- The share of real trips that have room, a cargo of 50 units' worth or more and 3 minutes: not measured (it needs production's
  trips).
- The profit figure (8.7% of a cargo's cost) is 0597's, from one Barca in a world with no other trader.
- Two real tabs were not driven in a browser; the double press is proven at the door (the migration's probe and proof 307).
- A fleet of several ships, and a wreck on a fleet held in a fight, were not played.
- Korean: no entry written (the language is parked).

## Prod

Before the push: `scripts/ops/harness/wreck-dive/before-0613.sql` (head 0612, applied false, the three anchors 1 each).
After it: `after-0613.sql` (ten functions, three entry points, the switch false, the knobs, no row).
To light it (the owner's): `update public.world_config set value = 'true'::jsonb where key = 'wreck_dive_enabled';` then
`after-0613.sql` at once, at +30 minutes and the next day.
Rollback: `rollback-0613.md` (quick: the switch off; a pile already found is still put aboard at her arrival).

## Risks

- **Too rare to matter** (point 4 above): read `last_day` in `after-0613.sql` a day after the light. If few wrecks are sighted,
  the room rule is the first thing to change, then `wreck_chance`.
- **Small cargoes of dear goods get a rich wreck** (up to 32% of the trip's profit at 50 units): `wreck_unit_min`.
- **The pile lowers what a unit "cost" in her Cargo figures** (100 at 500 and 10 found read 110 at 454.5). The total is right; the
  unit figure is an average, as it is after any second buy.
- **A bot can press Dive.** Nothing here stops a script; the day's limit bounds what it earns (1.4 trips' profit a day).
