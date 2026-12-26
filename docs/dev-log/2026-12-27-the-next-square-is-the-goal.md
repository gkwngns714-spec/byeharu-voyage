# 2026-12-27: the next map square is the standing goal (client only)

The owner: "make this game a game". The quest line ran out after about an hour: it counted down to Monday, then went away, and
nothing pointed at what coins are for, opening the next square of the map (0591).

## What she gets
Once her quests are done, or only the week's countdown is left, the quest line stands on the next square:

- `Open the next square · 31,000 / 50,000`: her coins against its price.
- `You can open the next square · 50,000` once the coins are hers. Show me then also rings the tray's Open. It presses nothing.
- `Next square needs a stronger ship` when no ship she owns could sail there yet (0592). No price is said: she is not sent to pay
  for a square she cannot use. Show me opens the tray, which says her wave resistance against what the sea asks.
- **Show me** takes the Map to that square and brings its tray up (the chart's one go-to, a new target kind `square`).
- When she opens the square, the line moves to the next one at the next price.
- Menu's "Hide quests" hides it with the chain.

## How the square is chosen (no rule on the client, no server change)
Every judgement is the server's; the client only orders the asks and reads the answers (`src/domain/squares`).

1. Her chart (`world.my_squares`, already read as the game opens and after she opens a square) marks what is for sale and what it
   would be to her: `ports` or `step`.
2. Those squares are put in order: harbours before empty steps, most harbours first, then by id. At most three are asked.
3. Each is asked `world.square_offer` (the read its tray makes), one after the other, until one says a ship she **owns** could use
   it (`hull` null, 0592) and the sale is open or waits on her purse alone. That one is the goal.
4. If none does, the first square whose only fault is her hull is shown as "needs a stronger ship".
5. A square refused for any other reason is never the goal. No square for sale (the squares dark, a merchant): no goal, and the
   line is as it was before.

## Reads
No clock and no beat. The offers are asked only while the line wants the goal, once per answer that could differ: her company, her
chart (the squares for sale and the price) and her fleets' best wave resistance. For most companies that is ONE read after the
quests are done, and one more each time she opens a square or her best hull changes. Her purse is the store's own figure.

## Decided by default
- **While the week's countdown is the only quest left, the line shows the square goal, not the countdown.** The top bar's own line
  and HQ already print the week left; a third copy would crowd the bar at 390. When the week turns, "Done · Week's end" is still
  said on the line for four seconds, as for any step.
- Where no square is for sale to her, the countdown stands as before.
- An empty step square is the goal only when no square of harbours is hers to use.
- The line names no square ("the next square"); the tray names it.
- No "Quest n/9" count on the goal: it is not a step of the chain.

## Checked
`tests/quests.bar.spec.ts` Q6: the rule (plain), and the running game at 390 and 1280 in three worlds: saving up with only the
countdown left; the coins hers with the quests done (Show me rings Open; she pays; the line moves to 100,000); and a sea her own
ship cannot enter (the Canaries asking wave 13 against her 12: the goal is the next square of harbours her ship can use, N60E045).
The "needs a stronger ship" line itself is checked by the plain rule only: no local world has every square for sale out of reach.
