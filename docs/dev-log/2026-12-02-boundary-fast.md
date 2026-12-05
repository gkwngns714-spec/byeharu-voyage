# 2026-12-02: `sea-boundary-fast`: 0542 (a repair of 0541; no answer moves), proof 248

The owner, after 0541 went live: *"i press best run, assign or anything then assign, the workers fleet, always on waiting. why is this"*.

## Measured on prod (read only; her identity set for the one read, nothing written)
- Her one job (Gaivota, `best`, at Lisbon, company level 11) waited `slow` ("prices are slow: asked again in two minutes"): `public.fleet_job_plan`'s branch for a
  Best read CUT by its 2.5 s clock with no usable card. At 07:46 UTC one tick did start her (SET to AGA), then she was given a fixed job.
- `world.best_sales` for her fleet at Lisbon: **3,055 ms, cut after 1 good, none paying**.
- One call profiled (`pg_stat_xact_user_functions`, 2,811 ms): `public.player_progress` 74 calls 626 ms; `world.board_sell_memo` 1,686 ms in all;
  `voyage.reach_passage` 896 ms in all (2 calls); `public.sea_judge` 502 ms in all (128 calls); `public.sea_refusal` 386 calls **267 ms self**;
  `public.sea_open_rung` 386 calls **149 ms self**. The last two are what 0541 added to (a SECURITY DEFINER reader is never inlined: ~0.4 ms a call;
  `sea_refusal` read the switch once a sea row).

## The repair (0542)
- `public.sea_open_rung`, `public.seas_judged`: the same bodies as plain SQL functions (no SECURITY DEFINER, no SET), so they are inlined, as
  `public.sea_conditions_on` is. Every caller is SECURITY DEFINER.
- `public.sea_refusal` (1 hunk): the switch is read once a call (`(select public.sea_conditions_on())`).
- Asserted: every answer of the three unmoved (knob 0..9, switch lit and dark, levels x waves x 64 seas x p_open null/1/8); no other function or knob.

## Measured locally (PGlite, one process, 0541's bodies against 0542's, alternated four times)
- `public.sea_closed` x20: 1,247 -> 970 ms (-22 %). `world.best_sales` for a level-1 Lisbon company: 445 -> 472 ms (noise: her board asks few seas).
- Proof 248: under the boundary, switch lit, sea courses on, a Lisbon company's Best read is 621 ms, not cut, 9 paying cards; the tick starts her (quicksilver to SET).

## Not fixed here (stated)
- On prod her read was about 2.8 s; this takes off what 0541 added (the readers' call cost, the per-row switch), roughly 250 to 400 ms by the profile. The rest
  of her read is older: `public.player_progress` alone is 626 ms (74 calls in one read). A level-11 company's Best read may still come near the 2.5 s clock.
  Not measured on prod after 0542 (not deployed).
- Locally, with sea courses dark (the chain's default) a Best job at Lisbon waits `nothing` (every sale "missing" a course): proof 184's FJ_BEST red on main is that.
