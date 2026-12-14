# SIM SLICE — design decisions (2026-10-30)

The owner's order, in three parts: **liquidate the old hold to cash → re-base raw prices on the
real world → make the economy live on `city_production`**. This records the decisions for the
migrations after 0280 (the DATA, live at prod head 0280). Ground truth for *where* things live:
`SIM_SLICE_FACTS.md` (same folder). Ground truth for *what 0280 left dark*:
`docs/dev-log/2026-10-30-raw-goods-economy.md` §7 and §14.

## Sequencing (hard)

```
0280 data (LIVE, head 0280)
 → 0281 Forge (PR #402, deploying — blocked on GitHub Actions)
 → 0282 liquidation (the old hold is cashed out)
 → 0283 real-world raw prices (data)
 → 0284 the quay sells what the city makes (re-cut + input premium + client serve)
 → 0285 real-time region factor (its own slice)
```

**The Forge must be LIVE before 0284** (dev-log §12.2): re-cutting the quay to `city_production`
while the Forge is dark makes the **188 crafted goods with no city producer unobtainable**. The
Forge ships first, so this is satisfied; 0284 must not deploy ahead of it.

## 0282 — liquidation (built separately)

- Every held trade good (cargo + storage), every player including NPC merchants, converted to cash
  at the good's **current `base_value`** (pre-rebase), one `credit(...,'LIQUIDATION',...)` per
  player, kind registered `moved` in `stats_flow_words`. See the PR's brief.

## 0283 — real-world raw prices (data only)

- Scope: the **342 tier-0 raw goods only** (the owner said "raw material prices").
- `base_value` re-based from real-world relative prices; the research deliverable
  `docs/design/raw-materials-economy/RAW_GOODS_REAL_WORLD.tsv` is the source; **gold stays the
  anchor (660)**; cheapest bulk goods stay near single digits.
- **Crafted (tier 1–3) `base_value` is untouched in this slice** — their value is recipe/Forge
  driven; re-derive from re-based ingredients only if the owner asks (separate decision).
- Shipped as a generated, data-only migration (UPDATE `goods.base_value` per row) + `data/goods.json`,
  from a script fed by the TSV. No pricing function changes.

## 0284 — the quay sells what the city makes

1. **Quay re-cut.** `public.port_offered_goods` reads `city_production` instead of
   `port_specialties`. `port_specialties` is NOT deleted (it stays as the historical roster), but it
   stops being what the quay sells. `port_offers` already composes `port_offered_goods`, so it
   follows.
2. **Affinity + rarity re-derived.** `world.affinity_at` and `good_rarity` re-cut to read the
   producer map (`city_production`) instead of the old roster, so a good's rarity follows where it
   is actually made. Re-run `05_first_voyage_balance` under the 1–2-offer rule before lighting
   (dev-log §12.4).
3. **Input-demand premium.** Goods a city imports (`city_wants_input`) sell **dearer** there. A
   demand-side multiplier, default **×1.5**, behind a **single knob** the owner can tune. Prefer the
   live-term pattern (haul 0173 / glut 0194) over a `demand`-column backfill; the term must stay
   **bounded by the price band** (no runaway), and `world.price_why` must keep its
   "terms multiply back to the mid" claim true. Exact seam (a `mid_from_terms` term vs a
   `world.demand_for` re-derive) is settled against the code at build time.
4. **Client (no migration).** Serve `tier` / `is_raw` on `snapshot.goods[]` and `market.goods[]`;
   EN/KO words through `src/lib/i18n/dict/*`.

## 0285 — real-time region factor (own slice, not started)

- The owner's "all should be considered as real-time world region": today drift/season are per
  **port** and region taste is static; nothing makes a whole region's harvest / catch / harvest
  failure move **together** in real time (dev-log §7.1).
- A **region-level** supply term that drifts in real time, layered on the existing per-port drift
  machinery (knobs + the every-minute cron). Its own design doc when the slice starts.

## Not decided yet

- Whether `data/ports.json` rosters become the production list (update the world guard) or stay a
  historical record (dev-log §12.7).
- The crafted-goods price re-derivation after the raw rebase (see 0283).
