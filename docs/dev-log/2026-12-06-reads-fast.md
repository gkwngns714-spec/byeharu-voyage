# 2026-12-06: `reads-fast`: 0546 (a repair; no answer moves), proof 250

The owner: *"i press build, i press any command and the ui doesnt change, nothing happens"*. In her browser on prod (head 0545): world.hq_board 6.25 s,
world.building_yard 3.3 s, world.market 2.9 s, world.sea_zone_map 2.8 s, world.best_sales 2.6 s, world.fleets 1.9 s, world.player 1.9 s.

## Measured on prod (read only; harness `scripts/ops/harness/reads-fast/`)
- Gate green (beat 182 ms, 1,002 MB). pg_stat_statements since 2026-11-01 (PostgREST calls): world.fleets 24,517 calls, mean 269 ms (the most time in
  all); world.player 24,518, mean 147 ms; world.hq_board 596, mean 2,032 ms, max 7,724 ms, **174,653 buffers a call** (the most of any read);
  world.best_sales 387, mean 2,430 ms; world.building_yard 783, mean 1,292 ms; world.market 1,363, mean 833 ms; world.sea_zone_map 84, mean 1,861 ms.
- ONE HQ read of her company (JOOHOON HA), profiled with `pg_stat_xact_user_functions` (her identity for the read alone): **3,846 ms, no card drawn**.
  - `voyage.reach_passage` 2 calls, 3,620 ms (998 ms self): once in world.best_sales (world.board_origin), and once more by public.hq_board_for itself
    (`v_pass`, the stops of the cards) although no card was drawn.
  - `public.sea_closed` 4 calls, 1,784 ms: twice a passage. reach_passage searches twice when her stores leave a harbour unreached (0231/0536), and each
    pass judged the 64 seas again: `public.sea_judge` 256 calls 1,412 ms, `public.sea_refusal` 772 calls 917 ms self, `public.sea_open_rung` 772 calls
    394 ms self (it is NOT inlined: its body has a FROM clause, so 0542's "inlined" did not happen for it).
  - `public.title_level` 12 calls 1,018 ms (`public.player_progress` ~85 ms a call): each pass read her title and wave into variables nothing reads since
    0510, and sea_closed read both again.
- Her other reads, alone in one transaction: world.building_yard 769 ms, world.player 193 ms, world.levels 146 ms, world.sea_conditions 123 ms,
  world.sea_zone_map 1,140 ms (all its own plpgsql byte loop over 720 rows of cells). In her browser they take 2-4x that: they run beside the heavy
  HQ and Best reads. world.fleets and world.market are VOLATILE (they settle voyages): not called on prod.

## The repair (0546)
- `voyage.reach_passage` (2 hunks): the seas shut to her and her way home read once a call (the second pass takes the first's answers: same arguments,
  same snapshot); the dead title/wave reads gone.
- `public.hq_board_for` (2 hunks): her passages asked at a fleet's first card; no card, no passage.
- Self-assert (rolled-back probe, two Lisbon companies, prod's switches, world.best_sales' clock off for the probe): both HQ boards (3 cards and 0) and
  12 passages (six caps, two harbours) the same text before and after.

## Measured locally (PGlite)
- 0546's probe: HQ with cards 685 -> 557 ms; HQ with no card 439 -> 257 ms; the 12 passages 2,580 -> 1,896 ms.
- Proof 250: a two-pass passage calls public.sea_closed 2 -> 1, public.title_level 4 -> 1; HQ with no card asks voyage.reach_passage 2 -> 1.
- Projected on prod for her HQ read (no card): ~3.8 s -> ~1.3-1.6 s. Not measured on prod (not deployed): `after-check.sql` does it.

## Left (stated, not done)
- HQ with a card still asks two passages (world.best_sales' and its own): sharing them needs world.best_sales split into a reader and a wrapper, which
  proofs 191 and 241 and tests/rpc.bestSales.spec.ts read by its body text.
- public.sea_open_rung is not inlined (FROM clause); public.sea_judge/sea_refusal are SQL functions planned again at each call (~1 ms a call on prod).
- public.sea_closed reads her title twice (itself and public.seas_kept): ~85 ms on prod for her.
- world.sea_zone_map (world data, 1.1 s a call), world.building_yard (yard_wrong_country 314 calls, requirements_refusal 172), world.fleets/market
  (volatile; not profiled on prod), and the client asking every read again after every press.
