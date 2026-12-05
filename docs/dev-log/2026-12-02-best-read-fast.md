# 2026-12-02: `best-read-fast`: 0543 (stacked on 0542; a repair, no answer moves), proof 249

The owner: *"i press best run, assign or anything then assign, the workers fleet, always on waiting"*. 0542 takes off what 0541 added; this is the older
cost of her Best read.

## Why one Best read cost 2.8 s on prod (one call profiled, read only, under her identity, nothing written)
`public.player_progress` 74 calls 626 ms; `public.crew_terms` 34 calls 756 ms in all; `public.crew_pct` 52 calls 786 ms in all; `world.quote_priced` 73 calls
791 ms in all; cut after ONE good of ten. The chain: every `world.quote` asked without its terms reads `world.quote_terms` -> `world.spread_purser` ->
`public.crew_pct` twice -> (her captain seated with a goods trader's trait) `public.crew_terms` -> `public.captain_level` for EVERY term row ->
`public.player_progress` (all her ledger and voyage reports: ~8.5 ms a call on prod) when the captain is past level 1.
Two places asked such quotes once a COUNT, at the same quay, good and fleet: `public.fleet_buy_capacity` (the tray's Max, a bisected walk) and
`world.board_sell_memo`'s `buys` (0348 FIT).

## The repair (0543)
- `public.fleet_buy_capacity` (3 hunks): `world.quote_terms` once a call, `world.quote_priced` with them for every count (`world.quote` is exactly that with
  none handed).
- `world.board_sell_memo` (1 hunk): `buys` quote with `world.quote_terms_from(the buy quay, world.quote_quay, the purser the call read once)`.
- `public.captain_level`, `public.captain_level_mult`: a third, optional argument, her company's progress (null: read there, as before).
- `public.crew_terms` (3 hunks): her company's progress read ONCE a call (only when a captain seated there stands past level 1) and handed down.
- Asserted in the file's probe (prod's switches for crew and levels): her crew terms, her Best read and every good's Max at Lisbon the same before and after.

## Measured locally (PGlite; a busy company at Lisbon with a trader captain past level 1; all 706 numeric/boolean knobs set as prod's)
One full Best read (10 goods, not cut), calls before (0542) -> after (0543):
- `public.player_progress` 309 -> 58; `public.captain_level` 295 -> 220 (no longer reading progress); `public.crew_terms` 59 -> 44; `public.spread_purser` 56 -> 41;
  `world.quote_terms` 46 -> 31; `public.crew_pct` 152 -> 122. Time 2,370 -> 2,087 ms here (PGlite's player_progress is ~1 ms; prod's ~8.5 ms).
- Projected on prod from its per-call costs: player_progress alone was ~2.6 s for a full read (309 x 8.5 ms) and is ~0.5 s (58 x 8.5 ms). Not measured on prod
  (not deployed).
- Proof 249: her Best read 1,363 ms, not cut; the tick starts her Best job. Proofs 44 (the captain's sheet) and 248 green on it.

## Left (stated)
- `public.crew_terms` is still built 44 times a read (each `public.crew_pct` builds it); `world.best_sales`' first-hour quote and the Max still read the
  purser per good. A read-wide memo of the crew terms would need it handed through `world.quote_priced`'s callers: not done here.
