// ═══════════════════════════════════════════════════════════════════════════════════════════════
// build-real-world-prices.mjs — emit 0283 from the researched real-world raw prices
//
// WHAT IT WRITES
//   * supabase/migrations/20260818000283_the_raw_materials_cost_what_they_cost.sql
//   * data/goods.json — the `baseValue` of the same 342 raw goods, so the world guard stays green.
//
// THE ONE SOURCE
//   docs/design/raw-materials-economy/RAW_GOODS_REAL_WORLD.tsv
//     code | name | old_base_value | new_base_value | basis | note
//   342 rows, one per tier-0 raw good. `new_base_value` is already RESOLVED in database units
//   (the same units public.goods.base_value holds), so this generator maps code -> new_base_value.
//   It never re-derives a price: the research (docs/research/REAL_WORLD_RAW_PRICES.md) owns that.
//
// THE TRANSFORM THAT PRODUCED THE TSV (for the next exponent, run it in the research pipeline)
//   new_base_value = clamp(660 * (price_d_per_lb / 10850) ** 0.45, 1, 660)
//   Gold stays the anchor at 660; a different exponent re-resolves the TSV, then re-run this file.
//
// WHY data/goods.json IS PATCHED
//   The database's base_value is the midpoint of goods.json's `baseValue` band times the live
//   `goods_price_level` knob (0208 = 0.2). world-guard compares the two, so a migration that moves
//   the database without moving the data file turns the guard red. Each re-based raw good becomes a
//   POINT band [x, x] where x = new_base_value / 0.2: the new research resolves one value, so
//   inventing a spread around it would be a second, unfounded fact. A row whose current midpoint
//   already yields its TSV value (gold, unchanged) is left exactly as authored.
//
// IDEMPOTENT: running it twice writes the same migration and the same goods.json (a point band
// whose midpoint already equals the target is left alone).
//
// THIS FILE IS A GENERATOR, never a migration. Run it after the TSV changes.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { generateShips, SHIPS_FILE } from './build-ships.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const TSV = path.join(ROOT, 'docs', 'design', 'raw-materials-economy', 'RAW_GOODS_REAL_WORLD.tsv')
const GOODS = path.join(ROOT, 'data', 'goods.json')
const MIGRATION_NAME = '20260818000283_the_raw_materials_cost_what_they_cost.sql'

// The live world_config goods_price_level (0208). The database value is data midpoint × this.
const PRICE_LEVEL = 0.2
// The research transform, recorded so a reviewer can see where the TSV came from.
const TRANSFORM = { gold: 660, base_d_per_lb: 10850, exponent: 0.45, floor: 1, ceiling: 660 }

// ── TSV ────────────────────────────────────────────────────────────────────────────────────────
function parseTsv(text) {
  const rows = text.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.length > 0)
  const header = rows.shift().split('\t')
  return rows.map((line) => {
    const cells = line.split('\t')
    if (cells.length !== header.length) {
      throw new Error(`TSV row has ${cells.length} columns, header has ${header.length}: ${line.slice(0, 60)}`)
    }
    return Object.fromEntries(header.map((h, i) => [h, cells[i]]))
  })
}

const tsvRows = parseTsv(readFileSync(TSV, 'utf8'))
const goodsDoc = JSON.parse(readFileSync(GOODS, 'utf8'))
const goodsById = new Map(goodsDoc.goods.map((g) => [g.id, g]))

// ── Validate the input before writing anything ────────────────────────────────────────────────
if (tsvRows.length !== 342) throw new Error(`RAW_GOODS_REAL_WORLD.tsv has ${tsvRows.length} rows, expected 342`)
const rawCount = goodsDoc.goods.filter((g) => (g.tier ?? 0) === 0).length
if (rawCount !== 342) throw new Error(`data/goods.json has ${rawCount} raw (tier 0) goods, expected 342`)

const seen = new Set()
const prices = []
for (const r of tsvRows) {
  if (!r.code || !r.new_base_value) throw new Error(`TSV row missing code/new_base_value: ${JSON.stringify(r)}`)
  if (seen.has(r.code)) throw new Error(`TSV code ${r.code} appears twice`)
  seen.add(r.code)

  const good = goodsById.get(r.code)
  if (!good) throw new Error(`TSV code ${r.code} is not in data/goods.json`)
  if ((good.tier ?? 0) !== 0) throw new Error(`TSV code ${r.code} is tier ${good.tier}, not a raw good`)

  const oldValue = Number(r.old_base_value)
  const newValue = Number(r.new_base_value)
  if (!Number.isFinite(oldValue) || oldValue <= 0) throw new Error(`TSV ${r.code}: bad old_base_value ${r.old_base_value}`)
  if (!Number.isFinite(newValue) || newValue < TRANSFORM.floor || newValue > TRANSFORM.ceiling) {
    throw new Error(`TSV ${r.code}: new_base_value ${r.new_base_value} is outside [${TRANSFORM.floor}, ${TRANSFORM.ceiling}]`)
  }
  // The TSV was cut against the catalogue as it stands: the current midpoint × goods_price_level
  // must be either the pre-rebase value (a fresh catalogue) or the TSV's own new value (the file
  // was already generated once). Anything else means the TSV and the catalogue have parted.
  const current = ((good.baseValue[0] + good.baseValue[1]) / 2) * PRICE_LEVEL
  if (Math.abs(current - oldValue) > 1e-6 && Math.abs(current - newValue) > 1e-6) {
    throw new Error(
      `TSV ${r.code}: the catalogue holds ${current.toFixed(4)}, neither the TSV old ${oldValue} nor new ${newValue}; ` +
      'the TSV was cut against a different catalogue',
    )
  }
  prices.push({ code: r.code, newValue })
}
for (const g of goodsDoc.goods) {
  if ((g.tier ?? 0) === 0 && !seen.has(g.id)) throw new Error(`raw good ${g.id} has no TSV row`)
}

// ── data/goods.json: a point band whose midpoint × 0.2 is the (unchanged) change ─────────────
const targetMid = (newValue) => Math.round((newValue / PRICE_LEVEL) * 1e6) / 1e6
let patched = 0
for (const p of prices) {
  const good = goodsById.get(p.code)
  const mid = (good.baseValue[0] + good.baseValue[1]) / 2
  const want = targetMid(p.newValue)
  if (Math.abs(mid - want) <= 1e-9) continue // already right (gold)
  good.baseValue = [want, want]
  patched += 1
}
writeFileSync(GOODS, JSON.stringify(goodsDoc, null, 2) + '\n', 'utf8')

// ── The ships, re-derived from the SAME goods file ───────────────────────────────────────────
// A hull whose goods overflow the builder's shed charges the excess at each moved good's middle
// price (scripts/build-ships.mjs shedFit). The raw re-base therefore re-values that excess, so the
// one ship generator must be re-run and its figures carried to the database in the same migration —
// otherwise data/ships.generated.json and the world-guard (DB == data) both go red. Everything else
// about a hull is unchanged; only build_cost and hull_recipes.ducats move.
const prevShips = (() => {
  try { return JSON.parse(readFileSync(path.join(ROOT, SHIPS_FILE), 'utf8')) } catch { return null }
})()
const ships = generateShips()
writeFileSync(path.join(ROOT, SHIPS_FILE), JSON.stringify(ships, null, 1) + '\n', 'utf8')
const hullsChanged = !prevShips ? ships.hulls.length : ships.hulls.filter((h) => {
  const prev = prevShips.hulls.find((x) => x.class === h.class)
  return !prev || prev.buildCost !== h.buildCost || prev.ducats !== h.ducats
}).length

// ── The migration ─────────────────────────────────────────────────────────────────────────────
const q = (s) => `'${String(s).replace(/'/g, "''")}'`
const valuesSql = prices
  .slice()
  .sort((a, b) => a.code.localeCompare(b.code))
  .map((p) => `  (${q(p.code)}, ${p.newValue.toFixed(2)}::numeric)`)
  .join(',\n')
const hullSql = ships.hulls
  .slice()
  .sort((a, b) => a.class.localeCompare(b.class))
  .map((h) => `  (${q(h.class)}, ${h.buildCost}, ${h.ducats})`)
  .join(',\n')

const sql = `-- ═══════════════════════════════════════════════════════════════════════════════════════════════
-- 0283 — THE RAW MATERIALS COST WHAT THEY COST
--        The second half of the owner-approved sim slice (docs/OWNER_REQUESTS.md row 224): every
--        raw material's public.goods.base_value is re-based on its real-world age-of-sail price.
--        DATA ONLY — the catalogue update and the hull costs that derive from it. No pricing,
--        restock, demand, affinity or quay function moves.
-- ═══════════════════════════════════════════════════════════════════════════════════════════════
--
-- THE OWNER (2026-10-30): "the raw material prices should be made in accordance with the real world."
--
-- GENERATED by scripts/build-real-world-prices.mjs from
--   docs/design/raw-materials-economy/RAW_GOODS_REAL_WORLD.tsv
-- the research deliverable described in docs/research/REAL_WORLD_RAW_PRICES.md. Do not hand-edit:
-- edit the TSV (or re-resolve it with a different exponent) and run the generator again.
--
-- THE TRANSFORM THAT PRODUCED THE TSV
--   new_base_value = clamp(660 * (price_d_per_lb / 10850) ** ${TRANSFORM.exponent}, ${TRANSFORM.floor}, ${TRANSFORM.ceiling})
--   Gold is the anchor and is unchanged at ${TRANSFORM.gold}.00. The TSV already holds the resolved
--   value per good, so this file writes it verbatim and never recomputes it.
--
-- ── WHAT LANDS HERE ──────────────────────────────────────────────────────────────────────────
--   * public.goods.base_value for exactly the 342 raw goods, from the TSV's new_base_value column.
--     data/goods.json carries the same figures (a point band whose midpoint × goods_price_level
--     0.2 equals the row), so the world guard stays green.
--   * The cost of the 100 generated hulls. A hull whose goods overflow the builder's shed charges
--     the excess at each moved good's middle price (scripts/build-ships.mjs shedFit), so re-basing
--     the raw goods necessarily re-values that line. The same one generator is re-run
--     (data/ships.generated.json) and this file carries its build_cost / hull_recipes.ducats for
--     every hull; the hulls whose shed-overflow includes a re-based good move, the rest are set to
--     the value they already hold. The goods QUANTITIES do not move (they depend on bulk, not
--     price).
--
-- ── WHAT IT DOES NOT TOUCH ───────────────────────────────────────────────────────────────────
--   * No crafted (tier 1-3) good's base_value: their value is recipe/Forge driven and a separate
--     decision. Asserted below.
--   * No price / restock / demand / affinity / quay function; no port_goods row; no stored price.
--   * No ship column but build_cost / hull_recipes.ducats (asserted by digest).
--   * The liquidation (0282) has already converted every held trade good to cash at the OLD
--     value. 0282 MUST be applied before this file: migrations deploy in strict number order, and
--     liquidating at the pre-rebase value is the whole point of the ordering.
--
-- Depends on: 0280 (goods.tier/is_raw), 0282 (the liquidation), 0208 (goods_price_level),
--             0135/0162/0166 (the ship classes and their hull recipes).
-- ═══════════════════════════════════════════════════════════════════════════════════════════════

-- ── 0. THE 342 PRICES, AS DATA ────────────────────────────────────────────────────────────────
create temp table raw_prices_0283 on commit drop as
select * from (values
${valuesSql}
) v(code, new_base_value);

-- ── 1. GUARD (run after 0280; refuse a catalogue or a TSV that is not the one this file was cut
--       against) ────────────────────────────────────────────────────────────────────────────────
do $guard$
begin
  perform set_config('statement_timeout', '15min', true);
  perform set_config('lock_timeout', '5s', true);
  if not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'goods' and column_name = 'tier') then
    raise exception '0283 refuses: goods.tier is missing — 0280 (the tier economy) must land first';
  end if;
  if (select count(*) from public.goods) <> 629 then
    raise exception '0283 refuses: the catalogue is % goods, this file was cut against 629',
      (select count(*) from public.goods);
  end if;
  if exists (select 1 from raw_prices_0283 p left join public.goods g on g.code = p.code where g.id is null) then
    raise exception '0283 refuses: a TSV code is missing from goods';
  end if;
  if exists (select 1 from raw_prices_0283 p join public.goods g on g.code = p.code where g.tier <> 0) then
    raise exception '0283 refuses: % is not a raw (tier 0) good — this file re-bases raw materials only',
      (select p.code from raw_prices_0283 p join public.goods g on g.code = p.code where g.tier <> 0 limit 1);
  end if;
  if (select count(*) from public.goods where tier = 0) <> (select count(*) from raw_prices_0283) then
    raise exception '0283 refuses: % raw goods but % TSV rows',
      (select count(*) from public.goods where tier = 0), (select count(*) from raw_prices_0283);
  end if;
end $guard$;

-- ── 2. THE PRE-IMAGE (read by the probe, never written) ──────────────────────────────────────
create temp table pre_0283 on commit drop as
select code, tier, base_value from public.goods;

create temp table pre_0283_digest on commit drop as
select md5(coalesce(string_agg(g.code || '|' || g.base_value, E'\\n' order by g.code), '')) as goods_hash,
       count(*) as goods_n
  from public.goods g;

create temp table pre_hull_costs_0283 on commit drop as
select c.code, c.build_cost, r.ducats
  from public.ship_classes c join public.hull_recipes r on r.class_code = c.code;

-- A digest over every ship column EXCEPT build_cost (and every recipe column except ducats): the
-- only ship facts this file may move are those two.
create temp table pre_hull_digest_0283 on commit drop as
select md5(coalesce(string_agg(c.code || '|' || c.name || '|' || c.family || '|' || c.rig || '|' ||
        c.hold || '|' || c.crew_required || '|' || c.crew_max || '|' || c.speed_kn || '|' ||
        c.durability || '|' || c.guns || '|' || c.draft || '|' || c.build_hours || '|' || c.tier || '|' ||
        c.handling || '|' || c.armour || '|' || c.attack || '|' || c.accuracy || '|' || c.reach || '|' ||
        c.sighting || '|' || c.wave, E'\\n' order by c.code), '')) as classes_hash,
       md5(coalesce(string_agg(r.class_code || '|' || r.yard_tier || '|' || r.note,
        E'\\n' order by r.class_code), '')) as recipes_hash
  from public.ship_classes c join public.hull_recipes r on r.class_code = c.code;

-- ── 3. THE ONE UPDATE (VALUES-driven, keyed on goods.code; tier 0 only) ──────────────────────
create temp table updated_0283 (code text primary key) on commit drop;
with upd as (
  update public.goods g
     set base_value = p.new_base_value
    from raw_prices_0283 p
   where g.code = p.code
     and g.tier = 0
  returning g.code
)
insert into updated_0283 (code) select code from upd;

-- ── 3b. THE SHIP COSTS THE RE-BASE MOVES ───────────────────────────────────────────────────────
-- The one ship generator's figures for all 100 generated hulls (data/ships.generated.json, re-run
-- by scripts/build-real-world-prices.mjs after it patches data/goods.json). A hull's goods line is
-- unchanged; only the cost of the excess that spills out of the shed follows the new raw prices.
create temp table hull_costs_0283 on commit drop as
select * from (values
${hullSql}
) v(code, build_cost, ducats);

update public.ship_classes c set build_cost = h.build_cost
  from hull_costs_0283 h where c.code = h.code;
update public.hull_recipes r set ducats = h.ducats
  from hull_costs_0283 h where r.class_code = h.code;

-- ── 4. SELF-ASSERT (its own probe rows only; the reverse runs in a rolled-back subtransaction) ─
do $$
declare
  v_updated   int;
  v_bad       int;
  v_pair      int;
  v_hash      text;
  v_price_rec record;
  v_port_rec  record;
  v_good_rec  record;
begin
  -- (a) Exactly the 342 rows this file meant to write — counted from the UPDATE's own RETURNING.
  select count(*) into v_updated from updated_0283;
  if v_updated <> 342 then
    raise exception '0283 self-assert FAIL: % rows updated, expected 342', v_updated;
  end if;
  if (select count(*) from public.goods) <> 629 then
    raise exception '0283 self-assert FAIL: the catalogue is % goods, expected 629', (select count(*) from public.goods);
  end if;

  -- (b) Every raw good now carries its TSV row, every TSV row resolved, no raw good is missing.
  select count(*) into v_bad
    from raw_prices_0283 p join public.goods g on g.code = p.code
   where g.base_value is distinct from p.new_base_value;
  if v_bad <> 0 then
    raise exception '0283 self-assert FAIL: % raw good(s) do not carry their TSV value', v_bad;
  end if;
  select count(*) into v_bad from raw_prices_0283 p left join public.goods g on g.code = p.code where g.id is null;
  if v_bad <> 0 then
    raise exception '0283 self-assert FAIL: % TSV row(s) did not resolve to a good', v_bad;
  end if;
  select count(*) into v_bad
    from public.goods g
   where g.tier = 0 and not exists (select 1 from raw_prices_0283 p where p.code = g.code);
  if v_bad <> 0 then
    raise exception '0283 self-assert FAIL: % raw good(s) have no TSV row', v_bad;
  end if;

  -- (c) No crafted good moved.
  select count(*) into v_bad
    from public.goods g join pre_0283 p on p.code = g.code
   where g.tier >= 1 and g.base_value is distinct from p.base_value;
  if v_bad <> 0 then
    raise exception '0283 self-assert FAIL: % crafted good(s) moved — this file re-bases raw materials only', v_bad;
  end if;

  -- (c2) The 100 generated hulls carry the one generator's cost figures, and no other ship column
  --      moved (only build_cost / hull_recipes.ducats are allowed to).
  select count(*) into v_bad from hull_costs_0283;
  if v_bad <> 100 then
    raise exception '0283 self-assert FAIL: % hull cost row(s), expected 100', v_bad;
  end if;
  select count(*) into v_bad
    from hull_costs_0283 h
    left join public.ship_classes c on c.code = h.code
    left join public.hull_recipes r on r.class_code = h.code
   where c.code is null or r.class_code is null
      or c.build_cost is distinct from h.build_cost or r.ducats is distinct from h.ducats;
  if v_bad <> 0 then
    raise exception '0283 self-assert FAIL: % hull(s) do not carry the generator''s cost figures', v_bad;
  end if;
  if (select md5(coalesce(string_agg(c.code || '|' || c.name || '|' || c.family || '|' || c.rig || '|' ||
        c.hold || '|' || c.crew_required || '|' || c.crew_max || '|' || c.speed_kn || '|' ||
        c.durability || '|' || c.guns || '|' || c.draft || '|' || c.build_hours || '|' || c.tier || '|' ||
        c.handling || '|' || c.armour || '|' || c.attack || '|' || c.accuracy || '|' || c.reach || '|' ||
        c.sighting || '|' || c.wave, E'\\n' order by c.code), ''))
      from public.ship_classes c join public.hull_recipes r on r.class_code = c.code)
     <> (select classes_hash from pre_hull_digest_0283)
     or (select md5(coalesce(string_agg(r.class_code || '|' || r.yard_tier || '|' || r.note,
        E'\\n' order by r.class_code), ''))
           from public.ship_classes c join public.hull_recipes r on r.class_code = c.code)
        <> (select recipes_hash from pre_hull_digest_0283) then
    raise exception '0283 self-assert FAIL: a ship column other than build_cost / hull_recipes.ducats moved';
  end if;

  -- (d) The closed economy still prices every produced/input pair (0280's pair set): mid, ask and
  --     bid finite and positive, ask > bid, and price_why returns without raising.
  v_pair := 0;
  for v_port_rec in select id from public.ports where kind = 'HARBOUR' loop
    for v_good_rec in
      select cp.good_id from public.city_production cp where cp.port_id = v_port_rec.id
      union
      select ci.good_id from public.city_inputs(v_port_rec.id) ci
    loop
      v_pair := v_pair + 1;
      select * into v_price_rec from world.price(v_port_rec.id, v_good_rec.good_id);
      if v_price_rec.mid is null or v_price_rec.mid <= 0
         or v_price_rec.ask is null or v_price_rec.ask <= 0
         or v_price_rec.bid is null or v_price_rec.bid <= 0
         or v_price_rec.ask <= v_price_rec.bid
         or v_price_rec.mid::text in ('NaN', 'Infinity', '-Infinity') then
        raise exception '0283 self-assert FAIL: price at % / % is not finite and positive: %',
          v_port_rec.id, v_good_rec.good_id, v_price_rec;
      end if;
      perform world.price_why(v_port_rec.id, v_good_rec.good_id);
    end loop;
  end loop;
  if v_pair < 464 then
    raise exception '0283 self-assert FAIL: the price probe examined % pairs, fewer than the 464 production rows', v_pair;
  end if;

  -- (e) REVERSIBILITY, in a rolled-back subtransaction: put every base_value back, prove the
  --     digest equals the pre-image, then roll the probe back (the migration keeps its result).
  begin
    update public.goods g set base_value = p.base_value from pre_0283 p where g.code = p.code;
    update public.ship_classes c set build_cost = p.build_cost
      from pre_hull_costs_0283 p where c.code = p.code;
    update public.hull_recipes r set ducats = p.ducats
      from pre_hull_costs_0283 p where r.class_code = p.code;

    select md5(coalesce(string_agg(g.code || '|' || g.base_value, E'\\n' order by g.code), '')) into v_hash
      from public.goods g;
    if v_hash <> (select goods_hash from pre_0283_digest)
       or (select count(*) from public.goods) <> (select goods_n from pre_0283_digest) then
      raise exception '0283 self-assert FAIL: the reverse does not restore the goods pre-image';
    end if;
    if (select md5(coalesce(string_agg(c.code || '|' || c.name || '|' || c.family || '|' || c.rig || '|' ||
          c.hold || '|' || c.crew_required || '|' || c.crew_max || '|' || c.speed_kn || '|' ||
          c.durability || '|' || c.guns || '|' || c.draft || '|' || c.build_hours || '|' || c.tier || '|' ||
          c.handling || '|' || c.armour || '|' || c.attack || '|' || c.accuracy || '|' || c.reach || '|' ||
          c.sighting || '|' || c.wave, E'\\n' order by c.code), ''))
        from public.ship_classes c join public.hull_recipes r on r.class_code = c.code)
       <> (select classes_hash from pre_hull_digest_0283)
       or (select md5(coalesce(string_agg(r.class_code || '|' || r.yard_tier || '|' || r.note,
          E'\\n' order by r.class_code), ''))
             from public.ship_classes c join public.hull_recipes r on r.class_code = c.code)
          <> (select recipes_hash from pre_hull_digest_0283) then
      raise exception '0283 self-assert FAIL: the reverse does not restore the ship pre-image';
    end if;
    raise exception using errcode = 'ZX283', message = 'reverse ok';
  exception when sqlstate 'ZX283' then
    null;
  end;

  raise notice '0283 self-assert ok: % raw goods re-based from the TSV (tier 0 only), no crafted good moved, 100 hulls carry the one generator''s cost figures, % produced/input price pairs finite and positive, reverse restores the pre-image',
    v_updated, v_pair;
end $$;
`

writeFileSync(path.join(ROOT, 'supabase', 'migrations', MIGRATION_NAME), sql, 'utf8')

// ── Report ───────────────────────────────────────────────────────────────────────────────────
const byBasis = tsvRows.reduce((m, r) => ((m[r.basis] = (m[r.basis] ?? 0) + 1), m), {})
console.log(JSON.stringify({
  migration: MIGRATION_NAME,
  rows: prices.length,
  basis: byBasis,
  goodsJsonPatched: patched,
  hulls: { generated: ships.hulls.length, changedThisRun: hullsChanged },
  transform: TRANSFORM,
  priceLevel: PRICE_LEVEL,
}, null, 2))
