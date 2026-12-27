# 2026-12-28: Send keeps her plan; "Shut" says why; a square names its ports (0608)

A play-tester started from zero (117 minutes, 390x844 and 1440x900; her log: `~/dev/playtest2-shots/steplog.txt`). Four faults of the
Send tray and the map's squares, each read in the code before it was changed. All four were real.

## 1. A plan was lost when she sailed mid-plan (2 of 2; it cost a 14 minute empty trip)

**Read.** `src/app/SendBody.tsx`: `here` is her harbour only while `fleet.status === 'DOCKED'`. When her 60 s in port ran out and she
left on her old order (or a Repeat), the stop "Now" went from the list with what she had chosen there, Planned fell to 0, and Sail
stayed lit. A second silent loss was found beside it: when she MADE her first stop while the tray stood open, the builder took that
stop off the list (she lies there) and what she had chosen at it went too.

**Now.** One rule, `src/domain/route/quay.ts` `quayMoved` (pure):
- She left the quay with a buy or a sale chosen there: the choice is held. The status line says, in one sentence, that she has sailed
  and what is not bought or sold now ("Gaivota has sailed from Lisbon. Not bought: 3 Olive Oil."). Sail is off. Two presses stand
  under "Now": **Turn back** (the city she left is her first stop again, with what she chose there: the plan as she made it) and
  **Go on** (the plan without it). Sail waits for one of them.
- She left with nothing chosen there: nothing was lost, nothing is asked.
- She is back where she lay: her choice stands again.
- She made her first stop: what she chose at it is what she does where she lies.

No port is held for her on the server; nothing on the server changed for this.

## 2. "Shut" said nothing; a square she had paid for was shut at two of three harbours

**Read.** `world.route_legs` judges each leg by the course the browser proposes; the door refuses a course by the squares its points
lie in (`public.course_squares`). The browser proposed its course on the whole water, so Setubal to Las Palmas clipped the corner of
the closed Sahara coast (N15W015). `routeWords.ts` had one word for `E_SEA_CLOSED`: "Shut". The harbours between that the server
offers (`via`) are served only for a leg shut by its length or its stores.

**Now.**
- The course author keeps out of the squares closed to her, as it already kept out of the seas shut to her (0514):
  `src/lib/sea/shut.ts` `shutSquares`, through the one grid every proposer reads (`src/live/useFleetNav.ts`). She sails round the
  corner; when there is no water round it the whole water is proposed and the door refuses, as before. No press is needed: the stop
  is simply open. (The brief asked for a press "if a way exists"; decided by default that an open stop is better than a press.)
- A closed square is shut with one ring of grid cells round it (a quarter of a degree, 15 miles). The door walks a course by sampled
  points and the search by its own; without the ring a line could graze a square's corner between two of the search's points.
- A leg that is still shut says why in a sentence under its row and on the status line: "Las Palmas: Crosses The Sahara coast, not
  open", or "<square> is not open" when the harbour itself lies in it. Which square is the server's word (`shut.figures.square`); its
  name is read off her chart by that id, because the door calls a square on the course of a company that holds one "A map square on
  the way to Las Palmas" (0591).
- Planned shows "—" while any leg is shut or has no water: +7,634 stood under a route that could not sail.

**Measured** (`tests/send.roundSquares.spec.ts`, the build's own world, squares lit, the Canaries' square hers): the straight course
Setubal to Las Palmas is refused `E_SEA_CLOSED`; the course on her water is open to Tenerife, Las Palmas and Saint-Louis from Setubal
and from Lisbon, each under a tenth longer than the straight one. Of 1,302 courses proposed on her water between her coast, the
square she paid for and every harbour open to her, the door finds a closed square on none; none fell back to the whole water.

## 3. Before she pays for a square

- Its sheet names its ports (`src/features/map/SquareTray.tsx`): the harbours of the served world that lie in the square, named
  only when they are as many as the server counts (`world.square_offer` `harbours`).
- It says which of them lie behind another closed square: "Behind another closed square: <ports>" (`src/domain/squares`
  `squareWays`: is there water to the port from where her ship is, through the squares open to her and this one; the same water Send
  plots on). For the Canaries all three are in reach; for the Gulf of Guinea none is (the spec reads both).
- No price example is shown (optional in the brief; left out).
- **0608** renames three of the four squares named "The Western Ocean": N45W030 "The Western Approaches", N30W045 "Flores and the
  Horse Latitudes", N15W045 "The Trade Wind Passage"; N45W045 keeps the name. The sea keeps its name. Other names are still shared
  by squares far from any newcomer's map (The Doldrums x6, The Cape x12 ...): not done here.

## 4. The city she lies in could not be a later stop (5 of 5); the phone hid her ship under the tray

- `FindCity` left out `fleet.port` for the whole route. It now leaves out only the LAST stop of the route so far (her own city when
  the route is empty): the one city that cannot be the next stop. There and back is planned from the list.
- The zoom buttons, Find fleets and the fleet list aim at the middle of the glass the Send tray leaves in sight
  (`useChartSurface` option `clear`, measured off the page at the press). Picking another fleet in the tray brings the map to her.
- HER OWN CITY'S NAME ON THE CHART: TRIED, AND TAKEN BACK. The word on her mark was made "Now Lisbon". It is wider than "Now", the
  names beside it are laid out round it, and at 390 Setubal's name moved when the first stop was added: the next tap, aimed where
  the name had stood, added nothing (`tests/hq.myRoute.spec.ts` "SET is not stop 2", red on the PR's first run, green with the word
  back to "Now" and the rest of the change in place). A name that moves the taps is worse than no name: left out.
- A TAP ON A HARBOUR'S MARK ADDS THAT HARBOUR (`tests/send.taps.spec.ts`): lying in Lisbon, Antwerp and Bruges, at 390 and 1440, the
  nearest harbour marks in sight were each tapped at their middle (63 taps in all, Bruges, Middelburg and Antwerp among them): 0 wrong.
  So the tester's wrong stops did not come from the marks' middles; a tap on a NAME, or between two marks, was not measured here.

## 5. A press on Sail could be lost without a word (main's Acceptance, e75d912, once)

**The reading handed in:** Sail is `disabled` whenever a figure is asked again, the legs are asked again on the world's beat, and a
press that falls in that moment is lost.

**Measured on the build before the fix.**
- A plan standing still for 30 s: Sail was put out **0** times. The beat's re-ask of the legs keeps its last answer, so the beat
  alone is NOT the cause. That part of the reading is refuted.
- A figure asked again after a change (a buy stepped from 3 to 4): Sail was out for **386 ms**, a press made in it (twice) did
  nothing, the tray stood, and the status line read "Cost 342". That part is proven. A figure is asked again without a press of
  hers too: 300 ms after any change of the plan (its loads), when her arrival crosses a minute while her port time runs down (the
  sales are asked with it), when one buy's answer moves another's room. The red run's own moment was not caught; this is the one
  silent end that was reproduced.
- Other silent ends, read: `route.final` answers false with no line when it is already sending or its legs have moved.

**Now** (`src/app/SendBody.tsx`): a background read never puts Sail out (the owner's rule, `live/usePress.ts`).
- Sail is out only for what waiting does not mend, each with its line: no stop, a shut leg, Repeat over a plan it cannot run, she
  has sailed, she may not leave the quay.
- Every figure answered: a press is sent at once. Otherwise the press is HELD (Sail busy) and sent the moment the figures stand,
  for the plan as she pressed it (her stops and every line of them). A plan that changed meanwhile is not sent: "The plan changed.
  Press Sail again." No answer in 20 s: "No answer yet. Press Sail again." A send the builder dropped: "Not sent. Press Sail again."
- One press is one send: a second press while one is held or on the wire is dropped.
- The specs' "the server has answered" now reads `data-ready` on Sail (it was "Sail is enabled").

## Proven, and how

| What | How |
|---|---|
| the quay rule (held, back, first stop made) | `tests/send.keepsPlan.spec.ts` (pure) |
| a shut leg's sentence; the closed squares on the grid; a square's ports by water | the same spec (pure) |
| courses round closed squares are ones the door takes | `tests/send.roundSquares.spec.ts` (the build's world in Node) |
| she sails mid-plan: sentence, Sail off, Turn back restores the buy | `tests/send.sailsMidPlan.spec.ts` M1, 390 and 1440 |
| the sheet's names; Las Palmas open after paying; own city as a later stop; ship in sight | the same spec, M2, 390 and 1440 |
| a tap on a harbour's mark adds that harbour (Lisbon, Antwerp, Bruges) | `tests/send.taps.spec.ts`, 390 and 1440 |
| a figure asked again never puts Sail out; a press made then is sent once | `tests/send.sailPress.spec.ts`, 390 and 1440 (fails on the build before: measured above) |
| 0608 | its self-assert and rolled-back probe; `live-like.mjs 0608` |

## Not exact

- "Behind another closed square" is asked from where her FIRST fleet is, on the browser's grid. The server's `reach` (stored courses)
  still decides the sale and its line "Ships can sail there".
- A harbour within a quarter of a degree of a closed square's edge has its course proposed on the whole water, as before.
- Trade's boards and a Repeat job run on the server's stored courses and go by a harbour between (0545, 0591): they did not change.
  A Repeat to Las Palmas still goes by Tenerife.
- With the tray open, Find fleets shows the opening frame with its middle in the glass in sight; part of the frame is under the tray.

- Right after Turn back, in her first seconds out of the harbour, the leg back can read "No water" (it has no length yet); it opens
  by itself as she makes way (the spec waits for it).
- The exact moment of the red run on main was not reproduced; the fix covers every way the press could end without a word that was
  found by reading.

## Undo

Client: revert the PR. 0608 (forward, owner only): a migration putting "The Western Ocean" back on the three rows.
