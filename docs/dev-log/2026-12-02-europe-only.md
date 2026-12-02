# 2026-12-02: `europe-only`: 0541 (LIVE on deploy: the boundary and the move home), proof 247

The owner, 2026-12-02: *"lets restrict the user access to only europe for now"*, *"make boudaries according to sea"*, then *"and teleport all users to their home city
capital. npc are okay"*.

## Read on production first (read only, one statement a file; `scripts/ops/harness/europe-only/before.sql`, `detail.sql`)
- Prod head 0540. **`sea_conditions_bite` is TRUE on prod** (and `sea_conditions_bite_npc` true): the level and wave asks are already live. The repo's queue said false.
- 19 live companies, 19 fleets, every one DOCKED (no fleet at sea, none in battle, none wrecked, no empty fleet). 18 have Lisbon as home (Portugal); **1 is a
  company of Japan whose capital is Sakai (rung 6)**, lying at Sakai. Every capital is a harbour (no Lisbon stand-in); every first HQ is the capital.
- Not at home: 3 fleets at Acapulco (rung 8), 1 at Accra (rung 2), 1 at Trondheim (rung 1, Europe, the one standing job: `fixed`, level 11 company), and the
  Japanese fleet at her own capital. 1 standing route (not on a fleet to move), 1 land party, 7 failed orders across companies.

## The design (one authority each)
- **One knob**, `world_config.seas_open_rung = 1`: the highest rung (0510's `sea_zones.title_min`) open to a company. 8 = no boundary.
- **One rule**: `public.sea_refusal` takes a fifth argument, `p_open`. A sea above it refuses `E_SEA_CLOSED` "<sea> closed for now." (figure `open_rung`). With `p_open`
  null the rule answers as before, to the letter (asserted over levels x waves x 64 seas, with and without the 0525 figures).
- **It bites on its own**: `public.seas_judged()` = the switch OR the boundary. The gatherers that stood dark on the switch alone read it now (one hunk each).
  With the switch dark and the boundary lit, the rule compares the boundary only: no level, wave or 0525 ask starts refusing inside Europe.
- **Floors**: `public.sea_judge` passes the knob for the seas of another rank and of the rank she lies in (lying in Africa does not open Africa), and the top rung
  (exempt) for her capital's rank: **the Japanese company keeps her home waters** (rung 6), and nothing else beyond Europe.
- `public.seas_kept` never keeps a sea beyond the boundary. Merchants (title null) are never asked: `p_open` null; their floors asserted unmoved.
- **Pass home** (0513) under the boundary: a fleet lying beyond is passed home exactly as before; a fleet lying inside is passed nowhere out (the level a pass
  reads is capped at the knob, and the "nearest harbour within reach" fallback stays inside). Without that cap a level-2 company at Hamburg would be let to
  Las Palmas, which is nearer Lisbon.
- Screens read the existing readings, so they show the gate's own answer: the board (`world.good_board` -> `public.sea_routes`, `voyage.reach_passage`), Trade's
  pickers, the Map's route builder (`world.route_legs`, the shut seas of `world.sea_conditions`), Assign (`world.actions` -> the leg judge), the Seas page.
  Client: the wall says "<Sea> closed for now" (no level or hull to reach for); the Seas page says "Closed for now"; History says "<fleet> brought home to <port>."

## The move home (`public.company_bring_home`, server only, idempotent; run once in the migration on every live company)
- port elsewhere: moved, DOCKED at home. sea: what has landed lands (`voyage.settle`), rounds are called in (0518's `round_home_for`), a voyage still under way
  ends `ABORTED` (the existing "ended early", as `voyage.forced_home` ends one); cargo, stores, crew and purse kept; no hull hurt; no reward. battle: NOT moved
  (no rule ends a fight undecided; decided by default). wrecked: moved, status kept (tow from home 0 miles). laid up: cannot be a company's fleet.
- Orders released as a tow's (`cmd.clear_for`); a standing job stopped with its words (`fleet_job_note`, `E_BROUGHT_HOME`), never deleted; a standing route paused
  as its owner pauses one. One `BROUGHT_HOME` event a fleet moved. A company whose capital lies beyond the boundary is not moved.
- Expected on prod: 5 fleets moved (3 Acapulco, 1 Accra, 1 Trondheim), 1 job stopped, 5 events, 4 failed orders cancelled (`orders.sql`), 0 voyages ended,
  0 battles, 0 routes paused (the one standing route has no fleet), the Japanese fleet not moved.

## Measured locally (PGlite, the chain to 0541)
- The file applies and self-asserts in about 21 s on PGlite (most of it the probe: every European harbour asked of the gate and the pathfinder at the knob 1 and
  8, lit and dark). Image world: 13 companies, 4 fleets moved.
- From Lisbon, lit: 88 European harbours; 1 refused at the knob 8 and at 1 (Torshavn: its stored course crosses Iceland's waters, rung 3; refused lit today
  already by level and wave; under the boundary by "closed for now"); the pathfinder reaches all 88 at both. Dark: 0 refused at 8, 1 at 1 (Torshavn's stored
  course, for the same sea); the pathfinder reaches all 88.
- Harbours by rung (0514's table): 89 on rung 1 stay open; 165 are closed to companies.
- Proof 247 (7 markers) green. Proofs that prove the world WITHOUT the boundary now set the knob to 8 at their top, and are green: 91, 96, 97, 197, 215, 217,
  218, 230, 232; 93 also lays one chain fleet at Acapulco again (0541 brought the chain's companies home). Green untouched: 11, 65 (two files), 92, 98, 99, 179,
  183, 189, 206, 214. Proof 184 (FJ_BEST: "the best job did not send a paying run") is red on main's own chain without 0541 too (run in the main clone): not
  this slice's. The other proofs were not run locally (CI runs them all on the PR).

## Seen in the running game (local build, the local PGlite world: the switch dark, the boundary lit; headless at 390 and 1280)
- Seas page: every sea of rungs 2 to 8 says "Closed for now"; Biscay, the Norwegian, White and Barents Seas (rung 1, wave asks) are open and say nothing.
- Map: green rings on Porto, Setubal, Seville, Cadiz, Gibraltar, Tangier, Ceuta, Sale...; none on Las Palmas (one leg away, Africa's waters).
- HQ, Trade and Fleets pages: not one of the 165 harbour names beyond Europe appears (best sales: Sanlucar, Cadiz, Porto, Setubal, Hoorn).
- tests/seas.europeOnly.spec.ts holds the Seas page and the map rings at 390 and 1280. NOT seen: prod (the switch lit there), signed in.

## PR CI, first run (#898, run 46787966984): 5 proof reds and 1 spec red, each read to its last error
- 202_fit_to_sail FS_REPAIR (E_SEA_CLOSED, a land job home from Mozambique): a REAL DEFECT of the first cut. The job is planned harbour by harbour and
  cmd.issue_lines asks every leg before she sails; the gate read each leg's pass home from where she lies (Mozambique), and the lie floor no longer opens
  the seas around her, so her fourth leg (to Cape Coast) was refused. Fixed in 0541: `public.sea_pass_from` reads a leg's pass from the stop it starts at,
  while she lies beyond the boundary and that stop is no farther from home than where she lies. Proof 202 now passes WITH the boundary: SOF, CPT, LUA, CAP,
  SAI, LPA, LIS (7 legs).
- 162 (a sail to Reykjavik), 178 (Lisbon's cards near and far), 200 (the Osaka card), 210 (Lisbon to Cape Town): proofs of the world without the boundary:
  the knob at 8 at their top. Green locally.
- tests/map.routebuilder.spec.ts "a far city reads Via N" at 390: its far cities (Luanda, Cape Town...) are shut by a sea now, so no "Via"; the spec is about
  a leg's length: it is served the world without the boundary (tests/noBoundary.fixture.ts). Green locally at 390.

## Not done / open
- The readiness reads `public.sea_conditions_ready` / `public.seas_relit_ready` (tools for lighting the switch) preview the boundary too while it stands.
- Founding: `public.far_powers()` (0396) is "the countries no company is founded under while the conditions bite" (the switch, lit on prod); this file does not
  touch founding. Not checked on prod.
