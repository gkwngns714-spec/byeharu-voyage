# 2026-12-21: only the smallest ships are sold (migration 0585)

The owner, the day before launch: at launch only the LOWEST TIER ships are available to players.

## What was true before
- The launch list hides the yard, but it hides the client's doors only. On production `yard_order_enabled` is true, so a signed-in
  caller could order any of the 157 hulls for coin (`cmd.order_hull`) or build one (the build verb), whatever the client draws.
- Hulls are in tiers 1 to 5 (`ship_classes.tier`): 28 / 36 / 38 / 27 / 28. The Barca (founding hull, starter fleet) is tier 1.
- Every hull enters `ships` through one insert, `public.commission_ship`. Twelve functions call it. Three can be pressed by a person:
  `cmd.do_build`, `public.hull_order_for` (pays now, launches later through `public.hull_launch_for`) and `public.starter_fleet_for`.
  The rest found or refit merchants, the navy and pirates, or found a company with her Barca.
- Read on production 2026-12-21 (read only): no company of people keeps a ship above tier 1, and no order above tier 1 is open.

## What was built
- **One knob:** `world_config.player_hull_tier_max` = 1. To lift it later, raise the figure (5 = every hull). No client change.
- **One rule:** `public.hull_shut(player, class)`, a reading, server only. Null: she may buy or build it. Else the sentence of
  `E_HULL_NOT_YET` ("The Nau is not sold yet."). A merchant, navy or pirate company (`players.is_npc`) is never shut.
- **Three doors ask it** (one hunk each): `cmd.do_build`, `public.hull_order_for`, `public.starter_fleet_card` (so
  `cmd.buy_starter_fleet` refuses by it). Each refuses before anything is read, paid or spent.
- **The list is the rule's:** `world.building_yard` lists only the hulls the caller is sold (one hunk). The yard's screen already draws
  that read and nothing else, so the client keeps no list of hulls. The client's whole part is one word for the new code.
- **Not touched:** `public.commission_ship`, every merchant, navy and pirate function, and every ship row. A hull a company keeps stays
  hers. An order paid before still launches.

## Decided by default
- **The rule is asked at the doors, not inside the one ship insert.** The insert is also how the server founds merchants and how proofs
  build a fleet to test with; a rule there would refuse a paid order at its launch. Proof 279 names every caller of the insert and
  fails when a new one appears, so a new door cannot be added without being judged.
- **"Lowest tier" is tier 1, all 28 hulls**, not the Barca alone. At launch a player reaches only the Barca anyway (the yard is hidden
  by the launch list); the 28 are what the yard would list the day it is shown.
- **`world.hull_quote` is not cut.** It prices any hull asked by name. A price is not a sale; the door refuses.
- **Three older proofs (39, 67, 168) lift the knob for themselves.** They prove hulls above tier 1 (crown ships, more ships, the yard's
  gates). They set the knob to 5 in their own rolled-back world.

## Proven locally
- 0585 applies on the cached chain; its self-assert and probe pass.
- Proof 279: 7 of 7. Proofs 39, 61, 65, 67, 168, 171, 175, 259: all pass.
- `tests/ships.lowestTier.spec.ts` at 390 and 1440: Fleets offers the Barca and names no bigger hull; with a tier 2 starter hull
  Fleets offers nothing; through the RPC layer an order of a tier 2 hull is refused `E_HULL_NOT_YET` and takes nothing.
- Production, read only, before (`scripts/ops/harness/lowest-tier/prod-check-0585.sql`): head 0584, each hunk's old text once,
  no rule, no knob, people_big 0, orders_big 0.

## Never run
- 0585 on production. The after-check is the same file.
