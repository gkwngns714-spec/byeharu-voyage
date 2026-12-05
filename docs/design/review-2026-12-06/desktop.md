# Desktop review, 2026-12-06 (1440x731, also 1280x800)

**Build.** The production build of main, served at localhost:4173 as a local world (no account). Headless Chromium, DPR 1. Players: new companies in four browser profiles (en1, en2: English; profile: Korean browser).
- en1 sailed 3 trips: Lisbon→Porto (pepper), Porto→Setubal (sheep), Setubal→Lisbon (horses). It reached Trading 5.
- en2 sailed once from the Map.

**Not checked.** These were dark or empty in the local world, so I could not judge them:
- the HQ Best moves board and Assign (no board even at Trading 5);
- the While away card (routes are dark; faking an older "last seen" mark showed nothing);
- the route builder and Make route;
- Land and Logbook (Land shows "Not open yet."; Logbook is a blank page, typed URL only);
- sign-in and founding (a local world starts already founded).

**Speed.** Every press answered fast: the first change on the page came 9 to 56 ms after the press. There were no console errors. The problems below are about words, layout and flow, not speed.

Screenshots are in `C:\Users\gkwng\AppData\Local\Temp\claude\s\250137174249\scratchpad\review-desk\shots\` (written below as `shots\`).

## Findings, worst first

1. **After a trip, Trade's bill column is an empty grey box (dead end in the main loop).** CONFIRMED (trips 2 and 3).
   - Steps: Trade, pick a good, Buy & sell.
   - What happens: the page jumps to the destination's market. The right column, where the paper bill should be, is blank. It stays blank after she arrives and sells: an idle ship, a market of goods, and no bill or button saying what to do next. Reloading fills it again (`shots\w1280-en1-bill.png`).
   - Why it hurts: b-port law 1 says "the bill column is always there and always full". The core loop stops right after its reward.
   - Shots: `shots\keep-trip2-02-3s.png`, `shots\keep-trip2-05-arrived-22s.png`, `shots\trip2-02-3s.png` (trip 3).
   - Fix: `src/features/command/buysell/Trade.tsx` lines 134-144. "The best good on arrival" runs once per `fleet:city` key. The key is used up while she is still sailing in, with the sold good in hand, so it never picks again. Re-pick whenever `picked` is not in `rows`, or key the pick on her arrival as well. Likely cause from reading the code; not proven by a test.

2. **"+ Ships each 10,000" spends money on one press, with no confirm and no message.** CONFIRMED (en1: 50,403 → 40,403; en2: 40,000 → 30,000).
   - Steps: Fleets, Room card, press "+ Ships each 10,000".
   - What happens: the purse drops by 10,000. The bar goes 1/2 → 1/3 and the price becomes 20,000. Nothing on screen says what was bought.
   - Why it hurts: the label has no verb ("Buy" is only in the aria-label). A new player cannot know it is a purchase, and it is 25% of the starting money.
   - Shot: `shots\fleets-press-2.png`.
   - Fix: `src/features/fleets/FleetRoom.tsx:84`. Show "Buy" on the button. Use a two-step press (press, then "Buy room · 10,000"). Show a result line ("Each fleet can hold 3 ships").

3. **A Korean browser gets a half-Korean, half-English game.** CONFIRMED (two loads).
   - On Trade, Korean words sit beside "Market", "Hold", "Crew", "Idle", "Sells", "Details", "Prices".
   - Why it hurts: the owner's PC is Korean.
   - Shot: `shots\ko-02-trade-first.png`.
   - Fix: `src/lib/i18n/locale.ts` `fromBrowser()` picks 'ko' for any ko-* browser, but the renewal added English-only keys. Default to 'en' until the Korean dictionary is complete; Korean is the owner's "later" (`docs/KOREAN_LATER.md`). Decided by the owner, not by me.

4. **Two clocks that disagree.** CONFIRMED (3 trips).
   - The fleet line says "to Porto arrives 02:20 · 4m". That is the wall clock: real time was 02:16.
   - The top bar on the same screen says "15 Oct 1508 · 03:13", the game clock.
   - The Map's send panel says "0.4 days · 3m". The Ledger dates things "Dec 6, 2026". Stats says "Updated 02:22:10" and "12:49 UTC".
   - Why it hurts: an arrival time earlier than the time on screen reads as a bug.
   - Shots: `shots\en-06-buysell-400ms.png`, `shots\map-04-row.png`.
   - Fix: `src/features/command/buysell/TradeStatus.tsx` (`desk.arrivesAt`): show only the countdown ("arrives in 4m"), or the game hour. Map `SendFleet.tsx`: one unit only. Ledger and Stats: game date or relative time.

5. **Hold figures mix units and tons.** CONFIRMED (pepper: amount 280, hold bar "168 / 180"; sheep: crate "80", hold "120 / 180"; silk: 80 and 72 / 180).
   - The amount and the hold bar sit side by side on the bill with no unit.
   - While sending, the bar showed "336 / 180" (counted twice) for about 400 ms.
   - Shots: `shots\en-01-first.png`, `shots\en-06-buysell-400ms.png`.
   - Fix: `src/features/command/buysell/Bill.tsx`, the stepper row. Label the amount "units" and the bar "tons", or show tons in both. Do not add the pending buy on top of the already-updated hold.

6. **The sale moment is small and gets covered.**
   - Trip 1 (SEEN ONCE): at arrival, the Level-up card (Exploration 2 and Trading 3, two rings, 6 s) sat over the arrival card. It hid "Sold 280 Black Pepper · Profit +5,072", the best moment of the first hour.
   - On every trip (CONFIRMED):
     - the arrival card is a small dark box that leaves by itself after 20 s;
     - its brass button "Trade" leads to the Trade tab the player is already on;
     - Lisbon, the founding city, was greeted with "New port".
   - Shots: `shots\en-10-arrived-11.png`, `shots\keep-trip2-03-arrived-0s.png`.
   - Fix:
     - `src/app/LevelUpCard.tsx`: wait until the arrival card closes, or show the level as a row on it.
     - `src/app/ArrivalCard.tsx`: stay until pressed; a bigger profit figure with the count-up and coin; a button that names the next act (e.g. "Sell again" / the best good here).
     - "New port" must skip the home city.

7. **The send confirmation is a thin toast, and in trip 1 the bill became nonsense.**
   - CONFIRMED: after Buy & sell, the only words are a top toast "Sailing to Porto · Profit +5,072 (est.)".
   - SEEN ONCE (trip 1): the bill turned into "Units All · Cost — · Supplies 0.00 · Time 0s/9m · Money 794 / 40,070 · No money · Sell" for a ship that had already left.
   - Shots: `shots\en-07-buysell-1400ms.png`, `shots\en-08-buysell-4400ms.png`.
   - Fix: `Trade.tsx`/`Bill.tsx`: while she sails, the bill column shows her voyage paper (ship, cargo, destination, countdown, expected profit) instead of a stale sell bill.

8. **The carried cargo's crate says "Sell —" at the very port it is going to sell in.** CONFIRMED (pepper at Porto, horses at Lisbon).
   - Why it hurts: it reads as "this market will not buy it".
   - Shot: `shots\en-09-trade-atsea-full.png`.
   - Fix: `Trade.tsx:656-663` (`GoodTile`): when `sell` is null because she is at sea, show the planned sale ("Sells here · +5,072") or "On board 280". Never a bare dash.

9. **The first goal leads to a wall.** CONFIRMED.
   - The welcome card and the goal row say "Second ship · materials 0 / 4". Pressing "Next: Mate" switches tab to HQ, Build, Barca.
   - The side panel shows Attack 0, Accuracy 0, Reach 20 and a dead "Build" with "Ready 0 / 4".
   - What is actually needed sits below, out of view: 6 Cordage at Portsmouth, 10 Nails at La Rochelle, 8 Tar at Bergen (1,516 miles), 40 Timber at Funchal, and "Plan trip".
   - Why it hurts: the first-hour goal is far away and never explained in one line.
   - Shot: `shots\trade-press-0.png`.
   - Fix: `src/features/command/GoalCard.tsx`, `src/live/PortYard.tsx`:
     - put "Missing" and "Plan trip" at the top of the panel;
     - make the goal a ladder of near steps (first trade, first 50,000, then the ship);
     - say "materials" as the goods' names.

10. **The welcome card covers the goods and talks in riddles.** CONFIRMED (both English profiles).
    - It sits in the middle of the goods grid. It says "First: press a good's green line, then Buy & sell." There is no "green line", the good is already chosen, and "Start" only closes the card.
    - In en2 it said "Your trading house · Porto, 1508": her house is Lisbon, the card names wherever the fleet lies (SEEN ONCE).
    - Shots: `shots\en-01-first.png`, `shots\w1280-trade-10s.png`.
    - Fix: `src/app/WelcomeCard.tsx` and `feed.welcomeFirst` in `src/lib/i18n/dict/feed.ts`:
      - point at the lit Buy & sell ("Press Buy & sell: +5,072 in 4m");
      - place it beside the bill, not over the grid;
      - name the HQ city.

11. **HQ's picture eats the screen and folds open out of sight.** CONFIRMED (every door).
    - At 731 px the picture is about 400 px tall. City hall, Market, Production, Port and Inn open a fold starting at y=437, so about 290 px of it shows.
    - Invest and Report open below the bottom edge: only the chevron flips (Invest header at y=703).
    - An open fold pushes Best move and "Send Gaivota" off screen.
    - Shots: `shots\hq-fold-Market.png`, `shots\hq-fold-Invest.png`.
    - Fix: `src/features/city` (HQ scene / `HqSheet.tsx`):
      - on desktop, cap the scene at about 260 px or open the fold beside the picture;
      - scroll the opened fold's head into view;
      - keep Best move in a column that does not move.

12. **HQ plates are numbers without meaning.** CONFIRMED.
    - The plates read "City hall 0", "Market 10", "Production 180", "Port 1 / 1", "Inn 8".
    - The hero figure is "0 today" or "+10,403 today", with no coin mark.
    - The level panel reads "Apprentice 1 / 11 · Trading 3 → +1 fleet".
    - Shot: `shots\hq-01.png`.
    - Fix: `src/app/hqPlace.ts` / plate component: a word with each figure ("10 goods", "180 t hold", "8 crew"), or no figure. `RateWhy.tsx`: add the coin. Level line: "Trade 2 more times → room for a 2nd fleet".

13. **"Sale" (Salé, Morocco) reads as an English word.** CONFIRMED.
    - "Raw Silk to Sale +8,758" on HQ's Best move; "+129 Sale" on Trade.
    - Shot: `shots\hq-01.png`.
    - Fix: `data/ports.json` (name "Sale"): show "Salé", as its own enwiki name does.

14. **The Map is still the old navy-and-green map.** CONFIRMED.
    - A harbour opens a side tray with an X that covers the right third of the chart (Cadiz is under it).
    - A 240 px empty strip runs down the left.
    - The tray says "No ships here or coming." (listed as deleted in b-port.md) and "Ends at the anchorage, 23.3 miles offshore."
    - For a 3-minute coastal hop it defaults "If attacked" to **Fight** while saying "Raiders Far stronger · deadly · Slip Poor".
    - It sends an empty ship with no hint that she could carry goods.
    - Good: "Send Gaivota" answered "Under way to Porto." at once.
    - Shots: `shots\map-01-porto.png`, `shots\map-04-row.png`, `shots\map-06-sent-3s.png`.
    - Fix: `src/features/map/SendFleet.tsx`, `src/chart/`, dict `map.noShips` and `domain.roadsteadCourse`:
      - build the B paper chart with the order column;
      - default to Flee or Pay when raiders are far stronger;
      - offer "Load best cargo" before Send.

15. **HQ's Market fold is a second market in the old style.** CONFIRMED.
    - Navy cards with Buy/Sell pairs on every good (the "ten gold buttons" b-port deleted), and a price chart whose legend says "Cost / Sale".
    - Shot: `shots\hq-fold-Market.png`.
    - Fix: the HQ Market fold in `src/features/city`: a summary plus "Open Trade", one authority.

16. **The Fleets screen wastes half the width and talks in rules.** CONFIRMED.
    - One fleet card and a "Room" card fill the left half; the right half is empty.
    - The Room card reads "Fleets 1 / 2 · Trading level 1 / 3 · 60,000" (no verb) and "Seamanship or Command level 0 / 1".
    - "New fleet" opens "A fleet needs 2 ships · you have 1 · Build".
    - The fleet card has no Send (b-port: "Send on an idle ship opens a fold").
    - Shot: `shots\tour-fleets.png`.
    - Fix: `src/features/fleets/FleetRoom.tsx`, `NewFleet.tsx`, the fleet card: a Send fold; Room as one sentence-free step ("2nd fleet: Trading 3 or 60,000 · Buy").

17. **Stats, Rank, Codex, Levels and Ledger are the old dashboard.** CONFIRMED.
    - Stats' "News" is patch notes ("A fleet on the Best run waits less for slow prices · 5 d ago · 23:55 UTC").
    - Rank's podium shows bare "11 / 2", "13 / 1" with no labels.
    - Codex lists "Cattle · exotic · 40" in navy cards.
    - Shots: `shots\tour-stats.png`, `shots\tour-rank.png`, `shots\tour-compendium.png`.
    - Fix: renewal slice 2 (`src/features/stats`, `rank`, `compendium`, `you`); label Rank's columns; move patch notes out of in-game News.

18. **Levels are cryptic.** CONFIRMED.
    - Each track reads "0 / 25 · Next +20 · ^3 +1 fleet · → Trade". Nothing says what earns points.
    - Rewards are written as "Captain promotion to B".
    - Shot: `shots\tour-levels.png`.
    - Fix: `src/features/you` (Levels) and dict `command.lvGivePromote`: "Sell 5 cargoes → level 2"; "Captains can rise to grade B".

19. **At 1280 px the amount field cuts 3-digit numbers.** CONFIRMED (en2 "20(" for 200; en1 value 225: scrollWidth 58 > clientWidth 44).
    - Shot: `shots\w1280-trade-10s.png`.
    - Fix: the Stepper in `src/components/ui`: min width for 4 digits, or shrink the font.

20. **The top bar shows a wrong date while the world opens.** CONFIRMED (both locales).
    - It shows "22 Feb 1509 · 06:18", then jumps back to "15 Oct 1508 · 03:02".
    - Shots: `shots\en-00-boot-4000.png`, `shots\en-01-first.png`.
    - Fix: `src/app/TopBar.tsx:110-115` with `src/lib/format/time.ts`: show a dash until the served clock anchor lands, as the purse already does.

21. **Small things.**
    - CONFIRMED: decimal noise on money figures ("+58.0", "+3.00", "Buy 55.1", "512.5").
    - SEEN ONCE: Desktop Menu is a phone bottom sheet with a drag handle, holding 3 tiles (`shots\menu-01.png`).
    - SEEN ONCE: the Trade harbour chips read other markets without saying so until the line "Setubal · Not docked".

## Good, keep it

- Every press answered within about 60 ms, and there were no console errors.
- The promise is kept: "+5,072 (est.)" paid exactly 5,072 (40,000 → 45,072); +1,913 and +3,418 also paid as promised.
- Desktop Trade's three columns work when they are full: crates with profit, city and time at a glance; the paper bill with a small chart and three sell-at choices; one brass "Buy & sell".
- The HQ harbour scene and the fleet pictures are attractive, and the day and night tint is lovely.
- The Level-up card (gold ring, rays, "Reputation +20") is a real reward moment. It just needs better timing.
- The Map answers a send with "Under way to Porto." and a drawn course at once.
- No sideways scroll, and nothing under 13 px seen.
