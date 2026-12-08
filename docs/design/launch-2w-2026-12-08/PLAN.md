# Small launch in 2 weeks (PROPOSED 2026-12-08, owner row 409)

Why: the owner's friends played the live game on 2026-12-08. What they said: the game is too big to finish, a
new player can't tell what to do, it's slow on phone and PC, CI eats 30-40 min a change, and many players at
once is untested. The owner agreed: cut it down and ship.

**Launch date: Tue 2026-12-22.** Launch = the friends' group plays it from a link, on their phones.

## What is IN (the small game)
- Europe only (already live since 0541).
- Sign in, found a company.
- The loop: buy -> sail -> sell -> profit -> buy a second ship.
- Four screens: HQ, Trade, Map, Fleets.

## What is OUT (hidden, NOT deleted)
Combat and raids, armadas, bank / invest, expeditions, land, captains' levels screens, rank, codex, stats.
One launch list decides what shows (one table, e.g. `navTabs.ts` + one server knob). No feature is deleted;
each comes back later, one at a time, after launch.

**Feature freeze:** nothing new until launch. Convenience plan (row 406) legs 2-6 wait. Leg 0 (repair the loop)
and Leg 1 (trade in one visit) are IN only where they fix the loop above.

## Week 1 (Dec 8-14)
1. **Launch list.** Hide everything OUT. A new player sees only the four screens.
2. **CI fast gate.** On a PR: typecheck + the specs the change touches, under 10 min. The full suite runs
   nightly, not per PR.
3. **First 10 minutes.** A guided first voyage on screen: "Buy wine in Lisbon -> sail to London -> sell ->
   you made X." Then "buy your second ship." Each step says what to press.
4. **Speed.** Measure on a phone from the real URL: first screen, HQ, Trade. Fix the slowest reads first
   (known: hq_board, good_board, market).

## Week 2 (Dec 15-22)
5. **Many players at once.** A script runs 20 fake players trading at the same port at the same time.
   Check: every coin lands in the right company, no errors, screens stay fast.
6. **Can't touch another's company.** Test that player A cannot read or change player B's money, ships or
   cargo (row-level security on every table and function a player can call).
7. **Owner plays it fresh** on his phone, a new account, start to second ship. Fix what's wrong.
8. **Friends' beta (Dec 19-20).** Send the link. Ask three questions: Did you know what to do? Was it slow?
   Would you play again tomorrow?
9. **Fix the top problems they name, then launch (Dec 22).**

## Done means (all checked, not guessed)
- A new player on a phone reaches a second ship in about 10 minutes, without help.
- The first screen loads fast on a phone (measured, target set at step 4).
- The 20-player test: no coin in the wrong company, no errors.
- Player A can't touch player B's company.

## After launch
Bring back one hidden feature at a time, each shipped within a week, each tested by the friends.
