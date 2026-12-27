# A square for sale is worth opening (0604), and Deliver is a choice on the route (0605)

2026-12-27. Follow-ups of the play-test's dead ends (`docs/dev-log/2026-12-27-no-dead-ends.md`). Proofs 298 and 299.

## 0604: the empty square

**The trap.** Beside a newcomer's map two squares were for sale under one name. N15W015 holds no harbour, cost her first and
cheapest price (50,000), brought nothing, and moved her next square to 200,000.

**Why it was sold.** 0591 calls an empty square a step when it is the one other shut square on some stored course into a square
of ports. A course from Agadir to Las Palmas clips N15W015's corner. But the Canaries' square needs no step: Funchal's courses run
into it across no shut square.

**The rule now** (one hunk in `public.squares_use`, which the door, the offer and the map's mark already read): an empty square is
a step for her only when a square of ports behind it cannot be opened by her today for a reason that is not her purse (no way in
crosses no other shut square, or it does not touch her map) and could be once the step is hers (the way crosses the step alone,
and the square behind touches her map or shares a side with the step).

**Measured on a local world, a new company of each of the 11 countries a company can be founded in** (they all start on the same
map), buying every square for sale until none is left:

| | before 0604 | after 0604 |
|---|---|---|
| for sale to a new company | N15W015 (0 ports), N15W030 (3), N30W045 (1), N60E045 (1) | N15W030 (3), N30W045 (1), N60E045 (1) |
| squares bought in all | 8 | 7 |
| squares of ports among them | 7 | 7 (the same seven) |
| harbours open at the end | 107 | 107 |

No ladder is cut. No empty square is a needed step for a new company in today's world. The rule keeps steps for the day one is:
proof 298 makes one (Madeira's square shut for the world and the five stored courses that cut the corner past both squares taken
away: N15W015 is then a step, is for sale, and once hers the Canaries' square is).

**What the empty square would still give, and is not sold for.** Once the Canaries' square is hers, 336 stored courses between
harbours open to her cross N15W015 and no other shut square, so they are refused direct and her boards go by a harbour between:
Lisbon to Las Palmas is 741 miles by Tenerife against 692 direct, about a minute. That is not worth the next price (200,000 and up),
and the square says "No ports here". Decided by default: not offered. Proofs 284 and 286 leaned on the old rule and follow the new
one (284 still proves the direct course opens for a company that holds the square).

**The top bar.** The goal line reads the map's marks alone, ports before steps, most harbours first. For every country the first
square it asks is N15W030 (3 ports). It cannot stand on an empty square that leads nowhere: such a square is no longer marked.

**Who is affected.** Read on production, 2026-12-27, counts only (`scripts/ops/harness/worth-opening/before-0604.sql`): no company
has opened any square for coin (0 rows in `public.company_squares`). So nobody bought the empty one and nothing is to refund. The
file would take nothing from one who had: proof 298 SQ_KEPT (she keeps it open; her next price stays the second figure).

**The names.** N30W030 "Madeira and the Azores" (마데이라와 아조레스 제도), N15W030 "The Canaries and Senegal" (카나리아 제도와 세네갈),
N15W015 "The Sahara coast" (사하라 해안). The sea keeps its name. The map's lock label and the square's tray now read the names table
(they printed the served English in every language).

**Cost.** `public.squares_use` for a new company: 53 ms here (48 ms before).

## 0605: Deliver is a choice on the route

`SELL <good> ALL DELIVER`: the city's ship job for the good is delivered first, and WHAT IS LEFT IS SOLD PLAIN IN THE SAME LINE
(the word is ALL: a delivery never leaves her worse off than the plain sale because goods stayed aboard). Trade's own Deliver press
is as it was. Proof 299, a new company at Lisbon, after 0603:

| scene | what happened |
|---|---|
| no word | 30 sold plain, no bonus, the job still open with its whole budget |
| the plan, a job for 20, 30 on board | with the word: delivers 20, total 3,046, bonus 318, net 1,775; without it: total 3,046, net 1,457 |
| the line runs | 20 delivered for 2,031 and a bonus of 318 (one PREMIUM row), the 10 left sold plain for 1,014 (their event says `after_job`, no second dock fee); none on board; the job spent; the route's next order still pending |
| Planned against Earned | the plan said net 1,775; the two SOLD events say trip_net 1,290 + 484 = 1,774 |
| the rest refused (the delivery used up the day's limit) | the delivery stands and its bonus is paid; the 10 left stay on board; event `NOT_SOLD` with `after_job`; the order is done, the route goes on |
| the day's limit takes 25 of 30 (0603's `takes`) | the plan: takes 25, delivers 20, total 2,553, bonus 320, net 1,542; the line: 20 delivered, 5 sold, 5 on board, total 2,553, trip_net 1,542 |
| the job runs out before she lands | the plan answers its bonus for now and none for two game days on; landed late, the order is done: 20 sold plain, the event says `job_missed` |
| another company took it first | her order is done: sold plain, `job_missed`; the bonus was paid once, to the other |
| a merchant's line with the word | a plain sale; a hold job is never a merchant's |

**A delivery counts against the day's limit.** It is a sale (`cmd.run_fulfil` holds its units to `world.daily_cap_remaining` and
sells through `cmd.do_sell`), so the plan counts the job's units inside 0603's `takes`, never beside it.

**Not exact, by one coin.** Where the job takes fewer units than she sells, the line is two sales and each quote is cut down to the
whole coin; the plan's total is the one quote of the whole lot. Planned may stand one coin over Earned (1,775 against 1,774 above).
Where the job takes all she carries, or the day's limit holds the lot, it was to the coin.

**With 0603** (on main): it hunks `cmd.parse`, `world.sale_totals` and `public.plan_nets` on other lines; 0605's seven hunks each
occur once in the bodies 0603 left and reverse (the file's own assert, run over the live-like world after 0603). 0605 does not hunk
`world.sale_totals`: the split of a delivering sale is `public.plan_sales_split`, read by `public.plan_nets`.

**The client.** A stop's face in Send has one line of the city's ship jobs (read while the face is open, `useShipJobs`): a job for
a good she carries in is a chip, "Deliver Cardamom · 40 wanted"; with none for her cargo the line says what the city wants ("Porto wants 140 Coriander"). The
chip chosen, the sale is asked with `deliver` and sent as `SELL <good> ALL DELIVER`; the line under it says the server's bonus
("Bonus +1,234 · the rest is sold"), or that the job ends before she lands. Planned has the bonus in it. Both lines hold their
place before any read lands. On the arrival card (`src/live/planSaid.ts`): "Job gone: Salt sold without bonus", "Delivered, rest
not sold: Salt · reason". **Repeat sells plain.** The repeated job (0481 `fixed`) does not deliver, so while Repeat is on no sale is asked with `deliver`:
Planned is the plain sale, the chip is not lit and the line under it says "Repeat sells without the bonus". Her choice is kept and
counts again when Repeat is off. `tests/send.deliver.spec.ts`, 390 and 1440; the Korean words are checked in the dictionary.

## Both files over the live-like world

`node scripts/ops/harness/live-like.mjs 0604`: 0604 applied in 605 ms, 0605 in 168 ms, both self-tests passed; the voyage that was
under way and the old job are as they were.
