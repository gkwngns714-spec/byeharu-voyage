# WORDS — the one vocabulary the game speaks

**Why this file exists.** The owner, 2026-08-22: *"common words — stores? t? kn? what are these"*.
The code answered by spelling "days" and keeping "stores" and "t". The owner, 2026-09-13, on
COMMAND's `54.3 days stores · 9 t free`: *"wtf is this? the wording is too old fashioned. 9t free?
9t free out of what?"* and then *"find similar crappy wordings, and make them new"*. An instruction
said twice means the wrong thing was built (the memory rule of that name), so this file is the
law the client's text is written to, and `docs/UI_DIRECTION.md` §4 defers to it for words.

## Fighting (0327)

Attack, Foe, Loot. Foe reads Weaker, About even, Stronger, Far stronger: a word for the sides, never a forecast. Funds read None, Light, Heavy.
Never "PvP", "affinity", "regard", "raid target". The full list is `docs/WORLD_POWERS.md` section 10.

## The three laws

1. **Plain, modern words.** The player is a person with a phone, not a reader of logbooks. No
   period-nautical: no *she/her* for a ship (a ship is *it*, or its name), no *alongside*, *lies
   at*, *in the roads*, *the quay*, *the shed*, *the house*, *sign on*, *mend*, *lay down*,
   *provision*, *fill the barrels*, *tuns*, *stores*. The test: would the word appear in a modern
   shipping app? If not, it does not appear here.
2. **No number without what it is out of.** A figure that is a SHARE prints its whole beside it:
   `51 / 60 tons`, `12 / 20 crew`, `3 / 6 tries`, never `9 t free`. A figure that is not a share
   (a price, a distance, a count of days) prints its unit spelled: `54 days`, `188 miles`, `4.9
   knots`, `71 🪙 each`. Money carries no letter at all: the currency mark is the COIN, `🪙`,
   spelled once as `COIN` in `src/lib/format/numbers.ts` (owner, 2026-09-18: *"the currency is
   ... i don't like it. d. lets change it, to a coin"*) — `8,180 🪙`, `+600 🪙`, `7 🪙 each`.
3. **One word per thing, spelled in `src/lib/format`.** Units are printed by the formatters
   (`formatTons`, `formatKnots`, `formatMiles`, `formatVoyageDays`, `formatOfTotal`,
   `formatUnitPrice`) and by nothing else; a screen never writes a unit string of its own. A
   noun that names a game concept has one spelling, in the table below.

## The vocabulary

| Concept | Say | Never |
|---|---|---|
| food and water aboard | **supplies** (`54 days of supplies`) | stores, provisions, endurance |
| the act of buying them | **Resupply** | provision, fill the barrels |
| the room a ship or fleet has for goods | **Hold** (`51 / 60 tons`, `Free hold`); what is in it is **cargo** (owner row 406, Leg 6, 2026-12-07: one word per thing, Hold) | cargo space, tuns, room |
| work a fleet or party does by itself, run after run | **Job** (one turn of it is a **run**) (row 406, Leg 6) | work, task |
| the record of what happened (the tab, HQ's list, a job's past runs, a chart of past figures) | **History** (`Money history`) (row 406, Leg 6) | ledger, records, record, log (a fight's **Log** is the fight's own) |
| cargo weight unit | **tons** (`1 ton`, `35 tons`) | t, tuns |
| the player's company | **you** / **your company** | the house, your house |
| creating it | **Start your company** | sign the book, found a house |
| a ship in port | **docked** / **in port** | alongside, lying at, at anchor (at a port) |
| goods on the ship | **on board** (`3 tons on board`) | aboard, stowed |
| a ship at a bare sea point | **anchored** | at anchor (ambiguous with port) |
| the offshore point a port is reached from | **anchorage** | the roads, roadstead |
| a trip | **voyage** | passage |
| distance | **miles** (`188 miles`) | nm, sea miles |
| how far one leg can be (the captain's Navigation, 0188) | a city past it is **Too far**; the figure is **days at sea** at the fleet's speed, and a requirement reads HAVE / NEED (`Too far · leg max 14.2 days · needs Navigation 3`; `Supplies 12.0 / 21.3 days`; `Waves 18 / 24 · Title 2 / 3`; owner 2026-10-19: "make it in simple words"; owner row 202, 2026-10-25: one short line, no sentence; owner 2026-11-15: "just tell me what i have, and what is required") — `reachWords` in `src/features/command/plans/planLines.ts`, the one wording for the plan builder and the best-trade card | reach, her reach, `1,700 nm`, legs of N nm, passage |
| speed | **knots** (`4.9 knots`) | kn |
| the HQ's page for storage, cargo and recipes | **Production** / **생산** (owner, 2026-11-06); its columns are **Storage**, **Cargo**, **Recipes** | Forge as a tab |
| the port's storage building | **storage** (`In storage`) — ONE word for the building, the tab and the act (owner row 87, 2026-09-13: *"there is warehourse and there is store. unify."*) | warehouse, shed, store |
| put cargo in it / take it out | **Put in storage** / **Take on board** (`Put 20 units in storage`) | Store here, Load onto ship, land it, take it aboard |
| the crafting building | **workshop** (tab: **Craft**) | workstation |
| the ship-building building | **build yard** (tab: **Build**; `This port can build up to level 3`) | shipyard, yard, lay down |
| the repairing building | the face is **Repair** (owner row 86, 2026-09-13: *"wtf is shipyard … use easy words"*) | shipyard |
| how badly a ship is hurt | **Damage** (`13% damaged`, the worst ship) | hull (worst ship), hull % |
| build a ship | **Build ship** | lay her down |
| repair | **Repair** (`Repair to 100%`) | mend |
| a fleet whose ships are at 0 and cannot sail (served status UNABLE_TO_SAIL; 0152) | **wrecked** (`Gaivota cannot sail: its ships are wrecked.`) | unable to sail, sunk |
| moving a wrecked fleet to the nearest port that repairs ships (0152) | **Tow** (button `Tow · 146 🪙`; the server's sentence `A tow takes it 49 miles to Lisbon, the nearest port that repairs ships.`; History `Gaivota was towed 49 miles to Lisbon.`) | salvage, haul, rescue |
| hire | **Hire** (`Hire crew`, `Hire Ana for 1,100 🪙`) | sign on |
| the captains in an inn this quarter hour | **Captains here** (`New faces in 12 min`) | tonight's room, officers today |
| a hired person (0156, docs/SKILLS_AND_CAPTAINS.md D8) | **captain** (`Captains here`, the Codex face **Captains**) — the wire still says `officer` (`public.officers`, `world.officers`) until K9 | mate, officer (in new text) |
| her grade (0156) | **S** · **A** · **B** · **C** — the server's letter, first on her tile (`S · Navigator`) and a **Grade** row in her card; Codex filter **Grade** | rank (that is RANK's word), tier, star |
| what she does (0156) | her **job**, by its word — **Navigator**, **Gem trader**, **Boarder** — and its focus **Exploration** · **Trading** · **Combat** (Codex filter **Role**, then **Job**) | specialty, class, profession |
| what a captain can do (0156; the word changed 2026-11-12 with 0355, owner row 317: *"spent on captain skills"*) | **skills** / **스킬**, each named by its job word with the server's line (`Navigator · +7.5% speed`, `Gem trader · +4.5% better prices on gems`). In Korean the job word is the dictionary's (`항해사`, `포수`, `보석 상인`: `books.job_<word>`, the one job dictionary, read through `src/live/captainWords.ts`); the wire and the database still say `trait`. The company's time-trained **Skills** / **기술** keep their own word and their own screen (the Academy) | traits (the old word, in new text), effects, perks, abilities |
| a skill that does not work yet (0156) | the server's sentence: *Not in use yet.* · *Works when combat arrives.* | locked, disabled, coming soon |
| where a captain sits (0157, D9) | the cabin's word, served: **Captain's cabin** · **Trade cabin** · **Exploration cabin** · **Combat cabin**; an empty one is **Empty**; her job's worth there **100%** / **50%**; *Cabin rates are not in use yet.* while they do not count | slot, berth, posted |
| seating her (0157) | **Seat** (then her name) · **Ashore**; on hiring: **Joins Gaivota on hiring** / **Goes ashore on hiring** | post, assign, sign on |
| what the captains add to a fleet (0157) | **Crew bonuses** — one line per source (`Ana de Sousa · Navigator · Exploration cabin` · `+9% speed`), the totals beside the heading | expertise, buff, officer bonus |
| a captain's levels (0160) | **Exploration 7 · Trading 3 · Combat 1** — `7 / 20` on a bar; the server's *capped at your Trading level 3* | XP, Lv |
| homesickness (0160) | the server's line **Homesick: 4 days from Iberia** | morale, loyalty, mood |
| the skills she uses (0160) | **Skills · 3 / 5** / **스킬 · 3 / 5**, **In use**, button **Use skills** / **스킬 적용**; *Skills change in port only.* | loadout, equip, slots, traits |
| a captain who speaks the port's language (0161) | the server's line on the bargain row: *Ana de Sousa speaks Portuguese here: +5% bargain odds* | fluency, LV |
| moving a captain up a grade (0162) | **Promote** (button `Promote to B`); the server's line `Promote to B · 10 Sea Charts · Exploration level 5`, `6 / 10 here`; refusals in the server's words (`Needs 10 Sea Charts here: you have 6 at Lisbon.`) | rank up, ascend, transcend |
| raising one skill of a captain with Reputation (0355) | heading **Captain skills** / **선장 스킬**; one row a skill, `Navigator · 2 / 5 · +8 %` / `항해사 · 2 / 5 · +8 %`; button **Upgrade** / **강화** with its price (`Upgrade · 300` / `강화 · 300`). The step has NO noun: `2 / 5` only. When it cannot be pressed the button is greyed and the server's sentence stands under it (`Needs 300 Reputation: you have 60.`, `Navigator is 3 of 3: a B captain reaches 5.`, `Gunner does nothing yet.`, `… is at sea aboard Gaivota. A skill is raised in port.`). History: `Richard Chancellor: Navigator 2 · 150 Reputation.` `Upgrade` is this button's word only: a refit and a T2 hull still never say it (their rows below). | rank, level, grade, tier, star (each is taken: Rank is the board, a level is a track's, a grade is S A B C, a tier is a city's); skill up, level up, train (training is the Academy's), enhance, boost, respec |
| promotion items (0162) | **Sea Chart** · **Trade Seal** · **Battle Honour** (in Storage, like any item) | contract, astrolabe, certificate |
| what every success earns, to be spent on captain skills (0352) | **Reputation** / **평판**: the top bar's figure (`104 Reputation`), the arrival card's `+65 Reputation` / `평판 +65`, You's `Today 41 / 600` / `오늘 41 / 600` | fame (Fame is the Rank board's, 명성), honour (명예 is a regard band), rep, renown, RP |
| a company level crossed, and its gift (0356) | **Trading level 5 · +50 Reputation** / **교역 5레벨 · 평판 +50** on the arrival card and in History; the Levels page ends each bar's line with the next level's gift, **Next +60** / **다음 +60** | level up!, reward, bonus, prize, XP |
| the languages she speaks (0156) | the server's sentence **Speaks Portuguese, Spanish** | LV, fluency |
| the market | **market** / **here** | the quay |
| the trading screen (2026-10-18, docs/COMMAND_DESK.md §9) | the tab stays **Command**; its faces **Markets · Plans** (City, Invest, Profit join with their slices) | desk, terminal, exchange |
| the list of every good | **Markets**, column head **Market price** | watchlist, ticker |
| where a good is sold / bought | **Buy at** / **Sell at** | sources, suppliers / buyers, destinations |
| profit after costs, per ton | **net per ton** (`+31 🪙 / ton`) | margin, spread, P/L |
| the server's estimate | **Estimate** · `If nobody else trades here, the price is likely 88–101 🪙 at 17:40.` | forecast, prediction, projection, confidence interval |
| when it is best | **best 19:10 +2%** | optimal, ideal |
| arrival | **arrive 17:52** | ETA |
| price paid | **Bought at** | paid, basis |
| sale proceeds | **You get** | fetches |
| a price ceiling from the server | **Max** | at most |
| ask for a better price | **Bargain** (row: `Bargain · 2 / 3 tries left · 45%`; button **Bargain** / **Try again**; `Bargain saved`) — owner row 100, 2026-09-18: *"haggle is a weird word. bargain? … more user friendly"* | haggle, haggling |
| money | **🪙** (`8,180 🪙`, `7 🪙 each`, `+600 🪙`) — the `COIN` mark, never a letter (owner row 102, 2026-09-18) | d., ducats as a unit mark |
| port fee | **Port fee** | the port's cut |
| the event log | **History** (tab) | ledger |
| the top-right menu | **Menu** | cabin |
| the reference | **Codex** | compendium |
| loading | **Loading…** | asking the shed what it holds…, seeing who is in tonight… |
| empty | **No cargo** / **No fleets** / **Nothing here** | her hold is empty, nothing that floats |
| a refusal with no reason | **The server refused, without a reason.** | — |
| a port's posted ask for goods (the reference's 의뢰) | **request** (tab: **Requests**; `This port is asking for nothing today.`) — added 2026-09-14 with slice 4 of `docs/QUAY_LEDGER.md` (migration 0087); the wire says `contract` (`trade_contracts`, `world.contracts`) and the player never reads it | contract, commission, order (that is a queued verb) |
| delivering on one | **Fulfil** (`Fulfil · 1,420 🪙`; the receipt's title `Fulfilled · 14:32`; History: `… delivered 20 pepper on Lisbon's request — 200 🪙 premium.`) | complete, deliver on, honour |
| a courier contract (0483): carry a lot from A to B for a reward, against a collateral, posted by a house, a city or a company | **contract** (`Post a contract`, `Your contracts`, the HQ chip **Contracts**, the card `Carry porcelain to Porto` / `Deliver porcelain`, `Collateral 4,000`; Korean 계약 · 계약 올리기 · 담보). Only these words: a port's own ask stays a **request** | courier, mission, job (that is a fleet's standing job) |
| what a request pays over the market | **premium** (`+12% over the market`; a receipt row `Premium +200 🪙`) | bonus, bounty |
| how much a trade good is worth — its premium class (0294, owner 2026-11-01: *"distinctive class showing what is more premium"*) | its **class**, five steps: **basic · standard · fine · superior · luxury** (Korean 기본 · 일반 · 고급 · 프리미엄 · 최고급) — a five-bar meter in every list, the word on a good's tray, tile and Codex row (`Class luxury`); the word **premium is NOT the fourth step in English**, it is the request's (the Fulfil tray shows both). The wire says `class` (`public.good_class`) | premium (for the class), grade (a captain's letter), tier (the Forge's), rarity (how few harbours make it — a different mark), rank |
| a loop of ports a fleet sails and trades by itself (0092, owner row 106) | **Route** (`Set up route`, `Route · Lisbon ⇄ Funchal`) — the wire says `standing_route` (`world.standing_routes`) and the player never reads it | trade route, circuit, template, standing route |
| one full turn of it | **Lap** (`Lap 12 · +1,240 🪙`) | circuit, round, cycle |
| a route not running by the player's choice | **Paused** / **Resume** | suspended, idle |
| a route halted by a refusal | **Stopped** + the refusal's own sentence | failed, halted, error |
| a route whose fleet cannot move on by itself (unable to sail, adrift, anchored; 0093) | **Blocked** (`… cannot sail on by itself.`) | stuck, disabled |
| pacing | `Next lap 14:32` | cooldown, fatigue |
| money kept back (slice 2) | **Keep at least** `5,000 🪙` | reserve, floor |
| "only sell at a profit" (slice 2) | **Only sell above cost** | at profit, basis |
| a person you hire to sit in a cabin (K4–K9) | **captain** (`Captains`, `No captains — … keeps the ship himself.`) — the wire says `officer` (`public.officers`, `cmd.hire_officer`) and the player never reads it | officer |
| a route stop's two groups (owner, 2026-09-30: *"sell all buy all is ... in one line and not distinguished"*) | **Sell** above **Buy**, each word once in the stop's left column | Sell all · Buy … in one line |
| a price floor the player sets on a sale | **Min** (`Min 14 🪙 each`) — the mirror of **Max** | at least, >= |
| sell every good on board | **Everything on board** (amount `All`) | Sell all, ALL |
| buy as many as the cargo holds | **All that fit** | ALL, max qty |
| no price limit on a line | **Any price** | no cap, market |
| resupply at a route stop (every stop, when below the keep level) | **Resupply if low** · queue row **Resupply to 5 days** | PROVISION DAYS 5 |
| a trading company the world keeps (0096-0099, owner rows 109-111, `docs/NPC_TRADERS.md` §8.6) | **merchant** / **merchant company** (`Merchants in port`) — the wire says `npc` (`players.is_npc`, `world.sea_traffic`) and the player never reads it | NPC, bot, AI trader, house |
| its fleet on the map | the fleet's own name, with the company beside it (`Carreira da Índia · Casa da Índia`) | NPC ship |
| what it makes | **≈ 37,200 🪙 a day** · **A lap ≈ 1,240 🪙** · **So far today** before a whole day of laps · **Last laps** `+1,240 🪙 · −18 🪙 · …` | earnings/day, per game-day, income |
| its money | **Fortune** | purse, treasury |
| a country's warship (0331) | **Navy ship** / **군함**; her base **Station** / **기지**; her duty **Duty** / **임무**: **Patrol** / **순찰**; not sailing **Laid up** / **정박 중**; the money **Navy build**, **Navy pay** | warship, man-of-war, garrison, mothballed |
| a merchant of the pirates (0341) | **Pirate merchant** / **해적 상인** on her card before her name (her hull wears the pirates' red with an X on the chart, docs/WORLD_POWERS.md 9.3); the money of her founding **Pirate founding** / **해적 창업** | corsair trader, freebooter, fence |
| cover for a cargo against pirates (0213; the owner, 2026-10-19: "what about insurance") | **Insurance** (the section, the ledger word); the press **Insure the cargo**, on: **Insured**; the price is a plain figure (`Insurance 12 🪙`); the payout **Insurance paid**; the loss `what pirates take`; History `Gaivota's cargo (2,000 🪙) insured at Lisbon for 12 🪙.` / `Lisbon's insurance paid Gaivota 1,800 🪙 for cargo lost to pirates.` | premium (that is a request's word), policy, underwriter, deductible, claim |
| a merchant made whole after a loss (0213; the refound is retired) | **insurance paid** (`insurance paid twice, 1,800 🪙`) | refounded, bailed out, reset |
| a merchant that cannot sail on | **laid up** | stranded, dead |
| the company's levels (the Academy and the merchant sheet) | **Skills** — the Academy face is the Skills screen (0131): groups of skill tiles under **Training** | Captain (for a set of bars) |
| paying once to start a skill, where it is taught (0131) | **Enrol** (`Enrol · 1,000 🪙`; History: `Enrolled in Gunnery at Lisbon.`) | sign up, register, buy |
| the skill levels waiting to train (0131) | **Training** (section) · `Train level 3` · `Remove` · `All done · 3 / 10 levels` · *Trains while you are away.* | skill queue, cooldown |
| where a fitting goes on a ship (0132) | the rack's word: **High** · **Mid** · **Low** · **Refit** · **Flourish** (`Mid 2 / 2`) — served by the server (`gear_racks.word`) | slot kinds as places (rig, ground tackle, steering) |
| what fittings cost a ship (0132) | **Deck** and **Hands**, each out of its whole (`Deck 12 / 12`, `Hands 16 / 16`) | CPU, powergrid, fitting points |
| how worn a fitting is (0158, S13) | the server's words on the ship panel — `12% worn · works at 94%`, **New** — and a thin bar under the fitting that shows what is left; served only while gear wear is switched on | condition, decay, durability (that is the hull's) |
| repairing the fittings with the ships (0158) | **Repair**, as before; the step tray adds a **Fittings** row with the server's `4 worn fittings repaired too` | refurbish, service, mend |
| a permanent fitting (0158, the **Refit** rack) | **refit** — fitted only at a **build yard**, destroyed when taken off; the server's sentence `Fine Lines I is a refit, fitted only at a build yard, and Acapulco has none` | rig, mod, upgrade |
| an improved hull (0159, S15) | a small **T2** badge beside its name in the Codex and the build yard; a T1 hull carries none | elite, Mk II, upgraded |
| a famous ship (0166, S17) | a small **Famous** badge beside its name in the Codex and the build yard; in the yard's tray her **history line** (the server's sentence, `The galleon in which Francis Drake sailed round the world …`) above her figures | legendary, unique, hero ship |
| a famous ship you keep already (0166) | the server's sentence `Golden Hind is a famous ship, and a company keeps only one of each: yours is the Pelican.` | owned, duplicate, limit reached |
| a city's own pattern of a fitting (0159) | its name says the city (`Lisbon-cast Brass Guns`); in any other workshop the server's sentence `Lisbon-cast Brass Guns is made only in Lisbon` | unique, exclusive, legendary |
| a chosen extra on a fitting (0163, S16) | **perk**, by its word and rank (`Precise II · +6 accuracy`); the button is **Augment**; it costs **kits** (`Gunsmith's Kit`) | augment (as a noun), enchant, roll, mod |
| a country's matching fittings (0163) | **Set · Sea Dogs** with `2 / 4 pieces` and each bonus as the server words it (`2 pieces · +5 accuracy`) | gear set, collection |
| where a country's fitting is made (0163) | the server's sentence `Sea Dogs' Culverin Battery is made only where England builds its ships` | exclusive, faction-only |
| what a company's skills add to a ship (0133) | **Skill bonuses** (ship panel section), one line per source: `Portuguese Medium Hulls III` · `+12% sighting` — both words the server's (`world.skill_bonuses`); a stat is named as on the panel (`cargo space`, `hull`, `Deck`, `Hands for High fittings`, `officer bonuses`) | per level of, trait, buff |
| a skill a ship or fitting asks for (0133) | **needs** + the skill and its level in Roman numerals, one sentence from the server: `Nau / Carrack needs Portuguese Medium Hulls IV`, `Suit of Sails needs Rigging II` | requires, prerequisite (that word is the Skills screen's, skill to skill), Lv 4 |
| a need that cannot be met while skills are switched off (0135) | the server's needs sentence plus **— ship skills are not in use yet** (`Fluit needs Dutch Light Hulls III and Dutch Medium Hulls I — ship skills are not in use yet`) | locked, unavailable, coming soon |
| a ship's place in the grid (0135, Codex filters and tray) | **Country** · **Size** (**Small** · **Light** · **Medium** · **Heavy** · **Capital** · **Flagship**) · **Role** (**Trade** · **Combat** · **Explorer** · **Support**) · **Tech** (**T1** · **T2** · **Famous**); each filter row starts with **All** | class (for size), tier, hauler, warship, frigate / cruiser (EVE words) |
| the build yard's second group (0135) | **Built only in other countries** — hulls this port's country cannot build, each with the server's own reason | foreign ships, unavailable |
| ship and fitting names and notes (0135, `scripts/build-ships.mjs`, `scripts/build-gear.mjs`) | the historical name as the player reads it (`Fluit`, `Galeón`, `Panokseon`; `Hemp Canvas`, `Brass Guns`) and one plain sentence, no *she/her* (`A light, fast Dutch boat for scouting and carrying news, with a tiny crew.`) | she, her, lay down |
| the person in charge of a fleet | **captain** = the player, for their own fleets; a merchant fleet's named **Master** (flavour only) | — |
| the country a city belongs to today (0143, docs/INFLUENCE.md) | its flag and name, **Home city** or **Contested** (`⚓ Portugal · Home city`, `⚔ Castile-Spain · Contested`) | territory, core, alliance port, free port, owner |
| a city held by no country (0143) | **No country** | free port, neutral, stateless |
| one of the eleven countries that race for cities: the ten, and since 0338 The Brethren (0187, docs/GREAT_POWERS.md) | **Great power** (the Codex's heading) | major, faction, nation, empire |
| the pirates' country and its four homes (0338) | **The Brethren** / 해적단; a home is a **Pirate port** (no tax, no dock fee) | free port, buccaneer, raider |
| one of the thirteen other countries, as a city's founder (0187) | **Local ruler**; on a city line `ruled by Venice` with its flag (`No country · ruled by Venice`) | minor, vassal, owner, holder |
| the country a company sails for (0143) | **Country** (`Sail for England`, `Your company now sails for England`); a merchant's company shows its flag | nation (on screen), faction, allegiance |
| a country's weight in a city (0144) | **Influence** (`Influence · Portugal 54%`, `Your influence 1,500`) | share (that word is 0123's), control, sway |
| the weekly race between countries for the contested cities (0484, docs/dev-log/2026-11-23-country-race.md) | **Country race** / **국가 경쟁** (HQ's strip; the map's layer **Race** / **경쟁**); a card's chip **Influence +12** / **영향력 +12** and the filter **Influence**; who leads a city **You lead** / **Rival leads** / **Nobody yet**; her place **1 of 10**; the week's clock **Week ends**; the winner's top companies hold the title **Champion** / **챔피언**; the home perk **Home dock fee −50%** | nation race, faction war, conquest, season, league, points (on screen) |
| a hull's role (0485, docs/dev-log/2026-11-23-ship-roles.md) | **Guard** / **호위**, **Fast** / **쾌속**, **Big cargo** / **대형 화물** (the chips on HQ's fleet row; the filter **Roles** / **역할**); the card **Guard: Gaivota**; what it gives **Speed +10%** / **Cargo +20%** / **Pirates strike within ÷2**; the yard's **Next ship** with **Next: Guard**; the goal card's ladder **Ships 3 / 5**, **Routes 1 / 2**, **Captains 0 / 2** | escort, specialization, class, big hold (on screen), slot |
| a choice a long trip meets at sea (0486, docs/dev-log/2026-11-23-sea-choices.md) | the events **Storm** / **폭풍**, **Wreck** / **난파선**, **Strange sail** / **수상한 돛**; the options **Shelter** / **피항**, **Push on** / **강행**, **Sail on** / **지나침**, **Salvage** / **인양**, **Dive** / **잠수**, **Keep away** / **회피**, **Hail** / **교신**, **Chase** / **추격**; the marks **Best** / **최선** (the highest expected coin), **Safe** / **안전** (the default), **Chosen** / **선택함**, **Default** / **기본**; the clock **Closes** / **마감**; the figures **Odds 70%**, **Expected +470**; the money log **Find at sea** / **Loss at sea** | event (on screen), encounter, dilemma, gamble, EV, probability |
| a wreck she can dive while at sea (0613, docs/dev-log/2026-12-28-wreck-dive.md) | the strip **Wreck** `until 4:10`; **Pile empty** / `Pile 4 Felt Hats`; the next dive `Dive 75%: +2 Felt Hats · 25%: lose pile, 5% damage`; the presses **Dive** and **Take it**; ended `On board: 4 Felt Hats` or `Lost 4 Felt Hats` / `5% damage`; not offered **Hold full**, **Too damaged**, **Nothing deeper** | salvage, loot, treasure, aboard, hull −5%, best, expected |
| a gift of coin to a city (0144) | **Donate** (`Donate 5,000 🪙`, `Gave 5,000 🪙 to Havana.`, `5,000 🪙 / 20,000 🪙 given today`) | patronage, aid, tribute |
| the top giver of the country that holds a city (0147) | **Mayor** (`Mayor · Casa Lopes`, `Your tax 7.5% (half: your country)`) | governor |
| a city changing country at the daily count (0146) | **now flies the flag of …**; the count is **Next count 09:47** | flipped, captured, occupied; evaluation, tick |
| what a sea asks before you may sail into it (0215, docs/SEA_CONDITIONS_AND_REGIONS.md; the Plans face's **Can you go there?**) | **title** (`Your title · 3 · Master`) and **wave resistance** (the fleet's figure, `Wave resistance · 21`); while the switch is dark, *Sea conditions are not in force yet, so no sea is closed to you.* | zone gate, wave stat, 내파 in English text, captain level |
| a newer build published while the tab is open (2026-10-19, `NewVersionToast`) | **New version — tap to refresh** (the whole toast is the button); the ✕ is **Dismiss** (its label only; nothing else is printed — no build id, no changelog) | update available, new build, reload, refresh required, outdated |

## Where the words are checked

`tests/words.spec.ts` greps `src/features`, `src/app`, `src/components/ui`, `src/domain` and
`src/lib/format` for the NEVER column and fails on a hit in player-facing text. A new banned word
is added there the day the owner names it, not later.
