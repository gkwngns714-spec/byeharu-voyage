// run.mjs: 0607 (Saturday's rumour goes) on the LOCAL cached world (PGlite). LOCAL ONLY; not in CI; nothing here reaches production.
//   node scripts/ops/harness/no-rumour/run.mjs
// WHAT IT ANSWERS:
//   1. THE TWO PINS: the md5 of public.week_turn and of world.week_news on the chain at 0598 (the bodies before 0599). 0607 holds
//      its two re-cut bodies to them.
//   2. IT REFUSES: on the chain at 0606 with the switch lit, with a rumour on a week's row, with a rumour's news row. Each in a
//      transaction that is rolled back; each must stop on "0607 refuses".
//   3. A TURN WRITES THE SAME LIST AND NEWS AS BEFORE: the same play on ONE world, first under 0599's bodies (the rumour dark, as
//      production holds it), then under 0607's. The play: the switches production has lit; the list turned on a Monday; the hidden
//      market moved; the weekly step called on Saturday 12:01 Korean time (where 0599 asked the rumour); the next Monday's turn;
//      the market moved again; a third turn; two days of the world events' own tick. COMPARED: every row's list_mid, the weeks,
//      the WEEK news rows (kind, harbour, good, words and figures), what each call answered, what world.week_news serves, and
//      the events named (kind, harbour, start, end). Every play is rolled back.
//   4. IT REFUSES A SECOND TIME ("applied once").
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { MIGRATIONS_DIR, PREFIX_CACHE_DIR, migrationFiles, preambleVariant } from '../../../db/apply-chain.mjs'
import { applyWithPrefixCache } from '../../../db/prefix-cache.mjs'

const names = await migrationFiles()
const FILE = names.find((n) => n.startsWith('20260818000607'))
if (!FILE) {
  console.log(`no migration 0607 in ${MIGRATIONS_DIR}`)
  process.exit(2)
}
const sql0607 = (await readFile(path.join(MIGRATIONS_DIR, FILE), 'utf8')).replaceAll('\r', '')
const world = async (before) => {
  const files = []
  for (const name of names) if (name < before) files.push({ name, sql: await readFile(path.join(MIGRATIONS_DIR, name), 'utf8') })
  return (await applyWithPrefixCache({ variant: await preambleVariant(), files, cacheDir: PREFIX_CACHE_DIR, log: () => {}, snapshots: false })).db
}
const MD5 = `select md5(replace(pg_get_functiondef('public.week_turn(timestamp with time zone)'::regprocedure), E'\\r', '')) as turn,
                    md5(replace(pg_get_functiondef('world.week_news()'::regprocedure), E'\\r', '')) as news`
let failed = false
const say = (ok, what) => {
  if (!ok) failed = true
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${what}`)
}

// ── 1. the pins ──
if (process.argv.includes('--pins')) {
  const old = await world('20260818000599')
  const pin = (await old.query(MD5)).rows[0]
  await old.close()
  console.log(`the bodies before 0599 (the chain at 0598): public.week_turn ${pin.turn}, world.week_news ${pin.news}`)
  say(sql0607.includes(`'${pin.turn}'`) && sql0607.includes(`'${pin.news}'`), '0607 holds its two bodies to exactly these md5s')
}

const db = await world('20260818000607')
await db.exec(`update public.world_config set value = 'true'::jsonb
                where key in ('week_prices_enabled', 'world_events_enabled', 'map_squares_on', 'economy_closed', 'price_fall_enabled', 'city_treasury_enabled')`)

// ── 2. it refuses ──
const refuses = async (what, setup, want) => {
  await db.exec('begin')
  let msg = 'it ran'
  try {
    await db.exec(setup)
    await db.exec(sql0607)
  } catch (e) {
    msg = e.message
  }
  await db.exec('rollback')
  say(want.test(msg), `${what}: ${msg.slice(0, 150)}`)
}
await refuses('the switch lit', `update public.world_config set value = 'true'::jsonb where key = 'week_rumour_enabled'`, /^0607 refuses: the switch week_rumour_enabled is true/)
await refuses('the switch not a boolean', `update public.world_config set value = 'null'::jsonb where key = 'week_rumour_enabled'`, /^0607 refuses: the switch week_rumour_enabled/)
await refuses(
  'a rumour on a week',
  `insert into public.price_weeks (week_start, turned_at, ended_at, pairs, news, rumours)
   values (public.week_start(now()), now(), null, 1, '[]'::jsonb, '{"told_at": "2026-12-26T03:00:00Z", "told": []}'::jsonb)`,
  /^0607 refuses: a rumour stands \(1 week\(s\) carry one, 0 news row/,
)
await refuses(
  'a rumour told as news',
  `select public.news_post('WEEK_RUMOUR', (select id from public.ports where code = 'LIS'), (select id from public.goods order by code limit 1), null, null, 'rumour:probe', '{}'::jsonb)`,
  /^0607 refuses: a rumour stands \(0 week\(s\) carry one, 1 news row/,
)

// ── 3. the same play under 0599's bodies and under 0607's ──
const W = `timestamptz '2099-03-02 00:00:00+09'` // a Monday, Korean time
const MOVE = (salt) => `
  update public.port_goods pg
     set stock = greatest(1, round(pg.stock * (0.4 + 1.5 * (('x' || substr(md5('${salt}' || pg.good_id::text || pg.port_id::text), 1, 8))::bit(32)::bigint / 4294967296.0)))),
         drift = pg.drift + 0.06 * ((('x' || substr(md5('${salt}d' || pg.port_id::text || pg.good_id::text), 1, 8))::bit(32)::bigint / 4294967296.0) - 0.5)`
const LIST = `select count(*)::int as n, count(pg.list_mid)::int as listed, md5(string_agg(pg.port_id::text || pg.good_id::text || coalesce(pg.list_mid::text, '-'), ',' order by pg.port_id, pg.good_id)) as md5 from public.port_goods pg`
const play = async () => {
  const one = async (q) => (await db.query(q)).rows[0]
  await db.exec('begin')
  const out = {}
  try {
    await db.exec(`update public.price_weeks set ended_at = ${W} where ended_at is null`)
    const calls = []
    const turn = async (at) => {
      const r = (await one(`select public.week_turn(${W} + interval '${at}') as r`)).r
      calls.push(r === null ? null : { ...r, news: Array.isArray(r.news) ? r.news.length : r.news })
    }
    await turn('1 minute')
    out.list1 = await one(LIST)
    await db.exec(MOVE('a'))
    await turn('5 days 12 hours 1 minute') // Saturday 12:01 Korean time: 0599 asked the rumour here
    await turn('6 days 23 hours')
    await turn('7 days 1 minute')
    out.list2 = await one(LIST)
    await db.exec(MOVE('b'))
    await turn('12 days 12 hours 1 minute')
    await turn('14 days 1 minute')
    out.list3 = await one(LIST)
    out.calls = calls
    out.weeks = (await db.query(`select w.week_start, w.turned_at, w.ended_at, w.pairs, jsonb_array_length(w.news) as news from public.price_weeks w where w.week_start >= ${W} order by w.week_start`)).rows
    out.news = (await db.query(`select n.kind, n.importance, n.scope, n.port_id, n.good_id, n.key, n.detail from public.world_news n where n.kind like 'WEEK%' and n.key like 'week:2099%' order by n.key`)).rows
    const served = (await one(`select world.week_news() as r`)).r
    out.served = { on: served.on, week: served.week, items: (served.items ?? []).map((i) => ({ ...i, id: undefined, at: undefined })) } // the three keys both bodies serve
    out.servedKeys = Object.keys(served).sort()
    // two days of the world events' own tick, every ten minutes as the buff-calendar job calls it
    await db.exec(`delete from public.active_buffs ab where ab.source like 'event:%'`)
    for (let m = 0; m <= 2 * 24 * 60; m += 10) await db.query(`select public.tick_world_events(${W} + interval '${m} minutes')`)
    out.events = (await db.query(`select ab.kind_code, ab.subject_id, ab.starts_at, ab.ends_at, ab.source from public.active_buffs ab where ab.source like 'event:%' order by ab.starts_at, ab.source`)).rows
    out.eventNews = (await db.query(`select n.kind, n.port_id, n.detail - 'starts_at' - 'ends_at' as detail from public.world_news n where n.kind like 'EVENT_%' and n.at >= transaction_timestamp() order by n.id`)).rows
  } finally {
    await db.exec('rollback')
  }
  return out
}

const bodiesBefore = (await db.query(MD5)).rows[0]
const before = await play()
let note = ''
const t0 = Date.now()
try {
  await db.exec(sql0607, { onNotice: (n) => { if (/self-assert ok/.test(n.message)) note = n.message } })
  console.log(`0607 applied in ${Date.now() - t0} ms on the chain's world at 0606 with production's switches lit. ${note}`)
} catch (e) {
  say(false, `0607 did not apply: ${e.message.slice(0, 600)}`)
  await db.close()
  process.exit(1)
}
const bodiesAfter = (await db.query(MD5)).rows[0]
const after = await play()

say(bodiesBefore.turn !== bodiesAfter.turn && bodiesBefore.news !== bodiesAfter.news, `the two bodies were re-cut (public.week_turn ${bodiesBefore.turn} -> ${bodiesAfter.turn}; world.week_news ${bodiesBefore.news} -> ${bodiesAfter.news})`)
const same = (k) => JSON.stringify(before[k]) === JSON.stringify(after[k])
say(before.list1.listed === before.list1.n && before.list1.n > 1000, `the play listed every row (${before.list1.listed} of ${before.list1.n})`)
say(before.list1.md5 !== before.list2.md5 && before.list2.md5 !== before.list3.md5, 'the hidden market moved between the turns: three different lists')
say(before.news.length >= 2, `the turns told news: ${before.news.length} WEEK lines (${before.news.map((n) => `${n.kind} ${n.detail?.words?.p}`).join(', ')})`)
say(before.calls[1] === null && before.calls[2] === null && before.calls[4] === null, 'with nothing to turn (Saturday 12:01, Sunday 23:00) the step answered null under 0599, the rumour dark')
say(same('list1') && same('list2') && same('list3'), `THE LIST: every row's list_mid after each of the three turns is the same before and after 0607 (${after.list3.n} rows; md5 ${after.list1.md5.slice(0, 8)}, ${after.list2.md5.slice(0, 8)}, ${after.list3.md5.slice(0, 8)})`)
say(same('calls'), `THE CALLS: all six answers of public.week_turn are the same (${after.calls.map((c) => (c === null ? 'null' : c.turned ? `turned ${c.rows} rows, ${c.news} news` : JSON.stringify(c))).join(' | ')})`)
say(same('weeks'), `THE WEEKS: ${after.weeks.length} public.price_weeks rows the same (start, turned, ended, pairs, news)`)
say(same('news'), `THE NEWS: ${after.news.length} WEEK rows the same (kind, harbour, good, key, words and figures)`)
say(same('served'), `THE READ: world.week_news serves the same week and the same ${after.served.items.length} lines`)
say(JSON.stringify(before.servedKeys) === '["items","on","rumour_at","rumours","week"]' && JSON.stringify(after.servedKeys) === '["items","on","week"]',
  `THE READ'S KEYS: ${before.servedKeys.join(', ')} -> ${after.servedKeys.join(', ')}`)
say(same('events') && same('eventNews') && after.events.length >= 4,
  `THE EVENTS: two days of ticks name the same ${after.events.length} events before and after (${after.events.map((e) => `${e.kind_code} ${new Date(e.starts_at).toLocaleString('sv-SE', { timeZone: 'Asia/Seoul' }).slice(5, 16)}`).join(', ')} Korean time)`)

// ── 4. a second run refuses ──
let again = 'it ran'
try {
  await db.exec(sql0607)
} catch (e) {
  again = e.message
}
say(/^0607 refuses: it has been applied once/.test(again), `a second run: ${again.slice(0, 120)}`)

await db.close()
process.exit(failed ? 1 : 0)
