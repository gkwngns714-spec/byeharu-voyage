// live-like.mjs: THE ONE RUN OF A MIGRATION'S SELF-TEST OVER A WORLD AS UNTIDY AS PRODUCTION (LOCAL PGlite only; not in CI).
//   node scripts/ops/harness/live-like.mjs 0602          the chain up to 0601 tidy, the mess, then 0602 and every file after it
//   node scripts/ops/harness/live-like.mjs 0599          0599, 0600, 0601, 0602 ... in order over the mess
// The chain's world is tidy: no switch lit, nobody at sea, full purses, every list on its hidden price. Production is not, and a
// self-test that leans on the tidy world refuses itself there: 0599 did on 2026-12-26 (and again for time: production runs a file
// about 20 times slower than this world); 0600's sold a fixed lot at whatever the row had been sold that week; 0602's founded two
// companies out of a purse it had not filled. So, before the files run:
//   · every switch production has lit is lit;
//   · every harbour's list is thrown off its hidden price, every stock is moved, every market row carries a week of heavy sales,
//     and the day's allowance is a twentieth;
//   · twelve hours of world events are named;
//   · a standing Repeat job of the old shape (no units) exists;
//   · a company is under way with a calm of 60 hours already recorded on her first day, and three seas' danger has moved;
//   · THE CITIES' PURSES ARE THIN (300 each): a founding in a closed economy is paid out of a purse, so a probe fills its own.
// Each file must pass its own self-test, and is wanted under about 1,000 ms here. After them: the voyage that was under way is as it
// was (its eta, its recorded hours), and the old job still plans BUY ALL (where 0601 is in the world).
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { MIGRATIONS_DIR, PREFIX_CACHE_DIR, migrationFiles, preambleVariant } from '../../db/apply-chain.mjs'
import { applyWithPrefixCache } from '../../db/prefix-cache.mjs'

const arg = process.argv[2]
if (!/^\d{4}$/.test(arg ?? '')) {
  console.log('usage: node scripts/ops/harness/live-like.mjs <the first migration to run over the mess, four digits: 0602>')
  process.exit(2)
}
const FIRST = `2026081800${arg}`
const names = await migrationFiles()
if (!names.some((n) => n.startsWith(FIRST))) {
  console.log(`no migration ${arg} in ${MIGRATIONS_DIR}`)
  process.exit(2)
}
const files = []
for (const name of names) if (name < FIRST) files.push({ name, sql: await readFile(path.join(MIGRATIONS_DIR, name), 'utf8') })
const { db } = await applyWithPrefixCache({ variant: await preambleVariant(), files, cacheDir: PREFIX_CACHE_DIR, log: () => {}, snapshots: false })
const step = async (what, sql) => db.exec(sql).catch((e) => console.log(`(the mess: ${what} was not set: ${e.message.slice(0, 200)})`))
const one = async (sql, p) => (await db.query(sql, p)).rows[0]

await step('the switches', `
  update public.world_config set value = 'true'::jsonb
   where key in ('week_prices_enabled', 'world_events_enabled', 'city_treasury_enabled', 'economy_closed', 'map_squares_on', 'price_fall_enabled', 'city_wants',
                 'seen_prices_enabled', 'fleet_jobs_enabled', 'jobs_wait_enabled', 'run_guard_enabled', 'first_cargo_enabled', 'starter_fleet_enabled',
                 'goods_mastery_enabled', 'hold_requests_enabled', 'sea_choices_enabled', 'sea_orders_enabled', 'pirates_bite', 'premium_goods_enabled',
                 'passive_settings_enabled', 'houses_board_enabled', 'standing_routes_enabled', 'happenings_bite', 'raid_orders_enabled', 'skills_bite', 'sea_conditions_bite');
  update public.world_config set value = to_jsonb(0.05) where key = 'daily_cap_fraction';`)
await step('the week and the lists', `
  insert into public.price_weeks (week_start, turned_at, ended_at, pairs, news)
    values (public.week_start(now()), public.week_start(now()), null, 1, '[]'::jsonb) on conflict (week_start) do nothing;
  update public.port_goods pg set list_mid = world.mid_price(pg.port_id, pg.good_id, pg.stock)
           / (0.80 + 0.70 * (('x' || substr(md5(pg.port_id::text || pg.good_id::text), 1, 8))::bit(32)::bigint / 4294967296.0));
  update public.port_goods pg set stock = greatest(1, round(pg.stock * (0.3 + 2 * (('x' || substr(md5(pg.good_id::text || pg.port_id::text), 1, 8))::bit(32)::bigint / 4294967296.0)))),
         week_sold = round(pg.stock_target * 3), week_sold_from = public.week_start(now());`)
await step('the purses', `
  insert into public.port_treasury (port_id) select p.id from public.ports p where p.kind = 'HARBOUR' on conflict (port_id) do nothing;
  update public.port_treasury set ducats = 5000000;
  update public.seas set piracy_index = least(0.9, piracy_index * 1.7) where code in ('NOR', 'MED', 'BAY');`)
for (let i = 0; i < 12; i++) await db.exec(`select public.tick_world_events(now() - interval '${12 - i} hours')`).catch((e) => console.log('(the mess: an event tick:', e.message.slice(0, 160) + ')'))
await step('the old Repeat job', `
  do $j$
  declare v_p uuid; v_f uuid;
  begin
    v_p := public.new_house('00000000-0601-4000-8000-00000000eeee', 'Casa Antiga', 'PRT');
    select f.id into v_f from public.fleets f where f.player_id = v_p order by f.id limit 1;
    insert into public.fleet_jobs (fleet_id, player_id, kind, params, since, seen_at)
    values (v_f, v_p, 'fixed', jsonb_build_object('good', (select g.code from public.goods g join public.port_goods pg on pg.good_id = g.id
                                                             join public.ports p on p.id = pg.port_id and p.code = 'LIS' where public.port_offers(p.id, g.id) order by g.code limit 1),
                                                   'buy', 'LIS', 'sell', 'SET', 'stops', '[]'::jsonb), now(), now())
    on conflict (fleet_id) do nothing;
  end $j$;`)
// a company under way from Lisbon, her first day already settled with a calm of 60 hours on it, and a second company in port
let under = null
try {
  const a = (await one(`select public.new_house('00000000-0602-4000-8000-00000000aaa1'::uuid, 'Casa Viva', 'PRT') as id`)).id
  const fa = (await one(`select id from public.fleets where player_id = $1`, [a])).id
  const far = (await one(`select r.port_id as id from voyage.reach_from((select id from public.ports where code = 'LIS')) r join public.ports p on p.id = r.port_id and p.kind = 'HARBOUR'
                           where r.nm between 700 and 1100 and public.sea_course((select id from public.ports where code = 'LIS'), r.port_id) is not null order by r.nm limit 1`)).id
  await db.query(`update public.ships set water_t = 500, food_t = 500 where fleet_id = $1`, [fa])
  under = (await one(`select voyage.depart($1::uuid, voyage.segments_from_course(public.sea_course((select id from public.ports where code = 'LIS'), $2::uuid)),
                                           (select id from public.ports where code = 'LIS'), $2::uuid, now() - interval '10 minutes') as v`, [fa, far])).v
  await db.query(`insert into public.voyage_events (voyage_id, day_index, kind, payload, resolved_at) values ($1, 1, 'CALM', '{"delay_hours": 60}'::jsonb, now() - interval '2 minutes')`, [under])
  await db.query(`update public.voyages set last_settled_day = 1 where id = $1`, [under])
  await db.query(`select voyage.recompute_eta($1::uuid)`, [under])
  await db.query(`select public.new_house('00000000-0602-4000-8000-00000000aaa2'::uuid, 'Casa Quieta', 'ESP', 'SVQ')`)
} catch (e) {
  console.log(`(the mess: the voyage under way was not set: ${e.message.slice(0, 200)})`)
}
const before = under ? await one(`select eta, delay_hours, status from public.voyages where id = $1`, [under]) : null
// THIN PURSES, last: everything above was paid for; from here a probe fills what it draws on
await step('the thin purses', 'update public.port_treasury set ducats = 300')

let failed = false
for (const name of names.filter((n) => n >= FIRST)) {
  const sql = (await readFile(path.join(MIGRATIONS_DIR, name), 'utf8')).replaceAll('\r', '')
  let note = ''
  const t0 = Date.now()
  try {
    await db.exec(sql, { onNotice: (n) => { if (/self-assert ok/.test(n.message)) note = n.message.slice(0, 200) } })
    console.log(`${name.slice(10, 14)}: applied in ${Date.now() - t0} ms, its self-test passed. ${note}`)
  } catch (e) {
    failed = true
    console.log(`${name.slice(10, 14)}: RED ${e.message.slice(0, 600)}`)
    break
  }
}
if (!failed && before) {
  const after = await one(`select eta, delay_hours, status from public.voyages where id = $1`, [under])
  const same = String(after.eta) === String(before.eta) && String(after.delay_hours) === String(before.delay_hours) && after.status === before.status
  console.log(`the voyage that was under way: ${same ? 'as it was' : 'MOVED'} (eta ${after.eta}, ${after.delay_hours} h recorded, ${after.status})`)
  if (!same) failed = true
}
if (!failed && (await one(`select exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'fleet_job_buy_line') as there`)).there) {
  const r = await db.query(`select j.params, public.fleet_job_buy_line(j.fleet_id, j.params ->> 'good', j.params, null) as buy
                              from public.fleet_jobs j join public.players p on p.id = j.player_id where p.company_name = 'Casa Antiga'`).catch((e) => ({ rows: [{ buy: `(not read: ${e.message.slice(0, 120)})` }] }))
  console.log(`the job that stood before the files: its buy line now: ${r.rows[0]?.buy}`)
  if (r.rows[0] && !/ ALL$/.test(r.rows[0].buy ?? '')) failed = true
}
await db.close()
process.exit(failed ? 1 : 0)
