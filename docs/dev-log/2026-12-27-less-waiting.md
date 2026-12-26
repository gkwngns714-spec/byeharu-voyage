# Less waiting: the second fleet comes sixth, the arrival card waits, a press at sea (0595)

Owner, 2026-12-27: "make this game a game". The play test behind it: one ship, about nine minutes at sea with nothing to press, and
the arrival card (the one moment that says what she earned) had closed itself 20 seconds after she landed.

## 1. The second fleet is quest 6 of 9 (migration 0595)

`public.quest_chain()` is re-cut by two hunks (0587's body): `fleet2` moves from place 8 to place 6, right after `plan_route`.
`cargo` and `repeat_route` follow at 7 and 8. `week_end` stays last. `world.quests()` is not touched.

Nothing is stored for a step, so nothing is moved: each step's done is read from what she did. Who stands where (first step not done):

| She stood at (0587's order) | Fleets | She stands at (0595) | Steps done |
|---|---|---|---|
| sail, prices, buy, plan_route | any | the same step, the same place | the same |
| Store goods (place 6) | one | Second fleet (place 6) | 5, as before |
| Store goods (place 6) | two | Store goods (place 7) | 6, as before |
| Repeat (place 7) | one | Second fleet (place 6) | 6, as before (Store goods stays done) |
| Repeat (place 7) | two | Repeat (place 8) | 7, as before |
| Second fleet (place 8) | one | Second fleet (place 6) | 7, as before |
| Week's end, or over | any | as before | the same |

The line's number is "steps done + 1" (`currentQuest`), so no company's number changes.

Proofs: the migration's own probe (11 places, each read under the old body and the new); proof 289 (the same walk from outside, six
markers); proof 281 (0587's law) now writes both of ITS orders itself, since the served order is no longer 0587's; proofs 274 and 275
name the new order. Locally: 0595 applied on the cached chain, proofs 274, 275, 281, 289 green.

Known cost: a company with one fleet that cannot buy yet (under 25,000 coins, or no build yard at her HQ city) reads "Second fleet"
at place 6 until she can, where she used to read it at place 8 after Store goods and Repeat. Both of those are still done by doing them.
On production's first cargo she is founded with about 21,400 coins in hand and 20,200 in cargo, so the offer is in reach after her first sale.

## 2. The arrival card waits for her

The 20 s clock was the first card's own choice (#572, 2026-11-11, `SHOWN_MS`), not an owner's word; the reviews of 2026-11-11 and
2026-12-06 both list it as a fault ("leaves by itself after 20 s").

Now (`src/app/arrivalWaits.ts`): the card has no clock while a sale on it is of a fleet that LIES IDLE at that harbour (docked there,
no voyage, nothing queued) and she has pressed nothing since it came. The 20 s clock runs, as before, from the moment
- she presses anything outside the card, presses a key, or changes tab;
- the fleet sails again or has orders queued (a fleet that runs by itself);
- or when nothing on the card is a sale.

A card holds one arrival a fleet (her newest), so it is never longer than her fleets. No read is added: it reads the fleets the store holds.

## 3. A press at sea

A fleet's row on Fleets had no press at sea. It now has "Next stop": the one Send, opened while she sails (HQ's Send already did this),
standing where Send stands in port, so the row keeps its height. The second fleet's offer already stands under her row.

Not done here, by the brief's limits: Trade's bill line ("At sea") and HQ's week paper ("No news") are other builders' files this week.

## Checked

390 and 1280, production's switches lit (seen prices, week prices, price fall, fleet jobs, first cargo, second-fleet offer):
`tests/waiting.less.spec.ts` (the card stood 26 s with nothing pressed, a press on the bar started the clock and it left; the row
is the same height at sea and in port), `tests/quests.bar.spec.ts`.
