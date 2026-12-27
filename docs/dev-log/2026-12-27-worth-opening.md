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

## 0605: Deliver on a queued sale (the server's half)

`SELL <good> ALL DELIVER`. Proof 299, a new company at Lisbon:

| scene | what happened |
|---|---|
| no word (every client today) | 30 sold plain, no bonus, the job still open with its whole budget |
| the word, a job for 20, 30 on board | 20 delivered for 2,031 and a bonus of 318 (one PREMIUM row); 10 stay on board; the job spent; the route's next order still pending |
| Planned against Earned | the plan (`world.sale_totals` asked with `deliver`) said net 1,290; the delivery's SOLD event says trip_net 1,290 |
| the job runs out before she lands | the plan answers its bonus for now and none for two game days on; landed late, the order is done: 20 sold plain, the event says `job_missed` |
| another company took it first | her order is done: sold plain, `job_missed`; the bonus was paid once, to the other |
| a merchant's line with the word | a plain sale; a hold job is never a merchant's |

**One thing to decide.** As ordered, what she carries beyond the job stays on board (Trade's Deliver press does the same). In the
scene above that makes the delivering line worth LESS than the plain one when she carries more than the job asks: net 1,290 for 20
delivered, against 1,457 for all 30 sold plain. The 10 left on board are still hers to sell. If the rest should be sold plain in
the same line, it is one statement in `cmd.do_sell_delivering` and one in `public.plan_nets`.

**With 0603** (another builder's, in work): it hunks `cmd.parse`, `world.sale_totals` and `public.plan_nets` too, on other lines.
Its hunks as they stand today were applied to the live bodies as text: each of this file's anchors still occurs once. 0605 does
not hunk `world.sale_totals` at all.

## Both files over the live-like world

`node scripts/ops/harness/live-like.mjs 0604`: 0604 applied in 605 ms, 0605 in 168 ms, both self-tests passed; the voyage that was
under way and the old job are as they were.
