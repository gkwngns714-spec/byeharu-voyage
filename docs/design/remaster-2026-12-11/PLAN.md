# Remaster plan (owner row 413, 2026-12-11)

Owner, 2026-12-11: *"make the map into sections by rectangle or square, only open part at start (europe to middle east (UPPER)).
Right now i am thinking of remastering the game. I still think this game is not fun, and it is not friendly to play. give me a plan to fix this"*

This plan takes in rows 410 (small launch), 411 (weekly prices, My route) and 412 (locked start world, quest chain). They become
parts of one remaster instead of three separate jobs. "Decided by default" = mine; the owner may reverse any.

## 1. Why it is not fun (from the 12-06 and 12-07 play reviews and the systems audit)

1. **No goal you can see.** After the first hour nothing says what you are working toward. Fifteen meters, none of them the point.
2. **No real decision.** Best move handed out the answer, and one 1-minute hop beat every other play. Choosing a route did not matter.
3. **Nothing happens while you wait.** One ship at sea = nothing to do; leaving the game broke the fleet more than once.
4. **No feeling.** Presses took seconds to answer; arrivals, profit and growth land quietly.
5. **Too big.** Combat, bank, expeditions, land, Academy, crafting, codex, rank, request boards: all lit, almost none reached.
6. **Alone.** One active player. Nobody to beat, nothing to compare.

## 2. Why it is not friendly

1. A new player cannot tell what to press next.
2. Too many tabs, words and numbers on every screen.
3. Slow on phone (several-second reads on HQ, Trade, market).
4. Money and time figures disagree between screens.

## 3. The remaster in one line

**A weekly trading puzzle on a map you open piece by piece, played with friends.**

- **The week (the decision):** prices change once a week. Each fleet gets a route you plan yourself. Nothing tells you the best one.
- **The map (the goal):** the world is cut into rectangles. You start with Europe to Turkey. Opening the next rectangle is the
  goal you always see, and each one brings something new (goods, ports, a hull, a danger).
- **Friends (the reason to care):** everyone gets the same prices that week, so it is the same puzzle. At week's end, a ranking of the
  week's profit among the players.
- **Small:** five screens: HQ, Trade, Cargo, Map, Fleets. Everything else is hidden (not deleted) until a map rectangle brings it back.

## 4. The loops

| Loop | Length | What the player does | What she gets |
|---|---|---|---|
| Check-in | 5 min | Collect arrivals, sell, send the next leg | Profit shown as it lands |
| Week | 7 days | Read the new prices and the week's news, plan each fleet's route, change it mid-week if needed | Week result card + friends' ranking |
| Map | weeks | Save and meet the needs to open the next rectangle | A new chapter: new goods, ports, hull or danger |

## 5. The map in rectangles (the owner's order; slice R0)

- The world chart is cut into equal squares, **15° of longitude x 15° of latitude** (decided by default). Each square has an id
  and a short sea name ("North Sea", "Aegean").
- **Open at the start:** longitude 30°W to 45°E, latitude 30°N to 75°N (decided by default): all of Europe, the Mediterranean with
  North Africa's coast, Turkey, the Black Sea and the Levant (Beirut, Alexandria). Not Arabia, not the Persian Gulf, not the Canaries.
- **Closed squares** are drawn dark with a lock and what opens them. No ports, ships or names inside. The map cannot pan or zoom out past
  the open squares (row 412 slice 1, now by squares).
- **One authority, on the server:** a table of squares and which are open. A port in a closed square cannot be reached, bought at or
  sailed to; a course may not cross a closed square. This **replaces** the `seas_open_rung` boundary (0541); the two never stand side by side.
- **Opening a square** (slice R3): a price in coin plus a Trading level, shown on the square. Default for now: the owner opens squares
  by hand (one row in the table) until he sets the prices.

## 6. Slices, in order, each live on its own

| # | Slice | Rows |
|---|---|---|
| R0 | **Map in rectangles.** Squares table, start squares open, server refusals by square, map locked and closed squares drawn. Replaces the rung boundary. | 413, 412 s1 |
| R1 | **The small game.** One launch list hides everything outside the five screens. Founding: pick a country on the map, its capital is HQ. Guided first week (quest bar that points at the real button). | 410, 412 s2+s5 |
| R2 | **The weekly puzzle.** Remove Best move. Prices turn once a week, with one or two news lines ("Plague in Venice: spice dear"). My route card: plan stops, buy/sell per stop, Repeat. Week-end card: planned vs earned. | 411 |
| R3 | **The map is the goal.** Each closed square shows its price and need; opening it is a moment (the chart unrolls). The first three squares past the start each bring one new thing. | 413 |
| R4 | **Friends.** The week's profit ranking among players (same prices for all). Each fleet's trip seen on others' maps. | 413 |
| R5 | **Feel and speed.** Every press answers in under a second. Arrival = coins counting up and a short sound. Fleets move smoothly on the map. One money figure and one clock everywhere. | 395, 397 |
| R6 | **Friends play it.** A fresh account start to second fleet, then the friends' group. Measure who made a first trade and who came back. | 410 |

## 7. The owner decides (each has a default and goes ahead on it)

1. **Square size:** 15° x 15° (default), or bigger (20° x 20°), or smaller (10° x 10°).
2. **Levant and North Africa's coast in the start area:** yes (default).
3. **What opens a square:** coin + Trading level (default), or a quest per square.
4. **When the week turns:** Monday 00:00 Korean time (default).
5. **A fresh world for the remaster:** every company restarts at launch so friends start equal (default: yes, at launch day only).
6. **Launch date:** Dec 22 holds only with R0-R2 (R3-R5 follow weekly).
