# 2026-12-07: `board-fast`: 0553 (a repair; no answer moves), proof 257

The owner (row 400): *"i press sell and it says canceling statement due to statement timeout"*. #940 took the press out from behind the board; the
board itself, `world.good_board` (Your cargo asks it for every good aboard), was left over the 8 s a signed-in read is given: 8,624 ms on a calm
database, colder (docs/dev-log/2026-12-07-sell-fixes.md).

## Measured on prod (read only; harness `scripts/ops/harness/board-fast/`)
- Gate green (beat 172 ms, 1,008 MB), head 0547. ONE `world.good_board` of her company (JOOHOON HA) for Sea Coal, 47 aboard, the fleet under way to
  BEI, profiled with `pg_stat_xact_user_functions` (`profile.sql`; her identity for the read alone): **4,732 ms** warm, 3 buy rows, 254 sell rows
  (13 priced), 296 KB. Calls / total ms / self ms:
  - `public.sea_judge` 262 / 1,108 / 92, `public.sea_refusal` 791 / 701 / 603, `public.sea_open_rung` 791 / 322 / 322: **1,017 ms of self time in
    three small SQL-language readers**. PostgreSQL 17 plans a SQL body again at every call made from inside a query (0487 found this; the local
    PGlite is PostgreSQL 18, which keeps the plan, so it never shows locally). The seas' rule is asked once a sea, three lots a sea, by every read
    of the seas shut to her: `public.sea_closed` 3 calls, 1,324 ms.
  - `voyage.reach_passage` 1 / 1,554 / **804 self**: the 64,516 harbour pairs are listed and asked of the seas twice (within her stores, then within
    her navigation), although the boundary (0541) shuts most harbours to her.
  - `public.sea_routes` 2 / 1,160 / 247: asked twice a board (buy rows, sell rows); each asks her pass home (`public.sea_passes_lit` 2 / 582: the
    seas shut to her again), her floors and the seas she keeps again.
  - `public.port_dues` 254 / 647 (`public.port_fee` 241, `public.regard_line` 224, `public.regard_factor` 535 calls 143, `public.city_capital` 249 /
    104): the country factor and her regard factor are worked out twice a harbour.
  - `public.passage_needs` 222 / 317 (`public.passage_reach_nm` 448 / 185, `public.passage_reach_at` 1,780 / 144, `public.skill_level` 735 / 91).
  - `world.game_day` 731 / 111: a sell row's open request reads the game day twice a harbour.
  - `public.player_progress` 13 / 538 (534 self; `public.title_level` 9 / 480): her title, read by every reader of the seas. NOT cut here.
  - `public.wc` 13,773 / 317.

## The repair (0553; nothing new is made)
- **Ten SQL readers become plpgsql, their body word for word** (0487's rule to the letter, so the plan is kept for the session): `public.sea_refusal`,
  `sea_judge`, `sea_open_rung`, `passage_needs`, `passage_reach_nm`, `passage_reach_at`, `skill_level`, `city_capital`, `pirate_power`,
  `wanted_nations`. Arguments, type, STABLE, definer, search path, owner and grants kept.
- `world.good_board` (2 hunks): the buy rows' routes and then the sell rows' go to `public.sea_routes` in ONE call (it answers a route from its own
  legs, in order): her pass home, floors and kept seas once a board.
- `voyage.reach_passage` (1 hunk): lit, only the legs between harbours open to her are asked of the seas and searched. A leg into a shut harbour
  is never taken and one out of it never looked at, so the search is the same over fewer legs. With her way home shut (every harbour open): as before.
  The seas are still read where 0546 reads them (proof 250 holds).
- `public.port_dues` (2 hunks): her dock fee's terms (`public.port_fee_terms`) asked once a harbour; `factor` is the product of the two factors they
  hold and the fee `public.port_fee_of` on them (what `public.port_fee` does).
- `world.board_sell_memo` (2 hunks): the game day read once a call (a lean read asks none), not twice a harbour.
- Self-assert (rolled-back probe, three companies, prod's switches: cargo aboard at Lisbon; a new company with an empty hold; a fleet lying beyond
  the boundary): 22 answers the same text before and after: the three boards whole, a lean `world.board_sell`, five passages, `public.sea_closed`,
  the dues of every harbour, the ten readers over their inputs. Each hunk once and reversing; each reader unwraps to its SQL body; no other
  function, grant or knob moved.

## Measured locally (PGlite, PostgreSQL 18: the plan-once part does NOT show here)
- 0553's probe (her board whole, before and after, one read each): 449 -> 364 ms and 734 -> 494 ms on two runs.
- `voyage.reach_passage` from Lisbon, a company with Navigation 5 (reach 27,200 nm, as a grown company has), her stores capped at 400 nm (two
  passes), five reads each, alternated: 0552's body 469-546 ms, 0553's 179-231 ms. A new company (Navigation 0, few legs within her reach): 145-182
  against 142-169 ms (nothing to gain there).
- `public.port_dues` at all 254 harbours: 97-113 -> 80-97 ms; her regard factor asked 500 times for two rounds, not 1,000 (proof 257).
- The board's own hunk alone (0552's `world.good_board` body over 0553's parts): 597-627 -> 552-586 ms; `public.sea_routes` 2 -> 1 call.
- Proof 257 (4 markers) and the proofs that read these bodies: 190, 191 (0553's two hunks of world.board_sell_memo put back there, as each re-cut
  of that body has done), 27, 74, 247, 248, 249, 250, 251: green.

## Expected on prod (projected from the profile; not measured until deployed)
- Her board 4,732 ms -> about **2,400-2,700 ms** warm: the three sea readers ~950 ms less, `voyage.reach_passage` ~400-500, the second
  `public.sea_routes` ~220, `public.passage_needs` ~250, `public.port_dues` ~200, the game day ~100.
- **Not under 1 s.** What is left, in order: her title read six times a board (`public.player_progress`, ~40 ms a read: ~250 ms; handing it down
  from the board to the seas' readers needs new arguments through `world.board_origin` -> `voyage.reach_passage` and `public.sea_routes`);
  `public.port_dues` once a harbour (~400 ms for 254: it is the same per country, not per harbour, except the fee); `voyage.reach_passage`'s own
  search (~300-400 ms); the 13 priced rows' quotes and outlooks (~350 ms); `public.wc` (~14,000 knob reads). Each is its own slice.
- Every other reader of the same pieces (`world.best_sales`, HQ's board, the jobs' tick, `world.actions`, the door) asks the same or less.

## Prod checks
- `before-0553.sql` (2026-12-06 ~19:40 UTC, gate green, beat 128 ms): head 0547, every one of the seven hunks found once, the ten readers
  `sql` with the md5 the migration pins. To run again just before the deploy (0548-0552 go first; none of them touches these bodies).
- `after-check-0553.sql` at +5 minutes (one profiled read, gate green): `live` true, `plan_once` 10, the shape as before (254 sell rows, every one
  with `sea` and `dues`), `public.sea_routes` 1 call, the times above.
- `rollback-0553.sql`: the forward rollback draft (hunks reversed, readers back to SQL); run on the local world: every hunk and md5 back.

## Not verified
- The prod time after the change (nothing is deployed). The projection is arithmetic on one profile.
- That a board cut at 8 s no longer happens for her when the database is cold or busy: 8.6 s cold was measured before; after is not measured.
