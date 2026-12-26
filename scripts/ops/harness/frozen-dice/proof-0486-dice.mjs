// ═════════════════════════════════════════════════════════════════
// proof-0486-dice.mjs — FROZEN 0486: the probe's trips must not be played against the sea's dice.
// LOCAL ONLY (PGlite); not in CI. Source of the figures in the PR that added the patch.
// ═════════════════════════════════════════════════════════════════
//
//   node scripts/ops/harness/frozen-dice/proof-0486-dice.mjs               every check (about 2 min after the world is up)
//   ... --runs=6        applies of the file per case (default 6)
//   ... --cache=DIR     read the prefix snapshots from DIR instead of node_modules/.cache/byeharu-chain-prefix
//
// THE DEFECT. 0486's probe (choices at sea) sails Lisbon to a harbour 150 miles off and back, each trip one voyage-day
// and a half, and settles each one second after the eta it read at the departure:
//     select v.eta into v_eta ...;  perform voyage.settle(v_fa, v_eta + interval '1 second');
// voyage.settle walks the trip's one whole voyage-day first, and voyage.hazard_roll may draw a STORM or a CALM there
// (hazard_p_max 0.06 a day; the voyage id is gen_random_uuid(), so every apply rolls anew). Their delay hours move the
// eta (voyage.recompute_eta), `p_now >= v.eta` is then false, she has not arrived, and the arrival arm that calls
// public.sea_choice_settle is never reached. The choice stays open:
//   chain-baseline run 51467451977 (2026-12-24, from zero, real PostgreSQL), applied at 00:52:37 UTC:
//   "0486 self-assert FAIL: left alone, the safe default was not settled: {... "state": "open", ... "settled_at": null}"
// Ten other nights the same file passed (it is not the hour: it passed at 00:18, 00:30 and 00:33 UTC).
//
// HOW IT RUNS THE FILE. The WHOLE file, in one transaction that is rolled back, on the cached world at the head before
// it (never from zero: it needs a prefix snapshot at or before file 445 and only reads it; nothing is written to or
// pruned from the cache). THE STORM IS MADE ON PURPOSE, the same on every machine, inside that transaction:
//     every sea's hazard_base 99, hazard_p_max 1 (the two checks in the way are lifted for the transaction)
//                                                  -> every voyage-day meets something (p = least(p_max, base x leg))
//     every kind's mix_base 0 but CALM's           -> and that something is a calm (1 to 4 voyage-days of delay)
// "AT (d)" writes those lines into the probe just before its second trip, as the night of 12-24 fell: the first trip
// arrives, the second meets the calm. "BEFORE THE FILE" runs them ahead of the whole file.
// The file's own budget (45 s on its clock) is lifted to 10 minutes in every case alike: this PC is not CI's runner.
//
// WHAT IT CHECKS (any miss exits 1):
//   1. AS DEALT   the file as written, the world's own dice: how many of the runs pass (a count, not a check);
//   2. RED FIRST  the file as written, a calm made at (d): every run fails with the night's text, "left alone, the
//                 safe default was not settled", the choice "open", and the voyage SAILING with delay hours;
//                 a calm made before the file: every run fails at the first trip, "her pick was not settled";
//   3. THE PATCH  the patched text (sqlToApply, the applier's own path) adds one line, inside the rolled-back probe;
//   4. GREEN      the patched text, a calm made before the file: every run passes and prints its receipt, and the
//                 world's hazard_p_max is what it was after the file (the probe rolled its own line back);
//   5. MUTANT     the patched assert can still fail: the second trip settled one second BEFORE her eta is red, with
//                 the same text.

import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { migrationFiles, MIGRATIONS_DIR, PREFIX_CACHE_DIR, preambleVariant } from '../../../db/apply-chain.mjs'
import { applyWithPrefixCache } from '../../../db/prefix-cache.mjs'
import { sqlToApply } from '../../../../src/lib/db/frozenAsserts.ts'

const opt = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3)
const RUNS = Number(opt('runs') ?? 6)
const say = (...a) => console.log(...a)
const failures = []
const expect = (ok, what) => {
  say(`   ${ok ? 'ok  ' : 'FAIL'} ${what}`)
  if (!ok) failures.push(what)
}

const names = await migrationFiles()
const NAME = names.find((f) => f.startsWith('20260818000486_'))
const raw = await readFile(path.join(MIGRATIONS_DIR, NAME), 'utf8')
const patched = sqlToApply({ name: NAME, sql: raw })

const once = (sql, find, replace, what) => {
  if (sql.split(find).length !== 2) throw new Error(`${what} is not where this script expects it`)
  return sql.replace(find, replace)
}
// instrumentation, the same in every case: this PC's clock is not the file's budget
const unhurried = (sql) => once(sql, "clock_timestamp() - v_t0 > interval '45 seconds'", "clock_timestamp() - v_t0 > interval '10 minutes'", "the file's 45 s budget")
const CALM = [
  // the schema holds a sea's hazard_base at 0.05 (a quarter of the days at the most) and every kind's mix_base above 0: both checks are lifted for this transaction only
  "do $f$ declare c text; begin for c in select conname from pg_constraint where conrelid = 'public.seas'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%hazard_base%' loop execute format('alter table public.seas drop constraint %I', c); end loop; alter table public.voyage_event_kinds drop constraint voyage_event_kinds_mix_base_is_positive; end $f$;",
  'update public.seas set hazard_base = 99;',
  "update public.voyage_event_kinds set mix_base = case when code = 'CALM' then 1 else 0 end where in_sea_mix;",
]
const P_MAX = "update public.world_config set value = to_jsonb(1.0) where key = 'hazard_p_max';"
const AT_D = '    -- (d) THE SECOND TRIP, LEFT ALONE: the safe default at its arrival\n'
const calmAtD = (sql) => once(sql, AT_D, AT_D + [...CALM, P_MAX].map((l) => `    ${l}\n`).join(''), 'step (d)')
// the failing raise also says where her voyage is: instrumentation for case 2, read by this script only
const LEFT = "      raise exception '0486 self-assert FAIL: left alone, the safe default was not settled: %', to_jsonb(v_c);\n"
const telling = (sql) => once(sql, LEFT,
  "      raise exception '0486 self-assert FAIL: left alone, the safe default was not settled: % VOYAGE %', to_jsonb(v_c),\n" +
  "        (select jsonb_build_object('status', v.status, 'delay_hours', v.delay_hours, 'eta_moved', v.eta > v_eta, 'kinds', (select jsonb_agg(e.kind) from public.voyage_events e where e.voyage_id = v.id)) from public.voyages v where v.id = v_vy2);\n",
  "the (d) raise")
const SETTLE_D = "    select v.eta into v_eta from public.voyages v where v.id = v_vy2;\n    perform voyage.settle(v_fa, v_eta + interval '1 second');\n"
const mutant = (sql) => once(sql, SETTLE_D, SETTLE_D.replace("+ interval '1 second'", "- interval '1 second'"), "step (d)'s settle")

// THE WORLD BEFORE THE FILE: the longest cached prefix, then the files up to it through the applier. Read only.
const before = []
for (const name of names.filter((f) => f < NAME)) before.push({ name, sql: await readFile(path.join(MIGRATIONS_DIR, name), 'utf8') })
const { db } = await applyWithPrefixCache({
  variant: await preambleVariant(),
  files: before,
  cacheDir: opt('cache') ?? PREFIX_CACHE_DIR,
  log: (m) => say(`   ${m}`),
  required: true,
  snapshots: false,
})
const pMax = async () => (await db.query("select value::text as v from public.world_config where key = 'hazard_p_max'")).rows[0].v
const P0 = await pMax()

async function run(sql, pre = []) {
  const notices = []
  await db.exec('begin')
  try {
    for (const line of pre) await db.exec(line)
    const forced = await pMax()
    await db.exec(unhurried(sql), { onNotice: (n) => notices.push(String(n.message ?? n)) })
    return { ok: true, receipt: notices.some((l) => l.startsWith('0486 self-assert ok:')), pMaxKept: (await pMax()) === forced }
  } catch (err) {
    return { ok: false, message: String(err.message) }
  } finally {
    await db.exec('rollback')
  }
}
const many = async (sql, pre) => { const out = []; for (let i = 0; i < RUNS; i += 1) out.push(await run(sql, pre)); return out }

say(`\n1. AS DEALT — ${NAME} as written, the world's own dice (hazard_p_max ${P0}; ${RUNS} applies)`)
const dealt = await many(raw)
say(`   ${dealt.filter((r) => r.ok).length} of ${RUNS} passed${dealt.some((r) => !r.ok) ? `; e.g. ${dealt.find((r) => !r.ok).message.slice(0, 160)}` : ''}`)

say(`\n2. RED FIRST — as written, a calm made on purpose (${RUNS} applies each)`)
const redD = await many(telling(calmAtD(raw)))
say(`   at (d): ${redD.filter((r) => !r.ok).length} of ${RUNS} failed`)
expect(redD.every((r) => !r.ok), 'every run fails when the second trip meets a calm')
expect(redD.every((r) => !r.ok && r.message.startsWith('0486 self-assert FAIL: left alone, the safe default was not settled: {')), "with the night's text: \"left alone, the safe default was not settled\"")
expect(redD.every((r) => !r.ok && /"state": "open"/.test(r.message) && /"settled_at": null/.test(r.message)), 'the choice is "open", never settled, as on the night')
expect(redD.every((r) => !r.ok && /VOYAGE \{.*"status": "SAILING"/.test(r.message) && /"eta_moved": true/.test(r.message) && /"CALM"/.test(r.message)), 'and her voyage is still SAILING: a CALM day, delay hours, the eta moved past the settle')
if (!redD[0].ok) say(`   e.g. ${redD[0].message}`)
const redAll = await many(raw, [...CALM, P_MAX])
say(`   before the file: ${redAll.filter((r) => !r.ok).length} of ${RUNS} failed`)
if (!redAll[0].ok) say(`   e.g. ${redAll[0].message.slice(0, 400)}`)
expect(redAll.every((r) => !r.ok && r.message.startsWith('0486 self-assert FAIL: her pick was not settled at her arrival to the ducat')), 'a calm on the first trip fails it one step earlier: "her pick was not settled at her arrival"')

say('\n3. THE PATCH — sqlToApply on the real file')
const added = patched.split('\n').filter((l) => !raw.split('\n').includes(l))
expect(added.length === 1 && patched.split('\n').length === raw.split('\n').length + 1, `it adds one line: ${added[0]?.trim()}`)
const at = patched.indexOf(added[0])
expect(at > patched.indexOf('-- ── THE PROBE, rolled back by a raised sentinel') && at < patched.indexOf("message = 'PROBE_ROLLBACK_0486'"), 'inside the probe that the file rolls back by its own sentinel')

say(`\n4. GREEN — the patched text, a calm made before the file (${RUNS} applies)`)
const green = await many(patched, [...CALM, P_MAX])
say(`   ${green.filter((r) => r.ok).length} of ${RUNS} passed`)
if (green.some((r) => !r.ok)) say(`   e.g. ${green.find((r) => !r.ok).message.slice(0, 400)}`)
expect(green.every((r) => r.ok && r.receipt), 'every run passes and prints its receipt')
expect(green.every((r) => r.ok && r.pMaxKept), "after the file hazard_p_max is what it was before it: the probe's own line was rolled back")

say(`\n5. MUTANT — the patched text, the second trip settled one second before her eta (${RUNS} applies)`)
const mut = await many(mutant(patched))
expect(mut.every((r) => !r.ok && r.message.startsWith('0486 self-assert FAIL: left alone, the safe default was not settled: {')), 'every run is red, for that reason: the patched assert still fails when she has not arrived')

say(failures.length ? `\nFAILED: ${failures.length} check(s)\n - ${failures.join('\n - ')}` : '\nALL CHECKS PASSED')
process.exit(failures.length ? 1 : 0)
