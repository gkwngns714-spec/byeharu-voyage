# 2026-12-21: a company opens the next map square for coins (migration 0591; it was numbered 0586, then 0589, before those numbers went live)

The owner, the day before launch ("do all the recommendations", decision 2): after the second ship there is nothing to buy, and a
closed map square says nothing and takes no press. The fix is the remaster plan's slice R3
(`docs/design/remaster-2026-12-11/PLAN.md` lines 54 and 64): each closed square shows its price, and opening it is a moment.
Trading level is hidden at launch, so a square costs coins only.

## What was true before
- `public.map_squares.open` is the WORLD's: the owner's hand, one answer for every company (`public.square_shut(id)`, 0570).
  Production, read only, 2026-12-21: head 0585, `map_squares_on` true, 288 squares, 15 open.
- The Map drew a closed square dark with a lock and "Closed". A press there only dismissed what was open.

## What was built
- **Opening is per company.** `public.company_squares` (one row a square a company opened, with the price paid). The world's squares
  are not moved; hers are added to them, for her alone.
- **One test for a company:** `public.square_shut_for(player, id)` = shut for the world and not opened by her. A merchant, or nobody,
  holds no row, so they get the world's answer. Every place that judged a company by the world's test now asks this one:
  `public.square_refusal` (the door, a trade, a storage sale, an HQ, a change of country, the route tags), `voyage.reach_passage`,
  `public.leg_squares` (re-made with the company), `public.company_bring_home`, `public.company_unstick`.
- **A square is sold only when it shares a side with one open to her** (`public.square_touches_open`; a corner is not a side).
- **The price is a ladder in one knob:** `world_config.square_prices` = `[50000, 100000, 200000, 400000, 800000]`. The Nth square a
  company opens costs the Nth figure; past the end, the last figure.
- **The door:** `cmd.open_square(square)`. It locks her company row, asks the one judgement (`public.square_open_refusal`), writes one
  event `SQUARE_OPENED`, pays the price to her home city's purse (`public.pay_city`, ledger kind `SQUARE`: coin moved, none made or
  removed), and writes one row. All or nothing.
- **Two reads:** `world.my_squares()` (her chart, in the snapshot's shape, with her next price and the squares for sale) and
  `world.square_offer(square)` (the price, the harbours in it, how many a ship could sail to at once, and the door's own reason when
  she cannot).
- **Client:** her chart is read when the game opens and kept in the world store (`mySquares`); every map reads it through the one
  hook (`src/live/useMapSquares.ts`). A square for sale is drawn lighter with a brass edge and says "Open 50,000". A press on any
  closed square opens its tray (`src/features/map/SquareTray.tsx`): ports, price, Open; Open asks once more (Pay / Cancel). After Pay
  the dark lifts off the square once and the tray says it is open. A square she cannot open says why in plain words and has no Open.
  The words of a closed square now stand in the middle of the part of it that is on the glass (they stood on the glass's edge).

## Decided by default
- **Per company, not for the world.** The plan says the map is the goal, and a goal is a player's own. Opening for the world would let
  one player pay for everybody.
- **The ladder.** A new company has 40,000 and a second fleet costs 25,000. The first square is 50,000: a few days' trading after the
  second fleet. Each later square doubles. This is an estimate from those two figures, not a measurement of what a day earns: the
  new sell-price rule was not live when this was written. The owner changes one knob to move it.
- **The price is by count, not by square.** Every square for sale costs her next figure.
- **The coin goes to her home city's purse**, as an HQ's does. Like an HQ's it is not the city's profit (changed in the review).
- ~~A square with no way in is still sold~~ Reversed in the second review (below): a square of ports with no way in is not sold.
- **Not changed:** the quiet harbours (0558: merchants whose home is in a square shut to the world still rest; prices there move by
  the drift table), the week's news (told of harbours in the world's open squares only), the snapshot's squares, the founding.

## Measured (local world, 2026-12-21)
- With one square opened, a stored course reaches: N15W030 (Las Palmas, Tenerife, Saint-Louis), N30W045 (Flores), N60E045
  (Pustozersk). No course reaches the Red Sea square (N15E030: Suez, Jeddah, Suakin, Massawa), Basra's (N30E045) or Longyearbyen's
  (N75E015) without more squares: their courses cross 17, 17 and 2 other shut squares. The offer says so before she pays.
- `world.my_squares()`: 88 ms at most over ten companies in the in-browser database. `world.square_offer`: 5 to 320 ms a square.
- The migration's self-assert: 4.2 s. Proof 284: eight markers (after the review).

## Review, 2026-12-21: coins open the sea too
Found on the local world: with the squares lit, `public.sea_gate` goes on to ask the sea's level after the squares, even with
`sea_conditions_bite` false. A new company (level 1) with the Canaries' square hers was refused at Tenerife: "Macaronesia and the
Canary Current closed. Title 1 / 2". Levels are hidden at launch. As first built she paid 50,000 and was refused at each harbour.
A first fix refused such a square; that left a new company ONE square with a harbour (Pustozersk), which defeats the slice.

**The lead's decision (the plan's own words: "a square costs coins only"): coin opens the level.** For a leg that ends in a harbour
of a square she opened for coin, or that starts in one and ends in a harbour whose own sea does not ask above her level, her level
is not asked. The hull (wave) is still asked, and so is every shut square on the course. A sea is not opened: another harbour of the
same sea, in a square she did not pay for, asks her level as before. No zone, knob or switch was moved, and a company with no
square of her own, a merchant and nobody are answered exactly as before (asserted in the migration, read before and after).

Three places judge a company's leg by her level, and each is cut by hunks:
- `public.sea_gate` (the door): one hunk, `public.leg_title` in place of `public.title_level`.
- `voyage.reach_passage` (the boards and the legs of a job): a harbour of a square she paid for, and a leg with one at either end,
  are judged by the hull alone (`public.sea_closed_hull`).
- `public.sea_routes` (the route tags): such a leg is asked with the top level.
Not changed: `public.sea_passes` and `public.sea_beyond` (her way home) and `public.hq_open_refusal` (an HQ city's sea still asks
her level: an HQ is not a leg).

**What is for sale.** `public.squares_use(player)` says what each square would be to her: `ports` (it holds a harbour in a sea a
hull she holds or is sold can enter: the tier 1 hulls reach wave 15), `step` (no harbour, not all land, and it shares a side with a
square still shut to her that is `ports`), else `none`. `public.square_open_refusal` refuses `none` with `E_SQUARE_NO_PORT` before
it reads her purse, and `world.my_squares` marks for sale only the other two, with `use`. One step only: no longer chain is walked.
"All land" is a square 0570 named `Land` (no water in it).

**For sale to a new company at Lisbon, the seas as they stand, AS FIRST REVIEWED: 7 squares. The second review (below) takes the
two with no way in off the list: 5 are sold.**

| Square | Kind | Ports | Way in |
|---|---|---|---|
| N15W030 Macaronesia and the Canary Current | ports | Las Palmas, Saint-Louis, Santa Cruz de Tenerife | Tenerife direct from Lisbon (693 nm); Las Palmas and Saint-Louis by Tenerife, or direct once the step N15W015 is hers |
| N30W045 The Western Ocean | ports | Flores | direct from Lisbon (1,002 nm) |
| N60E045 Barents Sea | ports | Pustozersk | by the harbours OPO and TOR (2,975 nm; the direct leg is 3,048 nm, over her 1,700) |
| ~~N15E030 Red Sea~~ | ports | Jeddah, Massawa, Suakin, Suez | NONE YET: every course crosses many other shut squares. NOT SOLD since the second review |
| ~~N30E045 Persian Gulf~~ | ports | Basra | NONE YET, the same. NOT SOLD since the second review |
| N15W015 Macaronesia and the Canary Current | step | none | it frees the direct course Lisbon to Las Palmas and Saint-Louis, and leads on south |
| N45W045 The Western Ocean | step | none | beside Flores' square |

Not for sale: N75E015 (Longyearbyen: the Arctic asks wave 20), the four empty Arctic squares and N60W045 (dead ends), the three
squares named Land.

**Price against gain** (`public.fleet_run_quote`, the server's own quote: a new company, one Barca, hold 180, purse 40,000, the best
good each way, wages, stores, dock fees and tax taken off; local world prices, not production's):

| Run from Lisbon | One way | Best net out | Best net back | Round trip |
|---|---|---|---|---|
| Cadiz (open today) | 249 nm | 2,055 | 2,109 | 4,164 |
| Safi (open today) | 360 nm | 9,508 | 329 | 9,837 |
| London (open today) | 1,047 nm | 6,594 | 5,890 | 12,484 |
| Amsterdam (open today) | 1,101 nm | 7,511 | 6,139 | 13,650 |
| Tenerife (Canaries' square) | 693 nm | 9,297 | 2,396 | 11,693 |
| Las Palmas (Canaries' square) | 692 nm | 7,864 | 6,087 | 13,951 |
| Saint-Louis (Canaries' square) | 1,436 nm | 11,301 | 8,282 | 19,583 |
| Flores (its square) | 1,002 nm | not quoted (the job's judge said shut: a defect, mended in the second review) | 3,469 | - |
| Pustozersk (its square) | 3,048 nm | 14,544 | 3,989 | 18,533 |

So the Canaries' square at 50,000 is about four to five round trips of profit, and its runs are no better per mile than London or
Amsterdam, which are open already. It buys new goods and a longer run, not a richer one. The owner sets the ladder (one knob).

Decided by default in the review:
- ~~A square with harbours in a sea her hulls can enter but with no course yet (the Red Sea, Basra) is still sold.~~ Reversed in the
  second review: it is refused before the purse and is sold by itself once a way exists.
- A company closed and founded again starts with no squares and the first price; nothing is refunded. Checked.
- The coin is no profit of the city's (`public.flow_is_profit('SQUARE')` false, as HQ): it cannot come back as dividends.
- When a hull is what refuses her in a paid sea, the refusal's `title` figure reads the top level, not hers. The sentence shows the
  wave alone, and levels are hidden.

Measured on the local world (in-browser database): for a company with no square of her own `voyage.reach_passage` 72 to 85 ms a
call and `public.sea_routes` to all 254 harbours 180 to 215 ms, as before; with two squares of her own `reach_passage` 140 to 160 ms
(two extra reads: which harbours are hers, and the seas shut to her hull) and `sea_routes` 180 to 240 ms. `public.sea_gate` 2 ms
against 3 ms. `world.my_squares` 31 to 44 ms, `world.square_offer` 71 to 97 ms, `public.square_open_refusal` 19 to 28 ms. Not
measured on production.

## Second review, 2026-12-21 (an independent reviewer, the evening before launch)
Four things were found on the local world and mended in the same file (0591 was applied nowhere).

1. **Two squares were sold with ports and no way in** (the Red Sea N15E030, Basra's N30E045). `public.square_open_refusal` now refuses
   a square of ports while `public.square_reach` is 0, with `E_SQUARE_NO_PORT` ("No ship of yours can sail to a port in Red Sea yet.
   Open the squares on the way first."), before her purse is read, and `world.my_squares` does not mark it for sale. Nothing is
   stored: it is sold by itself the day a way exists. `public.square_reach` now counts a harbour of a square she paid for as one she
   may sail from (coin opens the level), or the Gulf of Guinea's square would never have been sold to a company holding Gorée.
   **For sale to a new company at Lisbon: 5 squares** (N15W030 the Canaries, N30W045 Flores, N60E045 Pustozersk; the steps N15W015
   and N45W045). Along a buying walk of twelve squares the three nearest harbours and every harbour within her navigation gave the
   same answer for all 58 candidates.
2. **The job judge said "shut" for a paid run to Flores.** `public.leg_title` found where a later leg of a plan starts with
   `public.harbour_nearest`, which never answers a harbour the pirates hold. Flores is one on the local world, so the leg Flores to
   Lisbon, judged from Lisbon, read as starting at Angra (not hers): the round trip was "shut", no quote, no Repeat job. It now
   reads the harbour whose roadstead the course's first point joins (`course_join_nm`, the door's own distance). Proof 284 pays for
   Flores' square, sails there and home by `cmd.issue` and starts a Repeat job Lisbon to Flores.
3. **Can a client choose where a leg starts?** Not at the door: `cmd.do_sail` refuses any course that does not begin within
   `course_join_nm` (15 nm) of where she lies (`voyage.path_refusal`, E_OFF_COURSE; tried, proof 284), and no two harbours in
   different squares have roadsteads within 30 nm. As first built the door still read the course's first point; now, when the course
   begins where she lies, where she lies answers and the first point is not read. In a plan's read a later leg is judged from the
   roadstead its course joins, and judged again at its own departure. The waiver can only ever give a passage THROUGH a sea: a
   harbour of a sea that asks above her level, in a square she did not pay for, is never entered by it.
4. **Lisbon to Las Palmas direct was refused with the name of the square she had just paid for** ("Macaronesia and the Canary
   Current closed": the empty square east of it, N15W015, bears the same name). For a company that holds a square, when the harbour
   she makes for is open to her and a square on the course is shut, the door now says "A map square on the way to Las Palmas closed"
   (one more hunk in `public.sea_gate`; the figures carry `on_way`). By hand she sails Lisbon, Tenerife, Las Palmas (proof 284).

**NOT MENDED in the second review (the first two were mended on 2026-12-24: see "Third pass" below):**
- **The boards still call Lisbon to Las Palmas direct.** `voyage.reach_passage` shuts a harbour by its own square and never walks a
  course's squares, so it offers no way by Tenerife, and a Repeat job Lisbon to Las Palmas (or Saint-Louis) pauses with the plain
  sentence above. With the world's squares alone no pair of open harbours within 1,700 nm crosses a shut square (0 of 2,150 pairs,
  measured): this is new with a company's own squares. Until the step N15W015 is hers, 33 of the 44 legs into Las Palmas, 23 of 43
  into Tenerife and 14 of 19 into Saint-Louis cross it (from Lisbon: Tenerife is free, Las Palmas and Saint-Louis are not; from
  Cadiz, Safi and Agadir: none is). Walking the courses in `reach_passage` costs about 1.2 ms a leg (130 ms a call for a holder of
  the Canaries in the in-browser database): a kept table of each course's squares would make it free. The route tags
  (`public.sea_routes`) still name the square by its own name.
- **The step N45W045 leads nowhere yet for a new company**: the only square of ports beyond it is St John's, and every course there
  crosses the Western Ocean (wave 30), so that square is not sold after it. `public.squares_use` judges a step by the sea of the
  harbours beside it, not by a way to them.
- **The Americas are not sold to a company whose navigation carries 1,700 nm and whose hulls stop at wave 15**: no course reaches
  them. That is the rule of point 1, said here so that it is not a surprise.

Measured after the second review (in-browser database, five calls each): `world.my_squares` 124 to 176 ms (it was 31 to 88: one
`public.square_reach` a candidate square of ports, about 23 ms each; read when the game opens and after an opening),
`world.square_offer` 85 to 95 ms, `public.square_open_refusal` 41 to 48 ms; `voyage.reach_passage` 71 to 78 ms with no square of her
own and 127 to 137 ms with one to four; `public.sea_routes` to all harbours 176 to 191 ms either way; `public.sea_gate` 0 to 4 ms;
`world.good_board` 399 to 439 ms with no square, 509 to 550 ms with squares. `voyage.reach_passage` is not on any beat: the Trade
boards and `world.actions` ask it when a player opens them, and the job tick (every 2 minutes, at most 1,500 ms of planning a run)
asks it once a "best" job planned and for a fixed job only when its direct leg is shut.
For companies with no square of their own, 234 answers were read on the world before 0591 and after it and are the same to the
letter (four nations, the squares dark, lit, and lit with the sea conditions biting: route tags, passages from five harbours with and
without a stores cap, the door to every harbour with and without a course, later legs of a plan, the leg judge, HQ and harbour
refusals, a job's sails to seventeen harbours, the move home, a real SAIL, a fleet anchored at sea, a merchant).

## Third pass, 2026-12-24 (after launch): the boards say what the door says; a step leads to a port; 0591
The slice was held until after launch. Main moved to 0590 (0586 safety, 0587 quest 8, 0588 alerts, 0589 prices, 0590 a push is not a
failed job), so the file is **0591**. Of those five only 0589 cuts a body this file cuts (`public.client_rpc_entry_points`, at another
line); every hunk here is still found once (the file's own check, applied on the 0590 world). Proof 284 kept its number (285 is the
price fall's).

**1. The hole: the boards and the door disagreed.** `voyage.reach_passage` shut a harbour by its own square and never asked a course's
squares: Lisbon to Las Palmas read as direct, the door refused it and a Repeat job paused. The door knows a course's squares by walking
it (`public.course_squares`, about 15 ms a course in the in-browser database); the boards judge about 4,000 legs a call.
- **`public.sea_leg_squares`, kept:** one row a stored course each way (64,256 rows), holding the answer of that same walk
  (`public.leg_squares_walked`: the square of the harbour she leaves, then `public.course_squares` of `public.sea_course`). It is one rule
  with a kept answer, not a second rule: the seed is that function's text asked of every pair on this chain's world
  (`scripts/build-leg-squares.mjs`, 458 s on 5 processes), the file refuses a world other than the one the seed was walked on, walks one
  row in about 500 again, and a trigger on `public.sea_courses` re-walks a harbour's rows when its courses are written (nothing writes
  that table at rest). Both ways are kept because the walk is not the same both ways: for 6 of Lisbon's 253 courses the squares touched
  differ between the course out and the course back (a sample that grazes an edge).
- **The boards** (`voyage.reach_passage`, one more hunk, the seventh): a leg whose kept squares hold one shut to her is shut. Her board now
  reaches Las Palmas by Tenerife (741.3 nm against 692.1 direct) and Saint-Louis by Tenerife (1,446.0 against 1,435.7), and a Repeat job
  Lisbon to Las Palmas sails by Tenerife and is not paused (proof 284). With the step N15W015 hers too, Las Palmas is direct again.
- **The route tags** (`public.leg_squares`): read the kept squares in place of walking the course on every call.
- **Decided by default: the boards read the kept squares only for a company that holds a square of her own.** With the world's squares
  alone, none of the 8,190 stored courses between two harbours of open squares crosses a shut one, so there is nothing to find for a
  company that opened nothing, and asking cost her passages about as much again (147 to 160 ms a call before, 267 to 286 ms with every
  company asked, measured on a quiet PC before the condition was added). Proof 284 holds the world to that count; the day the owner's hand shuts a
  square between two open harbours it fails and the condition goes (one line of the hunk).
- **Not done:** the route tag of a leg across a shut square on the way still names that square by its own name ("Macaronesia and the
  Canary Current closed"), where the door says "A map square on the way to Las Palmas closed". Both refuse the same leg.

**2. A step leads to a port.** `public.squares_use` called an empty square a step when it shared a side with a square of ports. That sold
N45W045 beside Flores' square, which no course to a port crosses. Now a step is the ONE other shut square on a way in to a port of a
square still shut to her (a stored course from a harbour she may enter today, within her navigation, through no sea her hulls cannot
enter). So with the step hers that square of ports has a way in and can itself be sold. No square is named in the rule.
**For sale to a new company at Lisbon: 4 squares** (N15W030 the Canaries, N30W045 Flores, N60E045 Pustozersk; the step N15W015). After the
Canaries: N00W030, N15W015, N30W045, N60E045 (N15W045 and N45W045 were also sold there before, as steps that led nowhere).
The ways in are now read once for all squares from the kept table, inside `public.squares_use` (it also answers `reach`);
`public.square_reach` is that figure for one square. It asked the three nearest harbours; every harbour within her navigation answers now.
An empty square that leads to no port is refused "... has no ports and leads to none yet." (S15W030 The Doldrums, south of N00W030,
is one: proof 284's buying chain went through it and now goes east, to N00W015.)

**3. Proof 257 was red on bfa0ac82** ("0553's hunk 1 of voyage.reach_passage is not in the live body once"). Why: the proof rebuilds
0552's body by reversing 0553's hunk, text for text, and this file's "coin opens the level" cuts two lines INSIDE that hunk
(`v_closed` became `case when v_paid[..] then v_hull else v_closed end`), so 0553's words were no longer in the live body. The proof's
hunk now carries those two lines as they read today, in its old text and its new alike: the copy it builds is today's body with 0553's
cut alone taken out, and the six passages, two boards and 254 dues must still be the same. They are (4 markers of 4). Nothing was
loosened: the same answers are compared, on the body as it now stands.

**Checked (local, the in-browser database; other builders' jobs were using this PC, so figures are ranges):**
- The answers of companies with no square of their own: **219 read on the world before this pass's file and after it, the same to the
  letter** (four nations PRT, ENG, ESP, FRA; the squares dark, lit, lit with the sea conditions biting: route tags to every harbour and
  three longer routes, passages from five harbours with and without a stores cap, the door to every harbour with a course and without,
  HQ and harbour refusals, every square's refusal, a job's trips to seventeen harbours, the move home and the repair, a good's board, a
  merchant). Three kinds (trips, move home, board) carry prices, clock times and company ids that differ between two builds of the
  SAME world, so they were compared with ids and figures masked; a control (the old world built twice) also read 219 the same.
  This is not the earlier pass's list of 234: that script was not in the repository.
- Speed, local in-browser database, five calls each, the old file then the new one then the old one again, one run at a time. The PC was busy with other work throughout, so only large differences mean anything; nothing was measured on production.
  - **No square of her own (every company today):** `voyage.reach_passage` 262 to 388 ms old, 317 to 397 ms new (one first call 564); `world.good_board` 1,329 to 2,083 old, 1,515 to 1,846 new; `public.sea_gate` 5 to 8 both. No difference these runs can show.
  - **Holding a square, slower:** `voyage.reach_passage` with one square 412 to 742 ms old, 509 to 838 new; with four 436 to 575 old, 589 to 669 new: about 100 to 200 ms more a call (it reads one kept row for each of about 4,000 legs). `world.good_board` with one square 1,705 to 2,065 old, 2,244 to 2,735 new; with four 1,864 to 2,465 old, 1,959 to 2,135 new.
  - **Faster:** `public.sea_routes` to all harbours 555 to 1,317 old, 224 to 527 new (the course is no longer walked); `world.my_squares` 406 to 663 old, 176 to 347 new.
  - **Same:** `world.square_offer` 139 to 567 old, 155 to 560 new; `public.square_open_refusal` 126 to 201 old, 152 to 428 new.
  - `reach_passage` is on no beat by itself: the boards ask it on a press, the job tick asks it for a job's legs. A job tick of a company holding squares pays the extra once per passage read.
  - An earlier run, minutes before on the same loaded PC, read the new file as faster everywhere; it is not relied on.
- The table: 19 MB (15 MB of rows, 4.4 MB its key), written once by the migration; nothing writes it at rest.
- The file applies with its receipt in 16 to 26 s (8 to 19 s before this pass); once, with the machine busy, 117 s. Its own budget is 240 s.

## Proofs
- The migration's own probe (rolled back): the answers of a company that opened nothing are the same before and after, the squares
  lit (route tags to every harbour, passages, HQ refusal at every harbour, the refusal of every square, the door, the move home, the
  repair); then two companies and a merchant at Lisbon.
- `scripts/db/proofs/284_a_company_opens_the_next_square.sql`: nine markers (`SQ_BOARD_IS_DOOR` came with the third pass). `SQ_PORT_OPEN` reads the seas as they stand and asks the door
  itself (and that the Red Sea's and Basra's squares are not sold); `SQ_SAILS_REAL` walks the real doors (`cmd.issue` SAIL, SELL, BUY;
  `cmd.set_fleet_job` and the tick for Repeat; Flores there and home; a forged first point).
- `tests/map.openSquare.spec.ts`: the running game at 390 and 1440.
- Production, read only: `scripts/ops/harness/open-squares/prod-check-0591.sql` (before and after), `kept-check.sql` (after: the kept squares against the walk), `opened.sql` (what was sold).

## Rollback
Quick: `revoke execute on function cmd.open_square(text) from authenticated` (nothing more is sold; what is opened stays). Full: a
forward migration reversing the hunks, re-creating `public.leg_squares(uuid, uuid)` and dropping the trigger, the seventeen functions,
the two tables, the knob and the word.
