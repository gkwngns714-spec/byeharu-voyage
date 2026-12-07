# 2026-12-08 — 0568: a ship is worth what she would sell for, and a Storage comes home at one press (owner row 408)

## The owner's choices

- "Ship worth = what she would sell for (half build price less wear)".
- "Extras = Bring home from any city (one-press job fetching Storage goods to HQ)".

## What was there

- `world.cargo()` (0562) counted each hull at `ship_classes.build_cost`, new or worn.
- No door in the game sells a hull, and no sale, scrap or salvage price of a ship existed (searched: the only "salvage" is 0486's sea
  choice and 0522's goods out of pirate homes). So the owner's own formula is the one authority, `public.ship_sale_value(ship)`.
- Stored goods away from home came home only by hand (SAIL, TAKE each, SAIL, STORE each).

## What 0568 does

1. `public.ship_sale_value(ship)` = round(build_cost x 0.5 x clamp(durability / her own full hull, 0..1)). Her full hull is
   `public.ship_base`, the mark a repair mends to. `world.cargo()` reads it once per hull (four hunks); nothing else of the read moves.
2. Bring home, dark behind `bring_home_enabled`: a new kind `fetch` of the standing fleet job (0481), not a new engine. `cmd.bring_home(port,
   fleet default null)` sets it through `public.fleet_job_set_for` and starts it through `public.fleet_job_start_now` (0544). The plan:
   sail to the Storage's city; TAKE what fits (dearest a tun first; whole units; within her hold beside the way's stores and within the
   home Storage's room); sail home (`public.home_port_of`: her HQ city when HQ cities are lit); STORE each. One trip (`times` 1, `left`
   counted down by 0492's count), then the job clears itself. No fleet named: the nearest free fleet (in port, fit, no job, no orders, no
   route, room in her hold), by the sea miles of the remembered way.

## Measurements

- Self-assert probe (rolled back) and proof 271 on the cached chain: 7/7 markers. A sound 60,000 barca reads 30,000; half hull 15,000;
  80% hull 24,000; a wreck 0. One press from LIS for goods kept at OPO by a fleet lying at OPO:
  `TAKE baltic-amber 5 / TAKE andalusian-horses 128 / SAIL LIS / STORE baltic-amber ALL / STORE andalusian-horses ALL`.
- Prod before-check (read only, 2026-12-08): head 0562; all 7 hunks once; nothing of 0568 there; LIS warehouse 750 t; 20 remembered
  harbours with a warehouse next to LIS; gate green (beat 67 ms mean).

## Load

The worth is one STABLE call a hull inside a read asked when the Cargo tab opens. A press is one job set and one start. Nothing on the beat
while dark.
