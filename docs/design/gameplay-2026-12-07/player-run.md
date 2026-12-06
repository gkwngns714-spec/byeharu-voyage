# Gameplay run, 2026-12-07 (a new player, then a returning one)

## Verdict

The first five minutes are good. After that the game is neither a working idle game nor an interesting active one.
- **Active play** collapses into one move: a 1-minute hop between Lisbon and Setubal, repeated. It pays about 40,000 an hour; nothing else comes close.
- **Idle play** broke both times I left it: once stalled 20 minutes in on one missing crewman, once wrecked after 160 minutes.
- **The first goal (second ship) made my company weaker**, then led into a state where every Buy & sell took my money and did not sail.

## How I played, and what that limits

- **Build:** the existing `dist`, which is commit `10de069` (#935). It does not have #931 slice 4, #937, 0546 or 0547. Desktop 1440x900, English, headless.
- **World:** the in-browser local world, not production. I patched the world image (`patch.sql`):
  - Switches lit as `docs/WORK_QUEUE.md` records them for production. I did not read production.
  - Left dark: `sea_conditions_bite`, `economy_closed`, `npc_traders_enabled`, the convoy switches, `npc_refits_enabled`, `city_wants`, `influence_enabled`, `captain_places_enabled`.
  - Every city purse set to 50,000,000, with a matching daybook row.
  - A cron stand-in that plays production's jobs at their own cadence: arrivals, fleet jobs, contracts, pirates, navy, battles, city, country race.
- **No balance figure was changed.** Voyages, prices, costs and odds are the build's own.
- **Time:** I fast-forwarded the browser clock a minute at a time. "Real minutes" below are game-clock minutes a player would wait. One game day is one real hour.
- **Limits:**
  - Raid rates and prices can differ from production, because the local world has fewer NPC ships.
  - Fights resolved while the clock jumped, so I never saw the battle screen.
  - My script takes about 3 minutes per 1-minute hop; a person would be faster.
  - My cron stand-in broke p1's world for about an hour (0:35 to 1:35: every read failed with a stack error, the job did not run). I repaired it with SQL on the stored world (`fix1.sql`, `fix2.sql`); p1's progress was kept. p2 ran on the corrected image from the start. Nothing in the findings rests on that hour.
- **Language:** with the PC's Korean browser locale the first boot was mostly Korean with English words mixed in (Hold, Crew, Idle, Prices, Details). `src/lib/i18n/locale.ts` on main still picks Korean for a Korean browser. I played in English.
- **Two companies:** p1 followed the game's own goals. p2 skipped the yard and saved money.

## 1. Timeline

### p1: following the goals

| Real time | What happened | Figures |
|---|---|---|
| 0:00 | Founded at Lisbon with one Barca. The card says "Second ship · 40,000 / 52,000. First: pick a good, then press Buy & sell." | Purse 40,000, hold 183, crew 8/21 |
| 0:00 | The pre-picked good is Woollen Cloth to Famagusta. Beside it: Black Pepper to Setubal. | Famagusta +4,057 in 1h04m; Setubal +3,002 in 1m |
| 0:02 | First trade, pepper to Setubal. The arrival card shows Discovered Setubal, Sold 158 Black Pepper, Mastery 2, Exploration 2, Trading 2. | +3,002 in one minute |
| 0:05 | Tutorial row "Voyage 1/5: Deliver 60 Olives to Venice · Buy at Palermo". It names a different delivery on every look. | +2,000 for 41m |
| 0:05-0:30 | Ten 1-minute hops, Lisbon and Setubal. | 43,002 to 59,672; Trading 2 to 6 |
| 0:32 | HQ's Best move is now "Second ship · 30m · 48,553 · Build". I pressed it. The paper did not change for the 6 s I watched, and Build was still offered. | Purse 59,672 to 11,119 |
| 0:35-1:40 | Assigned "Trade near Lisbon". It ran. | 5,860 to 11,170 in 30 min |
| 1:40 | The yard says "On order · Barca · Ready · No fleet here". HQ said nothing; only the goal card on Trade said "Barca ready". | |
| 1:45 | Stopped the job and pressed Best move. It was a courier contract, Hoorn to Plymouth: 24 min empty to Hoorn, then 9 min. | Collateral 20,902 of 23,020; reward +1,625 |
| 2:20-2:40 | Sailed home, 754 miles. Launch is disabled until a ship name is typed. | Trip cost 27 coins |
| 2:40 | Fleet is now 2 ships. Crew shows 7/42 in red, and every trip takes three times as long. Nothing says why. | Setubal 59s to 3m; Porto 4m to 11m |
| 2:45 | Inn: hired 10 crew, a captain, supplies. No "hired" message for the captain. | 1,000 + 3,100 + 170 |
| 2:50 | **Four Buy & sell presses in a row bought cargo and did not sail.** The refusal was "Crew 7 / 8" on the flagship; the 10 men had gone to the new ship. | Purse 20,366 to 33; one crewman costs 100 |
| 3:05 | Sold cloth back at a small loss, hired 1 man, sailed one hop. | |
| 3:10 | Pirates raided on that 46-mile hop ("we threw them back"). One man lost per ship: flagship 7/8 again. Three more Buy & sells bought and were refused. | Purse down to 721 |
| 3:20 | Hired 1 man, assigned "Trade near Lisbon", left for 8 hours. | |
| 3:40 | The job stalled at "Hire crew 100" and stayed stalled. | Purse flat at 13,746 |
| +9 h | Came back. No summary on landing. HQ still shows a green "+1,472 / hour". Best move offers a 53m trip she cannot sail. The While away card listed the same four sales twice. | While away +2,576; party brought 24 Timber; Woodcutting level 35 |

### p2: saving instead of building

| Real time | What happened | Figures |
|---|---|---|
| 0:00-1:10 | 17 short hops around Lisbon, Setubal, Sanlucar, Tangier, Ceuta. | 40,000 to 61,220; Trading 9 |
| | Two raids on the way. Hull fell with no warning. | Ransom 3,254, plunder 1,674; hull 100% to 54% |
| 1:10 | Fleets: "Buy Fleets 60,000" buys only room. "A fleet needs 2 ships · you have 1". | A second fleet costs about 100,000 to 110,000 in all |
| 1:15 | Sanlucar: "No build or repair". Nothing says where to repair. | |
| 1:20-2:30 | Expedition, North Atlantic. The sheet showed "Earned 0" throughout. Paid only on "Come home". | 4 rounds in 70 min; Gold 2,968, Reputation 8 |
| 2:45-5:25 | "Best run" job, left alone. | 63,504 to 96,206 in 160 min (about 12,300 an hour) |
| 5:25 | The ship was a wreck (hull 0), towed to Cadiz. Rank Shipmaster 5/11. | Tow 4,082, repair 730 |

### p2's books, 31 voyages

| Line | Coins | Share of trade margin |
|---|---|---|
| Trade margin (sales less purchases) | 85,109 | 100% |
| Pirates (6 raids on 31 voyages) | −19,438 | 22.8% |
| Tax | −10,751 | 12.6% |
| Tow | −4,082 | 4.8% |
| Wages | −592 | 0.7% |
| Supplies | −90 | 0.1% |

### What each activity paid, per real hour

| Activity | Coins per real hour | Note |
|---|---|---|
| 1-minute hops by hand | about 40,000 | 16,670 in 25 min, p1 |
| Best run job, 60,000 capital | about 12,300 | until the wreck |
| Courier contract | about 3,000 | and it locked 91% of the purse |
| First-voyage tutorial delivery | about 2,900 | 2,000 for 41 min |
| Expedition | about 2,500 | nothing shown until home |
| Land party | about 100 | 24 Timber in 9 h, roughly 1,000 coins at the yard's Timber price |

## 2. Top 15 gameplay problems, worst first

1. **An assigned fleet stops by itself, so leaving the game earns nothing.**
   - Evidence: p1's job stalled 20 minutes in on one missing crewman and earned 2,576 in 9 hours. p2's job ran 160 minutes and ended as a wreck. HQ kept showing a green hourly figure both times.
   - Change: a job keeps itself going within a budget the player sets (hire back to minimum crew, restock, repair at the next yard, go home under 40% hull). Assign shows "runs about N hours unattended". Needs server.

2. **The best play is the dullest: the same 1-minute hop.**
   - Evidence: +3,002 in 1 minute against +4,057 in 1h04m on the first screen. Hops paid 40,000 an hour against 12,300 for the best job.
   - Change: profit per hour must rise with distance (the owner's spec says prices grow with distance). A repeated short pair should thin faster and recover slower. Rank everything by profit per hour. Needs economy changes, measured on production first.

3. **Buy & sell takes the money, then the sail is refused.**
   - Evidence: seven times in p1; purse 20,366 to 33, below the 100 one crewman costs. The reason sits in the Orders fold, and Trade keeps offering trips.
   - Change: check the sail before the buy, or undo the buy when the sail is refused. On the client, a fleet that cannot sail shows the reason and the fix where Buy & sell was. Needs server.

4. **The first goal, the second ship, is a trap.**
   - Evidence: it took 48,553 of 59,672. The hull joins the same fleet, arrives with no crew, makes the fleet three times slower, needs a fleet in port and a typed name. The extra hold did not help: valuable goods were capped at 26 to 95 of 183 tons before the hold was full, and the purse then filled 22 of 359 tons.
   - Change: the first milestone should be a second fleet (a second worker), launched crewed and ready, at a price that leaves working capital. Needs economy changes (first-ship fee 31,023, room 60,000).

5. **"Best move" is often a bad move.**
   - Evidence: it ranks by total profit. It offered Safi +7,565 in 53m beside 1-minute hops, and a contract that locked 91% of my purse for +1,625.
   - Change: rank and show coins per hour. Show what a move locks. Never show a move she cannot sail. Mostly the server's ranking.

6. **The money figures disagree and "hour" is never defined.**
   - Evidence: HQ "+820 / hour" turned out to be per game hour (2.5 real minutes). The worker row swung from +19,240 to −22,608 "/ h" because purchases count as losses. The same horses trip was +4,165 on HQ and +1,868 on Trade. Worsted to Ceuta was 23m on Trade and 48m on Fleets.
   - Change: one figure everywhere, realised profit per real hour over the last few hours. Client, plus the server's history for realised profit.

7. **Risk is not a choice.**
   - Evidence: raids hit 6 of 31 voyages, including a 46-mile home hop. The default order was "Fight" with no guns. One lost crewman immobilised a fleet. Yet a total wreck cost only 4,812.
   - Change: show risk on the bill before sending, with real options (a safer slower course, escort, guns, insurance). Keep home waters safe for the first hours. Never let a fight leave a ship one man under minimum. Needs server.

8. **Running costs are chores, not levers.**
   - Evidence: wages and supplies were 0.8% of margin. Hull wear is the one cost that bites, and it is invisible until the wreck.
   - Change: handle crew and supplies automatically. Show hull as "N trips left" and offer repair at arrival. Server for the automatic part.

9. **Too many systems, almost all inert on day one.**
   - Evidence: 107 skills (0 used), 16 levels, Reputation 1,822 with nothing to spend it on that I was pointed to, a country race at all zeros, standings with Japan and Joseon in a Europe-only world, a request for 77,821 Betel Leaf with 239 days left.
   - Change: hide a system until its chapter opens it; remove what Europe cannot reach. Mostly client.

10. **After the first hour there is no stated aim.**
    - Evidence: the goal card went from "Second ship" to "Next: Captain · Ships 2 / 5 · Next: Guard". Rank moved 2/11 to 5/11 without my noticing. Fleet room costs 60,000, then 1,000,000.
    - Change: a visible ladder of about ten chapters, each with one goal, one reward and one new system. Smooth the 60,000 to 1,000,000 step. Economy numbers are the owner's.

11. **The tutorial deliveries are the worst deal on screen.**
    - Evidence: +2,000 for 41m to 1h08m, a new destination each look (Goree, Venice, Ponta Delgada, Cadiz). I never had a reason to do one.
    - Change: five short fixed steps that each teach one thing and pay better than a hop. Needs server (the generator).

12. **While the only ship is away there is nothing to do.**
    - Evidence: HQ's paper becomes "Next · Purse · Market".
    - Change: let the player queue her next trip while she sails, and make the party a real second activity.

13. **Party and expedition rewards are tiny and hidden.**
    - Evidence: the party list shows only "XP / h". 24 Timber came in 9 hours. The expedition showed "Earned 0" for 70 minutes.
    - Change: show the take growing live and its coin value. Let the party gather the yard's materials (the Barca needs 40 Timber) so it ties into the main goal. Yields need server.

14. **Spending money gives no answer.**
    - Evidence, in this build: Build took 48,553 and the paper did not change for the 6 s I watched (a later load showed the best move replaced). The captain hire showed no message. Crew went to the wrong ship unseen.
    - Change: every purchase answers in place with what was bought and what it changed. Client.

15. **Bargaining is ten free rolls on every sale.**
    - Evidence: 34%, then 17%, then 9%; a failed roll cost me nothing I could see. Jobs do not bargain.
    - Change: make failure cost something, or resolve it once from the Negotiation level.

## 3. What is already good and must stay

- **The first trade.** One press, one minute, +3,002, and an arrival card with discovery, profit per good, mastery and two level-ups.
- **HQ as a place**, with one paper for the next move. The paper turning into "Second ship · Build" when affordable is the right idea.
- **The Trade bill:** cost, sells, profit and time for three destinations, and the cargo view listing where each carried good sells.
- **Standing jobs as an idea**, and the one-press "Hire crew 100" / "Repair 730" button on a stuck fleet's row.
- **The refusal sentence:** "Gaivota: Crew 7 / 8. The rest was cancelled. Hire crew".
- **Captains:** a trade bonus by goods kind and a line of character each.
- **The yard sheet:** "Missing: Cordage 0/6 …", where to buy each, and "Plan trip".
- **Forgiving failure:** a wreck is towed and repaired cheaply.
- **The collection pull:** "Iberia 2 / 11", harbours 4 / 254.

## 4. Directions that would make it a proper game

**A. Make "assign and come back" true.**
1. Jobs keep themselves going within a budget (crew, stores, repair, a hull floor).
2. Assign states how long she runs unattended and the expected coins per hour.
3. One honest "while you were away" report on landing: earned, lost, what stopped and why, one press to fix.
4. Check on production how many jobs are stopped now and for what reason (read-only, by the lead).

**B. Rebalance trade so the route is a decision.**
1. Measure profit per hour by distance band and by repeat count (production, read-only).
2. Set the distance premium and the thinning of a repeated pair so that longer trips pay more per hour.
3. Rank and show everything by coins per real hour.

**C. One progression spine, and fix the second-ship trap.**
1. Write the ladder: first trade, crew and captain, second fleet, standing job, guns or escort, second HQ.
2. The second fleet is the first-hour reward: crewed, ready, in its own berth.
3. Hide every system its chapter has not opened yet.
4. The owner sets the prices between 60,000 and 1,000,000.

**D. Make risk a choice with a reward.**
1. Risk on the bill before sending, with a safer slower course.
2. Guns, escort and insurance as early, affordable answers.
3. Home waters safe for a new company.
4. No fight leaves a ship one man short of sailing.
5. Pirate hunting pays enough to be a reason to arm.

**E. One clock and one money figure.**
1. Real time everywhere.
2. Realised profit only; purchases are never shown as losses.

## Not checked

- A second fleet working (needed about 100,000 or more), a second HQ, anything past Europe.
- Combat rounds (the Barca has no guns) and the battle screen.
- Premium goods, shares and dividends, Production, Craft, Gear, the Academy's effect, routes ("Make route"), the country race.
- The phone layout, sign-in and founding (name, country), other players.
- Production's real raid rates, prices and read speeds.
- The HQ fleet timer read 5:11, 1:07, 4:32, 0:27 across 12 minutes of one voyage. This may be my clock stepping; not confirmed.

## Housekeeping

- Preview on 4217 stopped.
- Nothing written or committed in the repo. `git status` shows only `docs/dev-log/2026-11-08-drive-audit/hq-hall-live-gold-1280@2x.png` as modified, which it already was when I started.
- I could not delete the first throwaway browser profile (`profile-new1`, the Korean-locale boot); it is still in the scratch folder.

## Files

Everything is in `C:\Users\gkwng\AppData\Local\Temp\claude\s\250137174249\scratchpad\gameplay-run\`:
- `gameplay-run.md` (this report)
- `patch.sql` (every change to the world image)
- `run.mjs`, `sql.mjs`, `lib.mjs` and the step scripts `s*.mjs`
- `log-short-trips.json`, `log-p2-hops.json`, `log-idle-p1.json`, `log-idle-p2.json`
- `shots\`, the screenshots. The ones worth opening:
  - `001-first-screen.png` and `005-arrived.png`: the first screen and the first reward
  - `015-after-build-press.png`: Build pressed, paper unchanged
  - `040-trade-2-ships.png`: two ships, crew 7 / 42, slower trips
  - `047-after-run-A.png`: cargo bought, sail refused
  - `059-p1-return-hq.png`: back after 9 hours
  - `014-p2-idle-end.png`: the wreck
