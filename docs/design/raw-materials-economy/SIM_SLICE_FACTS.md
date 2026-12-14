# SIM SLICE FACTS — where cash, cargo and prices actually live

Read-only factual survey of the local chain, written 2026-10-30 to feed the design of the two
migrations that will read `city_production` / `city_inputs` (0280's sim slice).

- Repo: `C:\Users\디폴리스\dev\wt-forge-goods` (worktree), commit `e0fdcbc6`.
- Chain files present through `20260818000281_the_forge_makes_a_trade_good.sql`.
- Every reference below is `supabase/migrations/<file>.sql:<line>`.
- Nothing here is a plan or a recommendation. Where the code does not settle a question, the
  section says so under **Ambiguities**.

Terminology used below is the code's own: a *house* is a row of `public.players`; a *merchant*
is a `public.players` row with `is_npc = true`; a *city* holds a purse in `public.port_treasury`.

---

## 1. Where cash lives

### 1.1 The player purse

`public.players.ducats` is the player purse.

- Column: `public.players.ducats bigint not null default 0 check (ducats >= 0)`
  — `20260818000004_a_house_its_fleets_and_an_honest_ledger.sql:49-59` (column at `:54`).
- It is declared *derived truth*: it must always equal `sum(public.ledger.ducats_delta)` for that
  player (`0004:60-63`). A deferred constraint trigger pair kills any transaction where the two
  disagree (`0004:205-213`, functions `tg_reconcile_from_ledger` `:183-192`,
  `tg_reconcile_from_player` `:194-203`, `assert_ledger_reconciles` `:161-181`).
- The only function allowed to change it is `public.credit(p_player, p_kind, p_delta, p_ref_event)`
  — `0004:216-245`; comment `:243-245` says "THE ONE way ducats move… Nothing else may UPDATE
  players.ducats". An overdraft raises `E_INSUFFICIENT_FUNDS` (`0004:233-236`).
- Append-only ledger: `public.ledger` (`0004:122-130`), `public.events` (`0004:111-117`),
  mutation forbidden by `public.forbid_mutation()` (`0004:135-150`).
- RLS: a signed-in player reads only their own row (`0004:317-335`); server functions are
  `security definer` and read all rows.

### 1.2 NPC merchants / companies have NO separate purse — they are `public.players` rows

- "Is this a merchant?" is `public.players.is_npc` and nothing else
  — `20260818000096_a_fleet_is_formed_by_the_same_hands.sql:85-90`;
  merchandise world-data tables are explicitly *not* a predicate
  (`20260818000097_a_company_the_world_keeps.sql:10-16`).
- `public.npc_houses` is world data about a company, keyed by `player_id`
  (`0097:112-126`); its `capital bigint` (`0097:119`) is a founding / benchmark figure, not a live
  balance.
- `public.npc_fleets` is world data about one merchant **fleet**, keyed `fleet_id` with
  `player_id`, `route_id`, `roster_ord`, `alt_loop`
  — `0097:128-137`. A trigger refuses rows for a company that is not `is_npc`
  (`0097:139-150`).
- Merchants are founded through the same core as players:
  `public.npc_found` calls `public.new_house(..., p_ducats, p_is_npc := true)`
  — `0097:241`, `:294-298`; `new_house` signature `0096:469-472`; the founding credit is
  `public.credit(..., 'FOUNDING', ...)` inside `new_house` (0004:275-314, the money at
  `0004:300-302`).
- Therefore a merchant's cash **is `public.players.ducats`**. Direct evidence in live readers:
  - `public.npc_buy_budget(fleet)` reads `pl.ducats` joined through `fleets.player_id`
    — `20260818000129_a_merchant_buys_what_her_purse_can_pay.sql:96-110` (purse at `:106`).
  - `public.npc_invest_roster` selects `pl.ducats` for `is_npc` companies
    — `20260818000267_each_company_acts_in_her_own_transaction.sql:222-247` (`:238-240`).
  - `public.npc_worth(player)` = `pl.ducats` + cargo at cost
    — `20260818000234_a_capital_gives.sql:131-146`.
  - `public.player_worth(player)` = `pl.ducats` + cargo at cost − debts
    — `20260818000241_she_sails_on_credit.sql:192-207`.

### 1.3 The only other money store: a city's purse

Cities (not companies) keep a purse of their own, separate from `players.ducats`:

- `public.port_treasury` (`port_id`, `ducats`, `reserve`, `rolled_at`, `seeded_at`)
  — `20260818000122_a_city_keeps_a_purse.sql:129-136`.
- `public.treasury_flows` — append-only, one row per movement
  — `0122:141-155` (append-only trigger `0122:194-209`).
- `public.treasury_daybook` — rolled per (game day, kind) — `0122:157-166`.
- Live balance: `public.treasury_balance(port)` = rolled `port_treasury.ducats` + unrolled flows
  — `0122:220-230`; `city_surplus` `0122:232-242`; `city_can_spend` `0122:244-250`.
- Writers: `public.treasury_post` (the one INSERT into flows, refuses an outflow the purse cannot
  cover with `E_CITY_BROKE`) — `0122:307-342`.

### 1.4 How a merchant's money is read and written in practice

- Every purse change, for a player and a merchant alike, goes through `public.credit` — the buy and
  sell paths are re-cut to `pay_city` / `city_pays`, which themselves call `credit`
  (`0122:344-379`, hunks `0122:521-557`).
- A merchant's SELL/BUY at a stop is the same `cmd.do_sell` / `cmd.do_buy` a player's is; merchant
  route lines execute through the one executor
  — `20260818000092_a_route_is_a_standing_order_that_sails.sql:14-15`;
  `0129:40-42`; `0097:18-25`.
- A merchant's **working capital** is purse + cargo-at-cost × `npc_buy_purse_pct` (90)
  — `0129:96-110`; the knob at `0129:74-78`.

**Ambiguities (item 1).** None about *where* the money is: there are exactly two stores — a house's
`players.ducats` and a city's `port_treasury`. What is *not* settled anywhere in the chain is
whether a liquidation should be paid *by a city's purse* (which then must cover it, `E_CITY_BROKE`,
`0122:495-517`) or *minted* by `credit` — that is a switch-dependent behaviour of the existing sale
path, not a design decision recorded here (see §6.2 and §6.3).

---

## 2. Where held trade goods live

### 2.1 Aboard a fleet — `public.ships.cargo`

- `public.ships` (`0004:85-101`), cargo column:
  `cargo jsonb not null default '{}'::jsonb` (`0004:93`).
  Comment (`0004:106-108`): "jsonb map of goods.code -> tuns aboard. Water and food are separate
  columns because DESIGN C.5 treats them as stores, not cargo."
  Keys are **`goods.code`** (text), values tuns.
- Cost basis aboard: `public.ships.cargo_basis jsonb` — goods.code → ducats per tun, JSON null =
  unknown — `20260818000081_the_hold_knows_what_it_cost.sql:137-142`.
- Fleet → ships relationship: `ships.fleet_id` with a composite FK
  `(fleet_id, player_id) -> fleets(id, player_id)`
  — `0004:99-100`; `public.fleets` at `0004:66-81`.
- The one cargo reading: `public.fleet_cargo_qty(p_fleet uuid, p_good_code text)` returns numeric =
  `Σ (s.cargo->>code)::numeric` over `ships where fleet_id = p_fleet`
  — `20260818000007_a_fleet_arrives_and_the_queue_runs_itself.sql:223-232`.
- The cargo movers: `public.fleet_load` `0007:234-263`; `public.fleet_unload` `0007:265-…`.
- Cost readers: `public.fleet_cargo_basis` `0081:182-205`;
  `public.fleet_cargo_basis_map` `0081:210-228`; `public.fleet_stock_at_cost(fleet)`
  = Σ cargo × basis, as `bigint` — `0129:81-94`.

### 2.2 Ashore — `public.player_storage`

- Table `public.player_storage (player_id, port_id, good_id, qty)`, PK
  `(player_id, port_id, good_id)` — `20260818000070_a_warehouse_belongs_to_a_city.sql:97-103`;
  comment `:105-108`. `good_id` is `public.goods.id` (uuid), `qty numeric(12,2)`, `qty >= 0`.
- `basis numeric` — cost per tun kept with the goods — added
  `20260818000081_the_hold_knows_what_it_cost.sql:147-149` (nullable; no backfill beyond a
  re-derive rule).
- Capacity: `public.storage_used` `0070:118-128`, `public.storage_cap` `0070:130-140`.
- Movers: `cmd.do_store` `0070:146-…`, `cmd.do_take`; the Forge's
  `public.storage_put` `20260818000281_the_forge_makes_a_trade_good.sql:101`,
  `public.storage_take` `0281:136`.

### 2.3 NPC merchant fleets use the SAME `public.ships.cargo`

There is no separate merchant hold anywhere in the chain. Evidence:

- `public.npc_found` builds every merchant fleet through `public.new_house`, `public.form_fleet`,
  `public.commission_ship` — `0097:294-328`; `form_fleet` `0096:449-465` inserts into
  `public.fleets`; `commission_ship` `0096:416-447` is "THE ONE PLACE A HULL IS PUT INTO THE
  `ships` TABLE" and inserts into `public.ships` (`0096:435-442`).
- `public.npc_fleets` holds route/roster data only (`0097:128-137`); `public.npc_line_hulls`
  (`20260818000167_a_merchant_sails_her_own_countrys_ships.sql:154-162`) maps a live class to a
  country's line class — a class-code rule, no cargo. `npc_hull_conversions` references
  `public.ships(id)` (`0167:173-180`).
- `world.npc_fleet_card` serves `s.cargo` straight off `public.ships`
  — `20260818000099_the_sea_shows_who_else_sails.sql:327`.
- Merchant trades run through `cmd.do_buy` / `cmd.do_sell`, hence `fleet_load` / `fleet_unload`,
  hence `ships.cargo` (`0092:14-15`).

**Ambiguities (item 2).** `public.player_storage.basis` is nullable (`0081:147`), so rows written
before 0081 (or by any writer that omits it) carry no cost. No column anywhere stores *market
value* of held goods: only cost (`ships.cargo_basis`, `player_storage.basis`) and the derived cost
readers. `fleet_stock_at_cost` is explicitly the cost, not the value (`0129:88-89`).

---

## 3. The price authority

### 3.1 `world.price(port, good)`

- Defined `20260818000005_every_price_is_derived_never_stored.sql:367-395`:
  `returns table (mid numeric, ask numeric, bid numeric, spread numeric)` (`:368`).
  - `mid` = `world.mid_price(port, good, pg.stock)` (`:386`)
  - `ask = round(mid * (1 + tax + spread/2), 2)` — "what you pay" (`:392`)
  - `bid = round(mid * (1 - spread/2) * (1 - tax), 2)` — "what you receive" (`:393`)
- Re-cut in `20260818000170_a_price_says_where_it_is_going.sql:251-268`: the quay's terms moved to
  `world.price_terms` (`0170:210-222`) and the two sides to `world.price_sides`
  (`0170:224-233`), where the bid is also multiplied by `public.city_bid_factor(port)`
  (1 while the city's purse is dark; falls toward `city_bid_floor` as the purse empties —
  `0122:277-292`). The mid still comes from `world.mid_price`, which since 0173/0194 includes the
  haul and the glut.
- `world.price` is granted to `authenticated` (`0005:480`); `world.quote` is **not** (revoked,
  `20260818000083_a_manifest_is_one_order.sql:264-273`).

### 3.2 The execution price

- `world.quote(port, good, qty, side, limit, fleet)` is "THE stepped execution price, and the only
  price the money moves at" — `0083:264-268`. It walks the stock in `trade_step_tuns` steps
  (10 t), repricing each step (`0005:398-461`, `0022:353-421`).
- Since 0169 its body is `world.quote_priced(port, good, qty, side, limit, fleet, spread, nohag,
  tax, bidf)`; `world.quote` is the wrapper that hands over no terms
  — `20260818000169_a_day_is_counted_once_and_a_quay_is_read_once.sql:513-563`, wrapper
  `0169:715-723`; terms reader `world.quote_terms` `0169:484-507`.
- Further re-cuts: haul (`0173:332-…`), glut (`0194:188-198`), the signed press
  (`20260818000254_a_trade_moves_the_price_both_ways.sql:20-29`), the real-time press
  (`0271`).
- A sale raises stock, so a large lot fetches a *lower* `avg_price` than the spot bid
  (`0005:445-450`); `total` is the only figure the purse moves by (`0083:264-268`).

### 3.3 Which field is the fair "current value" of a hold

The chain stores and serves three usable figures, and no single "valuation" function:

| figure | meaning | where |
|---|---|---|
| `world.price.mid` | the market's reference price at current stock | `0005:390`, `0170:267` |
| `world.price.bid` | cash for **one** tun sold here now, after spread/tax and the city's bid factor | `0005:393`, `0170:224-233` |
| `world.quote(..., 'sell').total` / `avg_price` | actual cash for **this quantity**, walked in 10-tun steps | `0083:264-268`, `0169:513-563` |

The final purse delta of a sale is **not** the quote total: `public.profit_tax` is charged on the
profit (`0122:294-305`, re-cut to the seller's rate `20260818000147_a_city_has_a_mayor.sql:152-165`)
and `public.port_fee_collect` takes an owed dock fee out of the sale
(`20260818000237_every_port_charges_and_takes_a_minute.sql:294-327`).

**Ambiguities (item 3).** "Fair current value for liquidating a hold" is not an existing field or
function. `mid` is the neutral reference; `bid` is the one-tun cash; the sell quote's `avg_price` is
the cash for a specific lot. The repo contains no `world.value*` / `public.*valuation*` function
(grep: only `world.price`, `price_outlook` `0170:408`, `price_why` `0185:335`, `price_series`
`0226:327`, and the cost-based `fleet_stock_at_cost`, `npc_worth`, `player_worth`). Which of the
three the liquidation migration should quote is a design choice not recorded in the code.

---

## 4. The quay's roster

- Current authority: `public.port_offered_goods(p_port uuid) returns table (good_id uuid)`,
  `language sql stable parallel safe`, body
  `select s.good_id from public.port_specialties s where s.port_id = p_port`
  — `20260818000136_a_ranking_reads_the_quay_once.sql:274-281`; comment `:282-287`; revoked from
  every client role `:287`.
- `public.port_offers(p_port, p_good)` is membership in it — created
  `20260818000061_a_city_sells_only_what_its_roster_names.sql:240-260`, re-cut to call
  `port_offered_goods` in `0136:292-297`.
- It reads `public.port_specialties` — `20260818000002_the_static_world_exists.sql:137-146`
  (PK `(port_id, good_id)`; the authored "known for" roster).
- There is **no `world.offered`** function anywhere in `supabase/`, `src/` or `docs/`
  (repo-wide grep returns nothing).
- Readers today (all server-side): `world.affinity_for` (`0136:298-316`), `world.trade_routes`
  (`0136:314-316`), `world.haul_rows` (`0173:247-269`), `public.price_path`
  (`0173:173`, `0173:197`, `0173:261`, `0173:470`), `public.restock_rate`
  (`0171:479`, `0212:220`, `0224:152`), `cmd.do_sell`'s own probe in `0194:381`.
- The intended re-cut target is `public.city_production(port_id, good_id, rank)`, PK
  `(port_id, good_id)`, `unique (port_id, rank)`, 1-2 rows per harbour
  — `20260818000280_every_city_makes_one_or_two_things.sql:1594-1606`; its comment says
  "The quay does not read this yet; public.port_offered_goods will be re-cut to it in the sim
  slice." `0280:29-39` names this as slice step 1 (`0280:33`).

**Ambiguities (item 4).** `port_offered_goods` filters by port only; there is no per-good variant.
Roster membership is separate from the existence of a `port_goods` market row — a city can hold a
`port_goods` row for a good it does not offer (this is why 0194:381 tests membership before a
sale). Whether the re-cut keeps `port_specialties` as well, or replaces it entirely, is not stated
anywhere in the repo.

---

## 5. Where a demand premium would attach

### 5.1 The price pipeline, in order

1. `world.mid_terms(port, good)` — THE reader of a market row's terms.
   Created `20260818000134_every_arrival_is_answered_in_time.sql:385-419`; amended
   `0173:319-327` (+ haul) and `0194:176-183` (+ glut).
   Current OUT row:
   `m_base, m_affinity, m_demand, m_haul, m_glut, m_target, m_drift, m_season, m_dev,
   m_elasticity, m_dev_discount, m_band_lo, m_band_hi`.
   It reads `goods.base_value`, `port_goods.affinity/demand/haul/glut/stock_target/drift/
   season_mod`, `ports.dev_commerce`, and the four price knobs, and refuses a missing row with
   `E_NO_SUCH_GOOD`.
2. `world.mid_from_terms(...)` — THE price expression.
   Created 12-arg `20260818000066_a_region_wants_what_it_wants.sql:268-298`;
   + `p_haul` after the band (`0173:316-318`); + `p_glut` (`0194:162-174`).
   Current arithmetic: `base × affinity × demand × (target/stock)^elasticity × (1+drift) ×
   (1+season) × (1−dev_discount×dev)`, **banded** to `[band_lo×base, band_hi×base]`,
   **then** `× haul`, **then** `× (1 − glut)`.
   Band-after-demand is deliberate (`0066:286-288`).
3. `world.mid_price(port, good, stock)` — the row-at-a-time door
   (`0005:326-365`; re-cut `0134:427-463`, `0173:328-331`, `0194:185-187`).
4. `world.quote_priced(...)` — the stepped quoter (`0169:513-563`; `0173`, `0194:188-198`,
   `0254`, `0271`).
5. `world.quote(...)` — wrapper (`0169:715-723`).
6. `world.price(port, good)` — mid/ask/bid (`0005:367-395`, `0170:251-268`), and
   `world.market(port)` — the per-good JSON payload with `buy`/`sell`/`mid`, `range_lo`,
   `range_hi` (`20260818000032_a_good_is_as_rare_as_the_ports_that_make_it.sql:189-263`;
   re-cut `0137`, `0173:355-359`, `0194:229-234`).
7. `world.price_why(port, good)` — the term-by-term multiplier list, created
   `0185:335-400`, re-cut `0194:250-254`. Its comment asserts "the terms multiply back to the mid"
   (`0185:342-347`).

### 5.2 The existing demand multiplier

- `public.port_goods.demand numeric(6,3) not null default 1.000 check (demand > 0)`
  — `0066:256-265`. Comment: "What this city pays for this KIND of good, as a multiple — the
  DEMAND half of the price, where affinity is the supply half. Derived by world.demand_for()…
  NEVER SERVED."
- `world.demand_for(port, good)` is THE derivation; since 0185 it is
  `round(world.region_taste(port, good) × world.faith_taste(port, good), 3)`
  — `20260818000185_a_faith_wants_what_it_wants.sql:280-292`; readers `world.region_taste`
  `0185:261-…`, `world.faith_taste` `0185:248-…`.
- 0185's stated method is the precedent: it re-derived `port_goods.demand` and **no pricing
  function changed** — "The price reads the same column through world.mid_terms as before: NO
  pricing function changes (mid_from_terms, mid_terms, quote_priced are untouched)"
  (`0185:19-27`, re-derive `0185:320-330`).

### 5.3 The named seam for an input-demand premium

- `0280:29-39` states, verbatim, that the sim slice will
  "add the input-demand premium for city_inputs to **world.mid_terms / world.quote_priced**"
  (`0280:33-34`), after "re-cut public.port_offered_goods to read city_production" (`0280:33`).
- The data it would read exists only in 0280 and is dark:
  `public.city_inputs(p_port uuid) returns table (good_id uuid)` — recipe ingredients of the city's
  produced goods minus what it produces itself — `0280:2080-2097`;
  `public.city_wants_input(port, good)` predicate `0280:2099-2106`; both server-only
  (`0280:2108-2109`). `public.goods_recipes` `0280:805`, `public.city_production` `0280:1594`.

**Ambiguities (item 5).** There are two structurally different seams and the repo picks neither in
code:

1. **Materialised column** — fold the premium into `port_goods.demand` (re-derived by a
   `world.demand_for`-style function) and change no pricing body, exactly as 0185 did
   (`0185:19-27`). The premium would then sit *inside* the band (bounded by
   `price_band_lo/hi × base`, `0066:286-298`).
2. **New expression term** — add a term to `world.mid_from_terms` + `world.mid_terms` and re-cut
   every caller, as 0173 did for haul and 0194 for glut (the caller list for haul is in
   `0173:45-49`: `mid_price`, `quote_priced`, `price_path`, `market`, `mid_terms`). Placed before
   the band it is bounded; placed after the band (like haul/glut) it is not.

0280 names `world.mid_terms / world.quote_priced` (`0280:34`), which is seam 2's vocabulary; but
0185 shows seam 1 is equally reachable through the same readers. Nothing in the repo resolves
which, and nothing yet states whether the premium is a multiplier, a sum, or scaled by
`demand_amplitude`. `price_why` would also need a row for any new term to keep its
"terms multiply back to the mid" claim (`0185:342-347`, `0194:250-254`).

---

## 6. Existing money-writer patterns

### 6.1 The purse writer and its invariant

- `public.credit(p_player, p_kind, p_delta, p_ref_event default null) returns bigint` — the only
  way `players.ducats` moves; locks the row `for update`, refuses `< 0` with
  `E_INSUFFICIENT_FUNDS`, writes `public.ledger (kind, ducats_delta, balance_after)`, returns the
  new balance — `0004:216-245`.
- `public.emit_event(player, kind, payload) returns uuid` — the only event writer —
  `0004:248-259`.
- Invariant: `Σ ledger.ducats_delta = players.ducats`, enforced by two deferred constraint triggers
  — `0004:205-213`.
- Both are server-only (`0004:340-344`).

### 6.2 The closed-economy guard (must be respected by any new credit)

- `public.economy_closed()` — the one reader of `world_config.economy_closed`
  — `20260818000228_the_books_say_what_moves.sql:74-86`.
- `public.mint_guard(kind, delta)` — refuses a **positive** delta of a **minted** kind while the
  economy is closed *and* the purses are lit; `E_NO_NEW_GOLD` — `0240:236-259`.
- `public.credit` calls it unless `byeharu.paid_by_city = 'on'` — `0240:264-275`;
  `public.treasury_post` always — `0240:276-284`; `public.city_pays` sets that GUC for its own
  credit — `0240:285-293`.
- Which kinds are minted is `public.stats_flow_words.side` — `0214:239-274`:
  minted = `IMPORT_DEMAND`, `EARNINGS`, `SEED`, `CROWN_AID`, `GRANT`, `FOUNDING`, `NPC_REFOUND`
  (`0214:248-255`); removed = `CROWN_TAX` (`0214:256`); `SELL`, `BUY`, `TAX`, `WAGES`,
  `PROVISION`, `REPAIR`, `HIRE`, `SHARE`, `DIVIDEND`, `DONATION`, `WORKS_IN/OUT`, `BOUNTY`,
  `BOUNTY_LAPSED`, `TOW`, `INSURANCE`, `INSURANCE_PAID` are **moved** (`0214:257-274`).
  A kind absent from the table counts as moved and wears `initcap(kind)` (`0214:245-247`), but
  0214's self-assert fails a day whose flows carry an unlisted kind (`0214:913-922`).

### 6.3 The house↔city movers

- `public.pay_city(player, port, kind, amount, event)` = `credit(−amount)` then
  `treasury_post(+amount)` — `0122:344-361`.
- `public.city_pays(port, player, kind, amount, event)` = `treasury_post(−amount)` then
  `credit(+amount)`, house row locked first — `0122:363-379`.
- `public.treasury_post(port, kind, delta, player, event, always)` — the one city-flow INSERT,
  `E_CITY_BROKE` on an uncovered outflow, harbour advisory lock — `0122:307-342`.
- Readers: `treasury_balance` / `city_surplus` / `city_can_spend` `0122:220-250`.

### 6.4 The charges

- `public.profit_tax(port, profit, player default null)` — tax on a sale's profit only; 0 while the
  purses are dark — `0122:294-305`, re-cut `0147:152-165`.
- `world.tax_rate(port, player default null)` — `0147:119-120` (re-cut `0237:437`).
- `public.pay_wages(fleet, port, profit, event)` — `20260818000128_wages_are_paid_from_profit.sql:159-195`.
- `public.port_fee_collect(player, port, net)` — an owed dock fee out of a sale, up to its net —
  `0237:294-327`.
- `public.debt_owe(player, port, kind, ducats, at)` — the one writer of owing —
  `0241:154-177`; `company_owed` `0241:179-190`.

### 6.5 The existing sale path (`cmd.do_sell`) — the whole goods→cash chain

Created `0022:770-838`; money and books re-cut by 0081, 0122, 0128, 0147, 0194, 0237, 0254, 0271,
0273. In order it:

1. requires the fleet `DOCKED` and the good tradeable in the port's culture (`0022:786-796`);
2. reads `fleet_cargo_qty` and resolves the quantity (`0022:798-806`);
3. applies the daily cap (`0022:803-806`);
4. reads the haggle concession and calls `world.quote(..., 'sell', ...)` (`0022:810-816`);
5. when the city's purse is lit: shrinks the lot to what `treasury_balance` covers, else
   `E_CITY_BROKE` (`0122:495-517`);
6. `fleet_unload` (`0022:818`), writes `port_goods.stock` (and glut/press since 0194:236-242,
   0254);
7. writes `public.trade_daily` (`0022:821-823`);
8. pays the house: `public.city_pays(port, player, 'SELL', q.total, …)` (lit) — the pre-0122
   `credit(..., 'SELL', …)` is replaced by this slice (`0122:527-531`);
9. `emit_event` SOLD with basis/cost/profit/tax/net (`0022:831-834`, `0122:532-539`);
10. charges `profit_tax` and pays it to the city with `pay_city(..., 'TAX', …)`
    (`0122:521-526`, `:540-543`; seller's rate `0147:284-288`);
11. `pay_wages` (`0128:231-249`; still at `0237:463`);
12. `port_fee_collect` (`0237:462-469`).

The buy side is the mirror: `public.pay_city(player, port, 'BUY', q.total, …)` (lit) replaces
`credit(..., 'BUY', −q.total, …)` — `0122:553-557`; `cmd.do_buy` original at `0022:761-764`.

**Ambiguities (item 6).** There is no existing liquidation / quick-sell / free-sell function
(repo-wide grep for `liquidat` finds nothing in `supabase/` or this design folder). The only
goods→cash path today is `cmd.do_sell`, with its preconditions (DOCKED fleet, culture/roster
checks, daily cap, stock/glut/press writes, SOLD event). Reusing `cmd.do_sell` vs. writing a new
function that calls `public.credit` + `city_pays` is not decided in the repo. Two hard facts any
new money path must satisfy: (a) every purse change goes through `public.credit` or the
house↔city movers, or the deferred reconciliation triggers abort the transaction (0004:205-213);
(b) while the economy is closed and the purses are lit, a positively-credited **minted** kind is
refused (`0240:236-259`) — a sale's `SELL` kind is `moved` (`0214:257`), so it passes either way,
but a new kind must be registered in `stats_flow_words` (`0214:913-922`).

---

## Appendix — 0280's own list of what the sim slice must do (quoted, not a plan)

`20260818000280_every_city_makes_one_or_two_things.sql:29-39`:

1. re-cut `public.port_offered_goods` to read `city_production` (the quay sells what is made);
2. add the input-demand premium for `city_inputs` to `world.mid_terms` / `world.quote_priced`;
3. add the real-time region factor;
4. re-derive `port_goods.affinity` and rarity from `city_production` (they still read
   `port_specialties`), and serve `tier` / `is_raw` on snapshot/market.

0280 also asserts that `port_offers`, `world.price_why`, `world.mid_terms`, `world.quote`,
`public.restock_rate` and `public.port_offered_goods` are byte-identical before and after it
(`0280:30-32`).
