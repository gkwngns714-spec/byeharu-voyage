# Small launch in 2 weeks (PROPOSED 2026-12-08, owner row 410)

Why: the owner's friends played the live game on 2026-12-08. What they said: the game is too big to finish, a
new player can't tell what to do, it's slow on phone and PC, CI eats 30-40 min a change, and many players at
once is untested. The owner agreed: cut it down and ship.

**Launch date: Tue 2026-12-22.** Launch = the friends' group plays it from a link, on their phones.

## What is IN (the small game)
- Europe only (already live since 0541).
- Sign in, found a company.
- The loop: buy -> sail -> sell -> profit -> buy a second fleet (the yard sells a crewed Barca as a new fleet, ~25,000, since 0556).
- Five screens: HQ, Trade, Cargo, Map, Fleets (Cargo is live since 12-07 and the owner chose it as its own tab).
- The Trading level and its level-up card (it opens fleet rooms).
- **Weekly prices and route planning (owner row 411):** Best move is removed; prices change once a week; a weekly price board and the route builder are how a player decides. Within the week a city's purse and stock still cap trades (decided by default).
- The convenience legs already live (Cargo, seen prices, basket, one Send, Needs-you badges, Find) stay IN.

## What is OUT (hidden, NOT deleted)
Combat screens and armadas, bank / invest, expeditions, land, the full Levels page, Academy skills, gear and goods crafting, rank, codex, stats, the request boards (unless question 3 says use them).
One launch list decides what shows (one table, e.g. `navTabs.ts` + one server knob). No feature is deleted;
each comes back later, one at a time, after launch.

**Feature freeze:** nothing new until launch (the convenience legs already live stay; nothing further).

## Week 1 (Dec 8-14)
1. **Launch list.** Hide everything OUT. A new player sees only the four screens.
2. **CI fast gate.** On a PR: typecheck + the specs the change touches, under 10 min. The full suite runs
   nightly, not per PR.
3. **First 10 minutes.** A guided first week: read the week's prices, plan a route (e.g. wine Lisbon -> London),
   sail it, see the profit, then "buy your second fleet." Each step says what to press. No Best move card (row 411).
3b. **Weekly prices.** Remove Best move; move prices once a week; build the weekly price board (row 411).
4. **Speed.** Measure on a phone from the real URL: first screen, HQ, Trade. Fix the slowest reads first
   (known: hq_board, good_board, market).

## Week 2 (Dec 15-22)
5. **Many players at once.** A script runs 20 fake players trading at the same port at the same time.
   Check: every coin lands in the right company, no errors, screens stay fast.
6. **Can't touch another's company.** Test that player A cannot read or change player B's money, ships or
   cargo (row-level security on every table and function a player can call).
7. **Owner plays it fresh** on his phone, a new account, start to second fleet. Fix what's wrong.
8. **Friends' beta (Dec 19-20).** Send the link. Ask three questions: Did you know what to do? Was it slow?
   Would you play again tomorrow?
9. **Fix the top problems they name, then launch (Dec 22).**

## Done means (all checked, not guessed)
- A new player on a phone reaches a second fleet in about 10 minutes, without help.
- The first screen loads fast on a phone (measured, target set at step 4).
- The 20-player test: no coin in the wrong company, no errors.
- Player A can't touch player B's company.

## Questions for the owner before the beta (nothing decided)
1. **Korean?** New screens are English only (Korean later, 2026-11-24). The beta testers are Korean friends.
2. **Shield beta companies from pirates?** Hiding combat screens does not stop server raids (`raid_companies_enabled`); only a server switch does.
3. **Use the request boards as the first guide, or hide them?** 1,145 open, 1 ever taken by a player.
4. **Lift row 311 ("no quests yet")?** The guided first voyage is a quest.
5. **Login:** email + password only (no Google, no guest). Enough for the beta?
6. **History and You/Account** (rename, restart, language, log out): keep in the launch list?

## After launch
Bring back one hidden feature at a time, each shipped within a week, each tested by the friends. Proposed order:
1. Goals and rewards: request boards, Reputation, the logbook, goods mastery.
2. Growth: the Levels page (sea levels 1-20, land skills 1-100), Academy skills, gear and goods crafting, land gathering into premium goods (the RuneScape / EVE layer).
3. A wider world: seas beyond Europe, opened by title, hull and wave resistance.
4. Risk and competition: fights with NPC pirates, navies and cargo ships, armadas, rank and the country race. **No player-vs-player fighting** (standing law).
