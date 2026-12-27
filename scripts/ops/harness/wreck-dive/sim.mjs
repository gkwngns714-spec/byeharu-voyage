// sim.mjs: THE ARITHMETIC OF 0613's KNOBS (pure; no database). node scripts/ops/harness/wreck-dive/sim.mjs
// A wreck: dive k comes up with chance p[k] and brings greatest(1, round(g[k] x base)) units; a failure loses the pile and ends it.
// base = wreck_stake_pct x cargo at cost / a unit's cost = wreck_stake_pct x the units of a one-good cargo.
// 1. exact average by stopping point, in units of base (base large: no rounding) and for real cargo sizes (rounding);
// 2. the same by 200,000 random wrecks a policy (a check of 1);
// 3. against a trip: 0597 measured a trip's profit at 8.7% of its cargo's cost (quartiles 2.7 / 7.1 / 10.4%); the pile is sold
//    with the cargo, so a found unit is worth a unit's cost plus the trip's margin.
const STEPS = [{ p: 0.85, g: 1 }, { p: 0.75, g: 1 }, { p: 0.65, g: 1.5 }, { p: 0.55, g: 2 }, { p: 0.45, g: 3 }]
const PCT = 0.01, CHANCE = 0.25, DAY_MAX = 8, MARGIN = 0.087, UNIT_MIN = 0.5
const units = (base, g, exact) => (exact ? g * base : Math.max(1, Math.round(g * base)))
/** The average pile aboard when she stops after `stop` dives (0: never dives), and the chance she fails on the way. */
function stopAt(base, stop, exact = false) {
  let alive = 1, pile = 0
  for (let k = 0; k < stop; k++) { alive *= STEPS[k].p; pile += units(base, STEPS[k].g, exact) }
  return { ev: alive * pile, fail: 1 - alive, pile }
}
const f = (x, d = 2) => x.toFixed(d)
console.log('1. EXACT, in units of base (no rounding)')
console.log('stop after | pile if it holds | chance it holds | average | the next dive risks / for / at')
for (let s = 1; s <= 5; s++) {
  const r = stopAt(1, s, true), n = STEPS[s]
  console.log(`  ${s}        | ${f(r.pile, 1)}              | ${f(1 - r.fail, 3)}           | ${f(r.ev, 3)}   | ${n ? `${f(r.pile, 1)} / ${n.g} / ${n.p}  (average change ${f(n.p * (r.pile + n.g) - r.pile, 3)})` : 'nothing deeper'}`)
}
console.log('\n2. BY CARGO SIZE (a one-good cargo of Q units; whole units, at least one a dive). Average pile as % of the cargo, by stopping point')
console.log('Q    | base | dives bring      | stop 1 | stop 2 | stop 3 | stop 4 | stop 5 | best')
for (const Q of [40, 50, 60, 80, 100, 150, 195, 400, 1000]) {
  const base = PCT * Q
  if (base < UNIT_MIN) { console.log(`${Q}: no wreck (base ${base} under ${UNIT_MIN})`); continue }
  const evs = [1, 2, 3, 4, 5].map((s) => stopAt(base, s).ev / Q * 100)
  const best = evs.indexOf(Math.max(...evs)) + 1
  console.log(`${String(Q).padEnd(4)} | ${f(base, 1)}  | ${STEPS.map((s) => units(base, s.g)).join(', ').padEnd(16)} | ${evs.map((e) => f(e) + '%').join(' | ')} | ${best}`)
}
console.log('\n3. MONTE CARLO (200,000 wrecks a policy, base 2: Q = 200): average pile in units, share lost')
let seed = 20261228
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296)
for (let s = 1; s <= 5; s++) {
  let sum = 0, lost = 0
  for (let i = 0; i < 200000; i++) {
    let pile = 0, ok = true
    for (let k = 0; k < s && ok; k++) { if (rnd() < STEPS[k].p) pile += units(2, STEPS[k].g); else { pile = 0; ok = false } }
    sum += pile; if (!ok) lost++
  }
  console.log(`  stop ${s}: ${f(sum / 200000, 3)} units (exact ${f(stopAt(2, s).ev, 3)}), failed ${f(lost / 2000, 1)}%`)
}
console.log('\n4. AGAINST A TRIP (profit 8.7% of the cargo\'s cost; a found unit sells with the cargo: worth 1.087 of a unit\'s cost before tax)')
for (const Q of [50, 60, 100, 195, 400]) {
  const base = PCT * Q
  const row = [1, 2, 3, 4].map((s) => stopAt(base, s).ev / Q * (1 + MARGIN) / MARGIN * 100)
  console.log(`  Q ${String(Q).padEnd(4)}: a wreck is worth ${row.map((x, i) => `stop ${i + 1}: ${f(x, 0)}%`).join(', ')} of that trip's profit; over all trips at 1 in 4: +${f(Math.max(...row) * CHANCE, 1)}% at most`)
}
console.log(`\n5. THE DAY'S LIMIT: ${DAY_MAX} wrecks at the best stop (1.45 base = ${f(1.449 * PCT * 100)}% of a cargo each, sold at 1.087) = ${f(DAY_MAX * 1.449 * PCT * 1.087 * 100, 1)}% of one cargo's cost a day: ${f(DAY_MAX * 1.449 * PCT * 1.087 / MARGIN, 1)} trips' profit, however many trips she sails.`)
console.log(`   A loaded hop sailed only for wrecks (no sale) earns ${f(CHANCE * 1.449 * PCT * 100, 2)}% of the cargo a hop on average against ${f(MARGIN * 100, 1)}% for trading the same hop: ${f(MARGIN / (CHANCE * 1.449 * PCT), 0)} times less.`)
