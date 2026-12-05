# Phone review, byeharu-voyage main @ 0208b5ad, 2026-12-06

**Setup.** This ran against the build already served at localhost:4173, headless Chromium, 390x844, with a quick look at 320x700. The world was `corpWorld({courses, home, clear})`, which has production's switches lit (Land, HQ board, fleet jobs, sea courses). It started as a fresh company with no welcome mark: one barca, Gaivota, at Lisbon with 40,000 coin.

**How I drove it.** A throwaway spec (`tests/zzreview-phone-launch.spec.ts`, now deleted; `git status` is clean) booted the world and kept the browser open on a CDP port. I then drove it step by step with `drive.mjs` and `steps/*.mjs` in this folder. For each press I timed the first change on screen.

**Every press answered within 70 ms**, except pressing the "Levels" heading on You, which is not a control (about 408 ms, nothing happened). So nothing below is about slow answers. The problems are what the answers say and where they appear.

**Screenshots** are in `C:\Users\gkwng\AppData\Local\Temp\claude\s\250137174249\scratchpad\review-phone\shots\`.

**Status labels.** CONFIRMED means I reproduced it at least twice. SEEN ONCE means I saw it once. Where a cause is given, I checked it in the source; otherwise it says "not checked".

## Findings, most harmful first

1. **A trip the game offers is refused, and the screen says it is sailing. CONFIRMED (3 times).**
   - **Steps:** Trade at Agadir, then Almonds, then choose "Sale +201 · 8m", then **Buy & sell**. (The same happened with Sail & sell to Sale.)
   - **What happens:** The toast says "Sailing to Sale · Profit +201 (est.)" and the 187 almonds are bought. The ship never leaves.
   - The only sign is inside the Orders fold: "Sail Sale · refused". The reason, "Gaivota: the course touches land near 33.00°, -9.25° (segment 2). The rest was cancelled.", appeared only after I pressed Clear all (see finding 3).
   - The player is left holding cargo and no trip, the toast was wrong, and the reason is in coordinates.
   - **Shots:** 41b-after.png, 46-orders-2nd.png, 48c-after.png.
   - **Fix:**
     - Never offer a sale city the server cannot reach. The trade board's sell choices should come from the same course check as the refusal (`E_LAND`, migration ...0441).
     - The toast should wait for the order to be accepted (`src/features/command/buysell/tradeDone.ts`, `Trade.tsx`).
     - A refusal should become a toast in plain words, for example "Can't reach Sale from here. Cargo kept."
     - Whether production also refuses Agadir to Sale: not checked (this was the local image with sea courses lit).

2. **A good you just bought opens on Sell, at Max, with the brass button. One press sells at a loss. CONFIRMED** (in the source, and seen once in play).
   - **Steps:** After Buy & sell (ship still in port), press the Almonds row again.
   - **What happens:** The bill shows "Sell 91.5 … 187 … Loss −1,794" with a big brass **Sell** button. I pressed it.
   - The toast then said "Sold 187 Almonds · Total +16,791": a green plus figure for a sale that lost 1,794.
   - **Shots:** 44b-sale-good-bill.png, 44c-toast.png. History confirms the loss: bought at 99.4, sold at 89.8.
   - **Cause (checked):** `sideOf()` in `src/features/command/buysell/Trade.tsx:556` opens on Sell whenever the good is aboard.
   - **Fix:**
     - Open on Sell only where the sale makes money, or where the ship has no planned sale for it.
     - Make a sale at a loss an outline button with "Sell at a loss".
     - The sold toast should say the profit or loss, not the gross total (`tradeDone.ts`, `doneWords`).

3. **A refusal message sticks around and hides the real reason. CONFIRMED.**
   - **Steps:** Use Sail & buy for a good at the city the ship is already sailing to (finding 4), then make any later trip.
   - **What happens:** The red box at the top of Orders keeps saying "Gaivota: Gaivota already lies there. The rest was cancelled." through later, unrelated refusals.
   - It even stays while she is sailing normally afterwards ("Sailing to Lisbon 12:28" sits under the old error).
   - **Shots:** 40-orders-after-arrival.png, 45-orders.png, 51 text.
   - **Fix:** `src/features/command/Queue.tsx` (`queue-halt`) should show the newest refusal, clear it once a later order works, and show each row's own reason.

4. **"Sail & buy" at the city she is already sailing to is accepted, then dropped. SEEN ONCE.**
   - **Steps:** While sailing to Agadir, Trade (now showing Agadir), then Almonds, then **Sail & buy** with 10 units.
   - **What happens:** The toast says "Sailing to Agadir · Cost 978 (est.)" and the queue becomes "Sell Woollen Cloth / Sail Agadir / Buy Almonds".
   - On arrival: "Sail Agadir refused … already lies there. The rest was cancelled." The almonds were never bought.
   - Also, the bill allowed "196 / 187" in the hold with no warning (06b).
   - **Shots:** 06b-almonds-at-sea.png, 07a-sailbuy-over.png, 11-orders-queue.png, 40-orders-after-arrival.png.
   - **Fix:**
     - In `Trade.tsx` / `Bill.tsx`, a city she is already bound for should queue only Buy, without another Sail.
     - Cap the amount at the free hold, or block it with "Hold full".

5. **The headline money figure says the player is losing money. CONFIRMED.**
   - **What happens:** After one good trip (Woollen Cloth +3,908), HQ shows a big red **−678 / hour** with "Trading −16,269".
   - The Company fold shows "Trading ×5 … −16,341" and has no income line at all.
   - Rank shows "Place 846 of 846 · Profit −16,341".
   - Cargo bought counts as a cost, sales do not show as income, and cargo held is worth nothing. A new player who did everything right is told they are last and bleeding money.
   - **Shots:** 15a-build.png, 19a-hq.png, 55b-rate-page.png, 56-Rank.png.
   - **Fix:**
     - Count trading per finished sale (sold minus bought), or show cargo at cost.
     - Show "In" next to "Out".
     - Files: `src/features/city/board/RateWhy.tsx` and the HQ rate source (`hq-rate-figure`), and `src/features/rank/*`. Whether the server's rate read itself is the cause: not checked.

6. **"Where you are" in the top bar is wrong on Trade. CONFIRMED.**
   - **What happens:**
     - After Buy & sell to Agadir, the top bar, the chips and the goods all switch to "Agadir" while the ship is 13 minutes away.
     - Pressing the Sale chip makes the top bar say "Sale" while she lies at Agadir.
     - After sending her to Lisbon from HQ, Trade still says "Sale".
   - Meanwhile HQ says "Lisbon". The player loses track of where the ship really is.
   - **Shots:** 04b, 48c-after, 51a-trade-after-best, 49-320-trade.
   - **Fix:** The top bar should name the ship's real place ("Gaivota · at sea → Agadir"). The chip only picks the city's prices and should be labelled "Prices: Sale" (`trade-place` / `bar-place`, `src/app/TopBar.tsx`, `Trade.tsx`).

7. **Three clocks disagree about the same voyage. CONFIRMED.**
   - The top bar shows game time (05:28).
   - Trade says "arrives 02:28 · 6m", a real clock time (`formatClock(eta)` in `src/features/command/buysell/TradeStatus.tsx:100`).
   - HQ's row counted down to "due" at 02:23. The ship actually arrived at 02:28.
   - A time that is earlier than the clock above it ("arrives 02:28" under "05:28") reads as a bug.
   - **Shots:** 04b, 19b-hq2.png. Log s37: HQ said "due" at 17:23:19Z; the arrival came at 17:28:42Z.
   - **Fix:**
     - Show only "13m" (time left), never a clock time.
     - HQ's bar uses `world.workers().progress.to` (`src/features/city/corp/workerRows.ts:177`) and should use the same arrival time as Trade. Why the two differ: not checked.

8. **Sending a ship from the Map defaults to "Fight", against "Far stronger · deadly" raiders, with "No guns". CONFIRMED** (in the source, and seen once in play).
   - **Steps:** Map, then a harbour (Porto), then Send fleet, then Gaivota.
   - **What happens:** Above "Send Gaivota" it shows "If attacked: [Fight] Flee Pay · Raiders Far stronger, deadly · Slip Poor · Pay 1,301 · No guns".
   - There is no distance, time, cost or profit, which the design asks for in the Map's order strip.
   - **Shot:** 23a-send-row.png.
   - **Fix:**
     - Default an unarmed fleet to Pay or Flee. The order comes from the server (`src/live/RaidOrder.tsx` shows `now.order`).
     - Put distance, time and cost on the send row (`src/features/map/SendFleet.tsx`).

9. **The Map's harbour panel covers the whole map and still uses the deleted sentences. CONFIRMED.**
   - **What happens:** Pressing a harbour opens a full-screen panel. It shows "Portugal · Home city" (Porto, while the HQ is Lisbon), "No ships here or coming.", "Ends at the anchorage, 23.3 miles offshore.", and "at sea — turns here".
   - b-port.md lists exactly this panel and these sentences as deleted. "HQ here" next to Send does not say what it does or what it costs.
   - **Shots:** 21a-map-porto.png, 22a-sendfleet.png.
   - **Fix:** Build the fixed order strip under the chart that b-port.md describes (`src/features/map/CityHarbour.tsx`, `SendFleet.tsx`, `VoyageTray.tsx`).

10. **Folds open below the screen, so a press looks like it did nothing. CONFIRMED** (Orders, New fleet).
    - **What happens:** Orders at the foot of Trade opens its fold at y=795 of 844, behind the tab bar; only the chevron flips. New fleet on Fleets does the same.
    - **Shots:** 08-orders.png, 13a-newfleet.png.
    - **Fix:** After a fold opens, scroll it into view (`Fold` in `src/components/ui`, used by `command-queue`, `fleet-new`).

11. **Pressing HQ's best move sends the ship somewhere else, as far as the screen says. SEEN ONCE.**
    - **Steps:** HQ best move "Almonds to Pustozersk +4,869", then **Send Gaivota**.
    - **What happens:** No toast. The row now says "Gaivota · Sailing · Lisbon". The queue shows Sail Porto, Sail Torshavn, Sail Pustozersk.
    - The player thinks the press went wrong.
    - **Shot:** 50c-3s.png.
    - **Fix:** Give a toast ("Gaivota sails for Pustozersk via Lisbon, 1h29m"), and make the row name the final destination (`src/features/city/corp/WorkerRow.tsx`, `actionWord`; `hq-best-go`).

12. **The HQ best-move paper turns into "Next · Purse 23,731" while the only ship is away. CONFIRMED.**
    - **What happens:** The paper shows a map labelled "Lisbon / Lisbon" and a brass "Market" button. The main panel has no move and no reason.
    - **Shots:** 19b-hq2.png, 31b-party-3s.png.
    - **Fix:** Show "Gaivota is at sea · back in 9m", or the next move once she lands (`hq-best-next`, `src/features/city/board/*`).

13. **The second-ship cost does not add up. CONFIRMED.**
    - **What happens:**
      - The Port's Build list says "Barca 15,000 · Labour".
      - Its tray says "Order · 52,000 · Short 28,269" ("First-ship fee 34,270").
      - "Build" is greyed out next to "Ready 0 / 4" and materials to fetch from Portsmouth, La Rochelle, Bergen and Funchal.
    - Fleets → New fleet says "A fleet needs 2 ships · you have 1", and Fleets' Room says "Fleets 1 / 2".
    - The level card said "Trading 3: +1 fleet", which the player cannot use.
    - **Shots:** 16b-yard2.png, 17a-barca.png, 14a-newfleet-open.png.
    - **Fix:**
      - Show the price a player actually pays on the list (`port-yard`, `src/features/city/*yard*`).
      - Say "Order a ship for 52,000 (you have 23,731)".
      - Explain "needs 2 ships" or drop it (`src/features/fleets/NewFleet.tsx`).

14. **The level card covers the arrival card, the best reward moment. CONFIRMED** (two arrivals with level-ups).
    - **What happens:** On arriving at Agadir, "Exploration 2" (centred) sits on top of "Arrived at Agadir · Sold 207 Woollen Cloth · Profit +3,908". The same +20 Reputation is said twice.
    - **Shots:** 38a-arrival-58.png, 04b, 41b.
    - **Fix:** Show the level as a line inside the arrival card, or queue it after (`src/app/LevelUpCard.tsx` `top-1/2`, `src/app/ArrivalCard.tsx`).

15. **The Assign fold for the Land party is cramped and does not confirm. CONFIRMED.**
    - **What happens:**
      - The job cards are cut off by a sticky footer, with an empty dark band between them.
      - Assign stays greyed with no hint until a job is picked.
      - Afterwards there is no toast, and the row says "Loading" while Land says "Marching" / "Digging".
      - The jobs show only "XP / h" and "5.5 goods / h", never coin.
    - **Shots:** 31b-party-3s.png, 32b-assign-iron.png, 33b-assign-3s.png, 34a-land.png.
    - **Fix:**
      - Remove the sticky foot inside the fold (`src/features/city/corp/assignParts.tsx`, `corp-assign-foot`).
      - Preselect the best job.
      - Toast "Party sent to dig Iron".
      - Use Land's state word on HQ (`workerRows.ts`, the berth "loading" for party).

16. **At 320 px the Party row breaks into one letter per line. SEEN ONCE** (at 390 it is already squeezed: "Iron · / Iberia").
    - **What happens:** "Ir / on / · / Ib / er / ia".
    - **Shots:** 49-320-hq2.png, 55b-rate-page.png.
    - **Fix:** In `WorkerRow.tsx`, put the "5.5 goods / h · 299 XP / h" figures under the name, not in the right column.

17. **The Collect button is brass while there is nothing to collect. SEEN ONCE.**
    - **Steps:** Land with "To collect 0", press **Collect**.
    - **What happens:** Nothing visible.
    - **Shot:** 35a-collect0.png.
    - **Fix:** Grey it out with "Nothing yet" (`src/features/land/*`).

18. **The Trade row shows "Sell —" for a good the bill says sells for 101. CONFIRMED.**
    - **What happens:** "Woollen Cloth · Sell — · On board 207", but the bill shows "Sell 101 Agadir". Almonds at Sale behave the same.
    - **Shots:** 05b-woollen-open.png, 06-woollen-reopen.png, 48c-after.png.
    - **Fix:** The row should use the same bid as the bill (`Trade.tsx` ~line 619, `trade-good-sale`; `row.sell` is null where the city "still bids").

19. **Hold figures mix units and tons. CONFIRMED.**
    - **What happens:** The amount shows "207" next to "186 / 187"; the sell bill shows "207" next to "0 / 187"; the Orders cargo shows "Woollen Cloth 207 … Total 186.3 tons".
    - **Shots:** 03-trade-after-start.png, 06-woollen-reopen.png.
    - **Fix:** Label them ("207 bales · 186 t of 187 t") in `Bill.tsx` (`bill-hold`).

20. **Unexplained numbers and jargon on the first screens. CONFIRMED.**
    - "Prices 22:57": a countdown with no label (`src/features/command/PricesClock.tsx`).
    - "Trading 2 → Routes +1", "Trading 3 → +1 fleet", "Reputation 0", "Invest · Trading 5", "Day cap 0 / 600".
    - "Accounting / Haggling / Wholesale / Negotiation 0/5", with no way to raise them.
    - "Supplies 15.0 days" next to "Food & water 0.0 tons".
    - "Seamanship or Command level 0 / 1" next to "+ Ships each 10,000".
    - "+71.0" money with a decimal.
    - **Shots:** 03d, 10-orders-scrolled.png, 12a-fleets.png, 25a-you.png.
    - **Fix:** One short "what this does" per figure, and drop the decimals on coin.

21. **The levels grid on You is 12 icons with numbers and no names. SEEN ONCE.**
    - **Shot:** 25b-you2.png.
    - The "Levels" heading has a chevron but is not pressable; only the grid is a link (`you-levels`).
    - On the Levels page, "Next +20" does not say what earns it.
    - **Fix:** Put names under the icons, and make the heading row the link (`src/features/you/*`).

22. **The Orders fold uses navy cards with rows, and its cancel × buttons float. SEEN ONCE.**
    - **What happens:** The "×" sits under the text at different heights; the Ship card and skill cards are the "navy cards" b-port.md deletes.
    - **Shots:** 11-orders-queue.png, 10-orders-scrolled.png.
    - **Fix:** `src/features/command/Queue.tsx`, and the `buy-ship` block.

23. **The Port Build tray is a bottom sheet that covers the tab bar, with top-down hull drawings.** b-port.md says nothing covers the tab bar, and hulls are side-view. SEEN ONCE.
    - Escape does close it.
    - **Shot:** 17a-barca.png.
    - **Fix:** `yard-tray` (`src/features/city/*yard*`).

24. **The welcome card shows only on Trade, and covers the first bill. SEEN ONCE.**
    - A new player who arrives on HQ (/city) never sees it. On Trade it covers the bill it tells you to use ("press a good's green line, then Buy & sell").
    - **Shots:** 01-first-open.png, 02-trade-first.png.
    - **Cause (checked):** `src/app/WelcomeCard.tsx:66` shows it only on `/command`.
    - **Fix:** Show it on the first tab opened, and place it so the first good's "Buy & sell" stays visible.

25. **Stats → News is a developer changelog.** For example: "A fleet on the Best run waits less for slow prices", "Assign shows a fleet's work sooner…". It also says "Blockade of Mokpo" while another line says "Only Europe is open". SEEN ONCE.
    - **Shot:** 56-Stats.png.
    - **Fix:** Keep player news separate from patch notes (`src/features/stats/*`).

**Not checked:** sign-in and founding (this was a local build), and the While-away card. I faked a 40-minute-old seen mark and a visibilitychange, and the card still did not appear; cause not checked.

## Good, keep it

- **Every press answers at once** (20 to 70 ms).
- **HQ's first screen:** the harbour picture with plates, the Best move paper with its small chart, "+1,932 · 55s · Cost", and one brass "Send Gaivota". A clear first action.
- **The Trade bill:** the chart, three sale choices with profit and time, the stepper with Max, and Cost / Sells / Profit / Time in four figures.
- **The arrival card** ("Arrived at Agadir · Sold 207 Woollen Cloth · Profit +3,908 · New port") is a real reward. It stays 20 s and has a Trade button.
- **History** is plain and honest: "Gaivota bought 187 Almonds at 98.7 each. −18,455".
- **The Levels page** names each skill, its next perk, and the tab where you earn it.
- **Fleets' ship card:** the side-view picture, the Lisbon → Agadir bar with 11m, and the hold / hull / supplies bars.
- **Codex goods list** with search, Kind and Rarity filters.
- **No sideways scroll** at 320 on HQ, Fleets or Land (the Map's SVG overflows by design).
- **Escape closes** the yard tray, and the toasts are short.
