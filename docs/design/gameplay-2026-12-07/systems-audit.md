# byeharu-voyage: gameplay systems audit (owner row 402, 2026-12-07)

Read-only. Nothing in the repo or on prod was changed. Prod was read at 2026-12-06 17:33-17:50 UTC (gate green: beat 464 ms mean / 2,175 ms p95, database 1,006 MB of 1,500).

## The one finding that outranks the rest

**The game has one active player.** Everything else on prod is the simulated world.

| | Count |
|---|---|
| Companies that are not NPCs | 19 |
| of those, look like test fixtures ("Casa ..." names, no sign-in on record, made 08-30 to 10-25) | 14 (the work queue also notes 14 with no login, 10 of them with probe ids; not checked row by row) |
| of those, human-looking sign-ups (made 10-14 to 10-21, last sign-in 46-53 days ago) | 4. None ever bought or sold: purses are still the 40,000 start (one is 40,115), no experience in any level |
| Active in the last 1 / 7 / 30 days (by orders pressed by hand) | 1 / 1 / 1 (the same company) |
| New companies in the last 7 / 30 days | 0 / 0 |
| NPC companies | 1,447 (869 merchant houses, 885 route fleets, 377 cargo ships, 121 pirate ships, 85 navy ships; 1,648 ships) |

So "what do players do" is "what does one company do", and every usage figure below is that one company's. The four people who did try the game left before their first trade. A "proper game" plan therefore has two halves: make the first hour work for a stranger, and stop building depth nobody reaches.

## 1. The game as it is

### 1.1 Size
- 508 migrations, 255 tables in `public`, 746 knobs in `world_config`, 94 on/off switches of which **91 are on**. The three that are off: `land_works_are_no_fleets`, `pirate_strike_from_port`, `ship_stores_separate`.
- The client has about 20 routes (`src/app/App.tsx`): Command, Fleets, Map, City, Land, Stats, Ledger, Rank, Lanes, Compendium, You, Levels, Logbook, Profile.
- Players are held to Europe (`seas_open_rung` = 1) while the world simulates 254 harbours.

### 1.2 Systems map (all lit unless said; "used" = by the one active company, last 7 days unless said)

| System | What it is on the server | Feeds / needs | Used? |
|---|---|---|---|
| **Trade** (buy, sell, price impact, 15-minute repricing, tax, buy tax, port fee) | `orders`, `port_goods`, `trade_daily`, `ledger` | Needs a ship in port. Feeds coin, Trading level, Reputation, city purses | **Yes, the whole game today:** 30 buys (1,120,675), 30 sells (1,993,952) |
| **Bargain** (10 tries, 5% each) | `haggle_daily`; two knob families live side by side (`bargain_*` and the older `haggle_*`) | Negotiation level | 17 tries, 1 win recorded in the level book |
| **Voyage** (provisions, crew, sea days, happenings) | `voyages`, `voyage_events` | Needs food, water, crew. Feeds Supplies / Weather levels | 79 trips, average 611 nm, **16 real minutes each**. 205 of 214 sea days were "clear" |
| **Sea choices** (storm / sail / wreck cards mid-trip) | `sea_choices` | Stake in coin | 17 offered, **17 settled by default, none answered** |
| **Pirates, raids, navy, bounties, tick combat** | `battles` (5,648 raids kept; the table keeps about 48 hours), `pirate_ships`, `navy_ships`, `fleet_raid_orders` | Coin moves as ransom and loot | 6 battles, 5 ransoms. Her raid order is PAY. Every other raid is NPC against NPC. Three fight engines exist (the old voyage fight, battles / tick fight, rounds) |
| **Fleet jobs / Assign** (the AFK half of the spec; they replaced standing routes, whose tables, doors and client files remain) | `fleet_jobs`, `standing_routes`, `standing_route_laps` | Management level | **1 job ("best"), 1 run ever. 0 route laps by any player.** NPC houses run 774 routes (111 more laid up) |
| **Levels** (16 by doing, 113 perks; beside them the older Academy skills with a study queue, and captain and ship experience) | `level_xp`, `level_book`, `level_perks` | Opens fleet room, seas, perks | 13 level-ups in 7 days. Mining 15,900 experience from 8 entries; Management 395 from 79 sailings |
| **Reputation** (20 kinds) | `reputation_balance`, `reputation_book` | Spent on captain skills, HQs | Balance 4,013: 2,100 from level-ups, 901 sales, 462 miles, 250 landfalls |
| **Captains / Inn** | `player_officers`, `captain_xp`, `captain_works`, `captain_seats` | Reputation, Honor | 2 captains (the start). 36 "signed officer" events in 7 days |
| **Yard / hulls / gear** (54 classes, recipes, wear) | `hull_orders`, `hull_recipes`, `fitted_units` | Coin + materials from far ports | **1 hull ordered (Barca, 23,822), not launched. 1 piece of gear fitted. Still 1 fleet, 1 ship after 3.5 months** |
| **Fleet room** (more fleets and ships) | `house_room`; `fleet_max` 2, `fleet_room_levels` [3, 6], `fleet_room_prices` [60,000, 1,000,000] | Levels + coin | 1 room opened (10,000 "SLOT") |
| **Land** (50 sites: mine, wood, smith, raids, expedition) | `land_parties`, `land_actions` | Captain, crew, stores. Feeds Mining etc. | 1 party, digging coal on repeat |
| **Rounds: sea combat / sea expedition / land expedition, ammo, wrecks, artifacts, Honor Badge** (spec R3-R5) | `round_runs`, `fleet_artifacts`, `honor_balance` | Combat level, ammo | **0 live runs (15 ever, probes included). 0 artifacts. 0 Honor holders** |
| **Requests / contracts** (four boards: city and hold requests, courier contracts, player buy orders, the first-voyages chain) | `trade_contracts` (city and hold size), `courier_contracts`, `market_requests` | City purses pay the premium | **Kept rows: 3,124 expired, 1,145 open (423 M coin of premium on offer), 1 ever taken. Couriers: 528 lapsed, 0 carried. Market requests: 0.** NPCs delivered 46 since 12-04 |
| **City treasuries, investment, shares, hourly dividends** | `port_treasury`, `city_shares`, `treasury_flows` | Coin in, dividend out | She holds 79 shares in 2 cities (828,394 paid), 75,128 dividend in 7 days (about 9% a week) |
| **Premium goods** (3-5 times in one city) | `premium_made` | HQ forge + recipes | 0 made |
| **HQ cities, HQ board, restart** | `company_hqs`, `hq_steps` (figures set by default, the owner's to confirm) | Total level, coin, Reputation | 1 HQ each. 0 restarts |
| **Nation race, influence, regard, mayor** | `nation_race_book`, `port_influence`, `house_regard` | Trade and gifts | 7 race rows, 2 influence rows, 1 regard row |
| **Armada, attack other fleets, raid companies, insurance, capital gifts, first voyages** | `armadas`, `insured_voyages`, `capital_gifts`, `first_voyages` | | **All 0 for players.** First voyages has paid nobody: no company has been founded since it was lit on 11-23 |
| **Logbook / codex** | `logbook` | Reputation once | 80 entries (75 harbours, 27 goods, 21 hulls) |
| **Stats, history, news, rank** | `stats_*`, `history_*`, `world_news` | Read-only | Not measured (no read log exists) |

### 1.3 Her week in coin (ledger, 7 days)

| In | | Out | |
|---|---|---|---|
| Sales | 1,993,952 | Purchases | 1,120,675 |
| Dividends | 75,128 | **Ransom to pirates** | **190,254** |
| | | Port fees | 98,202 |
| | | Sea-choice losses | 25,000 |
| | | Hull order | 23,822 |
| | | Fleet room | 10,000 |
| | | Tax | 6,041 |
| | | Wages | 2,515 |
| | | Provisions | 351 |
| **Total in** | **2,069,080** | **Total out** | **1,476,860** |

Net +592,220 in a week from one small ship. Trade margin: 873,277 on 1,120,675 bought (78%).

### 1.4 The world's coin (closed economy; `history_world_day`)

| Holder | 11-29 | 12-06 | Share now |
|---|---|---|---|
| Cities | 24.82 bn | 25.32 bn | 72% |
| Merchant houses | 9.21 bn | 8.66 bn | 24% |
| Set aside | 1.32 bn | 1.39 bn | 4% |
| All players | 1.28 M | 1.24 M (1.87 M counting all 19 companies now) | 0.005% |

Merchants lose about 79 M a day (6% in the week); cities gain about 72 M a day. 66.6% of merchant laps in the last day lost money (`stats_merchants`), though the laps net +52 M a day in total. 41 houses are broke; 171 gifts (6.5 M) were paid to keep houses alive in the stats window.

### 1.5 Refusals (7 days)
- **Her:** 1 of 167 hand orders refused (`E_LEG_TOO_FAR`): 0.6%.
- **NPC orders still kept in the table (about the last 6 hours):** sells 700 done against 762 skipped `E_PRICE_LIMIT` and 130 `E_NO_CARGO`; buys 608 done against 636 `E_HOLD_FULL`, 134 `E_PRICE_LIMIT`, 21 `E_INSUFFICIENT_FUNDS`. More than half of merchant trade orders do nothing.
- **Not measurable:** presses refused before they become an order (most client refusals) are logged nowhere.

### 1.6 What could not be measured
- NPC orders, events and ledger rows are compacted after about 6 hours (into one `NPC_CARRIED` row), battles after about 48 hours, and `treasury_flows` holds only the last hour. NPC figures above are ratios over what is kept, not 7-day totals.
- Why merchants lose 79 M a day while their laps earn 52 M was not traced (likely share purchases and donations into cities: NPC houses hold 2.94 bn of city shares; **not verified**).
- No one has looked at the live site signed in (the 12-01 hand-off says there is no test account on prod). I did not play it either; client findings below come from the 12-03 and 12-06 review files.

## 2. Where the design is incoherent, over-built, dead, or fighting itself

1. **A world for a thousand, a player base of one.** 1,447 NPC companies, some 2,800 raids a day, the database at two thirds of its budget and a 2.2 s p95 beat, serving one company that cannot leave Europe. The owner's own complaints about speed (rows 246, 253, 390, 397, 400 "Sell times out") are paid for by this.
2. **The genre law is not the game being played.** Row 112: "make fleet, assign captains, gear them for appropriate trade routes, and run them continuously. you will earn gold afk". Measured: 167 hand orders, 79 hand sailings at 16 minutes each, one job run ever, zero passive laps, one ship. The idle game exists only for the NPCs.
3. **Growth is walled.** After 3.5 months and with 1.47 M of wealth (641,728 in the purse, 828,394 in shares) she has one ship. The knobs read `fleet_max` 2, `fleet_room_levels` [3, 6], `fleet_room_prices` [60,000, 1,000,000] (how levels and prices combine was not read). A second hull is at least 52,000 plus materials from four far ports (the 12-06 review calls it "a wall"); her one hull order has not launched. Her coin went into city shares instead, which pay about 9% a week for doing nothing (75,128 on 828,394): the best passive income in the game is not a fleet.
4. **The costs the spec wants the player to plan do not matter; the one she cannot plan dominates.** Wages + provisions + tax = 8,907 (1% of trade profit). Ransom alone = 190,254 (22% of trade profit, 53% of every cost that is not a purchase). The spec's "choose the appropriate amount of provision, crew" is a decision worth 0.3% of profit.
5. **Tax is not the spec's tax.** Spec: 0-30% of profit, the main difference between cities. Paid: 6,041 on 873,277 of profit, 0.7% (`tax_rate_default` 0.03).
6. **Choices nobody makes.** Sea choices: 17 of 17 defaulted (they appear a quarter of the way into a 16-minute trip, when nobody is watching). Raid order: only PAY in use. The Map sends with Fight as the default against raiders (12-06 review).
7. **Four request boards, almost no takers.** City requests, hold requests, courier contracts, market requests: 3,652 lapsed or expired against 1 taken by a player and 46 by NPCs; 423 M of premium sits on offer. This is the spec's "mission" trade and it is the best ready-made guide for a new player, and it is invisible.
8. **Too many meters.** A company carries: coin, 16 levels and a total level, Reputation, Honor Badge, goods mastery per good, ship experience, captain experience and captain work levels, captain grades, shares and accrued dividend, port influence, house regard, nation-race points, promotion points, logbook counts, and a `company_level` column that is 1 for everyone. The owner's law (row 47, 350) is "just tell me what i have, and what is required".
9. **Level pace is uneven by two orders of magnitude.** Mining: 15,900 experience in 8 entries (about level 54 on its curve). Management: 395 from 79 sailings. Sea levels have a 300-a-day cap; the land levels have none.
10. **The NPC economy fights itself.** Two thirds of merchant laps lose; more than half of their trade orders are refused by their own price limits or a full hold; coin drains from the houses that trade to cities that hoard (72% of all coin). Owner row 142 (unprofitable NPC routes) was raised three times and is not done.
11. **Layers left behind** (from the migrations; which tables are truly empty on prod was not verified). Standing routes beside fleet jobs. Academy skills beside levels-by-doing. Haggle (3 a day) beside bargain (10 times 5%). Influence beside the nation race. Three fight engines plus armada, convoy and player attack. Fame, Reputation, Honor, regard, influence and race points: six standing meters. `hq_perks` and `city_production` are read by no rule. A `/command` route kept after Command was "removed" (row 249). Eight changes of direction (simulator, AFK strategy, stock desk, remaster, HQ corp, spec, renewal) each left a layer.
12. **Built to the spec, lit, and unreached.** Rounds, ammo, wrecks, artifacts, Honor Badge, premium goods, armada, HQ cities: all on, none used, and several wait on numbers only the owner sets (HQ steps, captain 3+ prices, sea asks, buy tax size, premium purses).
13. **The game cannot see its own players.** No last-seen, no funnel, no log of refused presses. The four lost sign-ups left no trace of where they stopped.

## 3. The top 12 changes, ranked by impact over effort

Laws respected throughout: short words and figures (47, 202, 350); no press restructures the page (28); no invented sinks (152); no excess coin, closed economy (212); no best-city list (229); no quests or guide text yet (311); Europe only (393); numbers marked as the owner's stay the owner's (spec R2).

| # | Change | Kind | Why (evidence) | Effort |
|---|---|---|---|---|
| 1 | **A test account on prod and a headless "new company" run, every day.** Founds nothing new: one standing account, replayed from Restart. Records presses and seconds to the first profitable sale. | ops | Nobody has ever seen prod signed in; 4 of 4 sign-ups never traded | days |
| 2 | **First cargo, not first quest.** A new company's ship starts loaded with one local good, and the Trade page opens on the one nearby city request it can fill (figures only: pays, distance, time). Three presses to the first profit. | server (small) + client | 4 of 4 left before a trade; 423 M of request premium unclaimed; `first_voyages` has never paid | 1 slice |
| 3 | **"Repeat" on the bill.** After a profitable trip the bill offers one button that turns that trip into a passive job, with buy-under and sell-over filled in from the trip's prices. | client + small server | 0 passive laps, 79 hand sailings; law 112 | 1 slice |
| 4 | **The second ship in the first two hours, the second fleet in the first two days.** The yard sells a starter hull for coin alone (the yard buys the materials from city stock, so no coin is made). The owner sets the fleet-room figures; the measure is the time, not the price. Dividend yield comes down to below what a passive fleet earns (owner's figure). | knobs + small server | One ship after 3.5 months and 1.47 M of wealth | 1-2 slices |
| 5 | **Answer sea choices before leaving.** One standing answer per fleet per kind (as the raid order is), shown on the Go sheet with its cost; the card on arrival says what happened. | server (small) + client | 17 of 17 defaulted | 1 slice |
| 6 | **Rebalance what a trip costs** (owner sets the figures; proposal): ransom share down, wages and provisions up until planned costs are about 10% of profit and a ransom is about one trip's profit at worst; guns and escorts show their saving in coin on the Go sheet. | knobs | Ransom 190,254 against 8,907 of planned costs | knobs + 30-minute checks |
| 7 | **Real city tax.** Spread city tax across the spec's 0-30% on profit, halved at home and at an HQ, shown before the press. Gives a reason to choose where to sell without a best-city list. | knobs | 0.7% effective | knobs |
| 8 | **One Requests board.** City, hold and courier requests in one list at the port she is in, sized to her hold, with pay and Reputation. Retire market requests (0 rows). | server (medium) + client | 3,652 lapsed against 1 taken | 2 slices |
| 9 | **One progress page: have / need.** Total level, the next three unlocks with what each needs, and nothing else. Level the land curves against the sea ones (a day cap or a tenth of the experience). Drop `company_level` from every read. | client + knobs | 15+ meters; mining 40 times faster than Management | 1-2 slices |
| 10 | **Shrink the simulation to the open seas.** While `seas_open_rung` is 1, houses outside Europe stop sailing and their ports reprice from a table; raids nobody can see are not fought round by round. | server (large) | 1,447 NPC companies for 1 player; p95 beat 2.2 s; database 1,006 MB | 2-3 slices, each with a load statement |
| 11 | **Mend the merchants** (row 142): a house does not sail to a sale its own limit will refuse; a losing lap changes route; find and close the 79 M a day drain to the cities, and let cities spend through requests. | server (medium) | 66.6% losing laps; over half of orders refused; 72% of coin idle in cities | 2 slices |
| 12 | **A daily funnel line and a hide rule.** One small rollup: sign-ups, first trade, back on day 1 and day 7, presses refused by code. Then: a system no player touched in 14 days leaves the menus until its level opens it (`level_unlocks` exists). Retire the superseded layers (standing routes, Academy skills, haggle) in a later clean-up. | server (small) + client | No way to measure "proper" today; 12 lit systems with zero use | 1 slice + clean-up |

Not in the twelve, on purpose: more spec depth (sea asks, more captains, special gear). It is built or designed already and nobody reaches it.

## 4. Proposed plan: three phases

**Phase 1 (1-2 weeks): a stranger's first hour.** Changes 1, 2, 3, 5 and the open rows 398-401 (the bill shows bought / sold / earned; no Sell at sea; Sell does not time out).
- A new company makes its first profitable sale in under 5 minutes and 6 presses (the daily headless run proves it).
- No press goes unanswered for more than 2 seconds on prod.
- At least half of sea choices are answered by the player.
- The funnel line (change 12, first half) exists, so phase 2 can be judged.

**Phase 2 (2-3 weeks): growth and the AFK loop.** Changes 4, 6, 7, 8, 9.
- Second ship inside 2 hours of play; second fleet inside 2 days.
- At least 70% of a week's trade income comes from passive jobs.
- Planned costs (wages, provisions, tax, fees) are 10-20% of trade profit; ransom is below them.
- Players take at least 30% of the requests posted in a port they are docked at.
- One page answers "what do I have, what do I need".

**Phase 3 (2-3 weeks): a world sized to its players, then people.** Changes 10, 11, 12 (hide rule and clean-up), then invite 5-10 outside testers.
- Beat p95 under 1 second; database under 800 MB.
- Losing merchant laps under 35%; merchants' total purse flat within 1% a week.
- Every system in the menus was used by a player in the last 14 days.
- Of the invited testers, at least half make a first trade and a third return on day 7. Only then build further spec depth, starting with whichever of rounds / expeditions the testers ask for.

**For the owner to decide** (nothing here touches a knob): the figures in changes 4, 6 and 7 (fleet room, hull price, dividend yield, ransom, wages, tax); whether the 14 "Casa" fixture companies may be retired from prod; whether NPCs outside Europe may be stilled while Europe-only holds.

## Method
Six read-only files beyond the gate, each one statement inside `begin transaction read only`: table sizes and switches, column names (catalog), the 19 companies, orders / events / ledger by kind over 7 days, system usage and money holders, the knob table. No volatile function, no EXPLAIN. Files and raw answers are in this folder (`q1`, `q2`, `qa`, `qb`, `qd`, `qk`).
